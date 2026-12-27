"""Tenant-scoped manual WRAPCONFIG price lists."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Literal, Optional
from datetime import datetime, timezone
import re
import uuid

VehicleId = Literal["city", "suv", "wagon", "minivan", "commercial_compact", "commercial_large", "commercial_flatbed"]
ServiceId = Literal["full_wrap", "cofano", "tetto", "specchietti", "porte_fiancate", "parte_inferiore", "fari_anteriori", "graphics", "vetri", "fari"]
ALIASES = {
    "full_wrap": ["full wrap", "wrapping integrale", "wrap integrale"],
    "cofano": ["cofano"], "tetto": ["tetto"], "specchietti": ["specchietti", "specchi"],
    "porte_fiancate": ["porte fiancate", "fiancate", "porte"], "parte_inferiore": ["parte inferiore"],
    "fari_anteriori": ["fari anteriori"], "graphics": ["grafica personalizzata", "grafica", "grafiche", "grafiche pubblicitarie", "decorazione"],
    "vetri": ["oscuramento vetri", "vetri", "vetri posteriori", "oscuramento vetri posteriori", "finestrini posteriori"],
    "fari": ["pellicole fari posteriori", "fari posteriori", "fari", "oscuramento fari"],
}

def norm(value):
    return re.sub(r"\s+", " ", re.sub(r"[_+\-]+", " ", str(value or "").strip().lower()))

def service_id(value):
    return next((key for key, names in ALIASES.items() if norm(key) == norm(value) or norm(value) in names), None)

class EstimateLine(BaseModel):
    service: ServiceId
    manufacturer: str = Field(default="", max_length=100)
    series: str = Field(default="", max_length=100)
    finish: str = Field(default="", max_length=100)
    color: str = Field(default="", max_length=150)
    code: str = Field(default="", max_length=100)

class EstimateInput(BaseModel):
    vehicle: VehicleId
    lines: list[EstimateLine] = Field(min_length=1, max_length=12)

class EstimateTotal(BaseModel):
    mode: Literal["fixed","from","range","quote"]
    min_cents: Optional[int] = Field(default=None, ge=0)
    max_cents: Optional[int] = Field(default=None, ge=0)

class QuoteRequest(EstimateInput):
    email: str = Field(min_length=3, max_length=254)
    base_color: str = Field(default="", max_length=100)
    booking_date: str = Field(default="", max_length=40)
    booking_time: str = Field(default="", max_length=40)
    graphics_notes: str = Field(default="", max_length=500)
    consent: bool
    expected_estimate: EstimateTotal

def estimate_prices(data: EstimateInput, entries: list[dict]):
    if len({line.service for line in data.lines}) != len(data.lines):
        raise HTTPException(422, "Lavorazioni duplicate")
    # Full wrap already includes the painted cab/body. Do not silently double charge.
    if "full_wrap" in {line.service for line in data.lines} and any(line.service in {"cofano","tetto","specchietti","porte_fiancate","parte_inferiore"} for line in data.lines):
        raise HTTPException(422, "Full wrap e singole parti della carrozzeria non cumulabili")
    if data.vehicle.startswith("commercial_") and any(line.service not in {"full_wrap", "graphics"} for line in data.lines):
        raise HTTPException(422, "Lavorazione non ancora disponibile per il veicolo commerciale")
    lines=[]
    for line in data.lines:
        matches=[e for e in entries if line.manufacturer and e["vehicle"]==data.vehicle and service_id(e["service"])==line.service
            and e["manufacturer"]==line.manufacturer and (e.get("series") or "")==line.series and (e.get("finish") or "")==line.finish]
        matched=matches[0] if len(matches)==1 else {}
        lines.append({**line.model_dump(),"mode":matched.get("mode","quote"),"min_cents":matched.get("min_cents"),"max_cents":matched.get("max_cents")})
    result={"lines":lines,"mode":"quote","min_cents":None,"max_cents":None}
    if any(line["mode"]=="quote" or line["min_cents"] is None for line in lines):
        return result
    result["min_cents"]=sum(line["min_cents"] for line in lines)
    if any(line["mode"]=="from" for line in lines):
        result["mode"]="from"
    elif any(line["mode"]=="range" for line in lines):
        result["mode"]="range"
        result["max_cents"]=sum(line["max_cents"] if line["max_cents"] is not None else line["min_cents"] for line in lines)
    else:
        result["mode"]="fixed"
    return result

class PriceEntry(BaseModel):
    vehicle: VehicleId
    manufacturer: str = Field(min_length=1, max_length=100)
    series: str = Field(default="", max_length=100)
    finish: str = Field(default="", max_length=100)
    service: str = Field(min_length=1, max_length=100)
    mode: Literal["fixed", "from", "range", "quote"]
    min_cents: Optional[int] = Field(default=None, ge=0, le=100000000)
    max_cents: Optional[int] = Field(default=None, ge=0, le=100000000)

class PriceList(BaseModel):
    manufacturers: list[str] = Field(default_factory=lambda: ["3M", "Avery Dennison", "Oracal", "Hexis"], max_length=200)
    entries: list[PriceEntry] = Field(default_factory=list, max_length=5000)

def build_wrap_pricing_router(db, require_company_roles):
    router = APIRouter(prefix="/api/wrap-pricing")
    @router.get("")
    async def read_prices(user=Depends(require_company_roles("owner", "admin", "member", "viewer"))):
        doc = await db.wrap_price_lists.find_one({"_id": user["company_id"]}, {"_id": 0, "manufacturers": 1, "entries": 1})
        return doc or PriceList().model_dump()

    @router.put("")
    async def save_prices(data: PriceList, user=Depends(require_company_roles("owner", "admin"))):
        names = [name.strip() for name in data.manufacturers]
        if any(not name or len(name)>100 for name in names) or len({n.casefold() for n in names}) != len(names):
            raise HTTPException(422, "Produttori non validi o duplicati")
        keys = set()
        for entry in data.entries:
            if entry.manufacturer not in names:
                raise HTTPException(422, "Produttore non presente nel catalogo")
            key = (entry.vehicle, entry.manufacturer, entry.series, entry.finish, service_id(entry.service) or norm(entry.service))
            if key in keys:
                raise HTTPException(422, "Voce di listino duplicata")
            keys.add(key)
            if entry.mode == "quote":
                valid = entry.min_cents is None and entry.max_cents is None
            elif entry.mode == "range":
                valid = entry.min_cents is not None and entry.max_cents is not None and entry.max_cents >= entry.min_cents
            else:
                valid = entry.min_cents is not None and entry.max_cents is None
            if not valid:
                raise HTTPException(422, "Importi non validi per la modalità selezionata")
        payload = data.model_dump()
        payload["manufacturers"] = names
        await db.wrap_price_lists.update_one({"_id": user["company_id"]}, {"$set": {**payload, "company_id": user["company_id"], "updated_at": datetime.now(timezone.utc).isoformat()}}, upsert=True)
        return payload
    @router.post("/estimate")
    async def estimate(data: EstimateInput, user=Depends(require_company_roles("owner", "admin", "member", "viewer"))):
        doc = await db.wrap_price_lists.find_one({"_id":user["company_id"]},{"entries":1})
        return estimate_prices(data,(doc or {}).get("entries",[]))

    @router.post("/requests", status_code=201)
    async def request_quote(data: QuoteRequest, user=Depends(require_company_roles("owner", "admin", "member"))):
        if not data.consent or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", data.email):
            raise HTTPException(422,"Email o consenso mancanti")
        doc = await db.wrap_price_lists.find_one({"_id":user["company_id"]},{"entries":1})
        calculated=estimate_prices(data,(doc or {}).get("entries",[]))
        if {key:calculated[key] for key in ("mode","min_cents","max_cents")} != data.expected_estimate.model_dump():
            raise HTTPException(409,"Listino aggiornato. Controlla il totale.")
        request_id="wrap_"+uuid.uuid4().hex
        record={**data.model_dump(exclude={"expected_estimate","consent"}),"request_id":request_id,
            "company_id":user["company_id"],"created_at":datetime.now(timezone.utc).isoformat(),"status":"new","estimate":calculated}
        await db.wrap_quote_requests.insert_one(record)
        return {"request_id":request_id,"status":"new"}

    @router.get("/requests")
    async def list_requests(user=Depends(require_company_roles("owner", "admin", "member"))):
        return await db.wrap_quote_requests.find({"company_id":user["company_id"]},{"_id":0,"company_id":0}).sort("created_at",-1).limit(100).to_list(length=100)

    @router.patch("/requests/{request_id}/reviewed")
    async def mark_reviewed(request_id: str, user=Depends(require_company_roles("owner", "admin", "member"))):
        updated=await db.wrap_quote_requests.update_one({"request_id":request_id,"company_id":user["company_id"]},{"$set":{"status":"reviewed"}})
        if not updated.matched_count:
            raise HTTPException(404,"Richiesta non trovata")
        return {"status":"reviewed"}
    return router
