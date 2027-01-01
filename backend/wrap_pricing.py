"""Tenant-scoped manual WRAPCONFIG price lists."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Literal, Optional
from datetime import datetime, timezone
import re
import base64
import binascii
import struct
import zlib
from fastapi.responses import Response
import json
from pathlib import Path
import uuid
import secrets
from pymongo import ReturnDocument

VehicleId = Literal["city", "suv", "wagon", "minivan", "commercial_compact", "commercial_large", "commercial_flatbed"]
ServiceId = Literal["full_wrap", "cofano", "tetto", "specchietti", "full_wrap_accent_cofano", "full_wrap_accent_tetto", "full_wrap_accent_specchietti", "porte_fiancate", "parte_inferiore", "fari_anteriori", "graphics", "vetri", "fari"]
ALIASES = {
    "full_wrap": ["full wrap", "wrapping integrale", "wrap integrale"],
    "cofano": ["cofano"], "tetto": ["tetto"], "specchietti": ["specchietti", "specchi"],
    "full_wrap_accent_cofano": ["supplemento full wrap · cofano a contrasto"],
    "full_wrap_accent_tetto": ["supplemento full wrap · tetto a contrasto"],
    "full_wrap_accent_specchietti": ["supplemento full wrap · specchietti a contrasto"],
    "porte_fiancate": ["porte fiancate", "fiancate", "porte"], "parte_inferiore": ["parte inferiore"],
    "fari_anteriori": ["fari anteriori"], "graphics": ["grafica personalizzata", "grafica", "grafiche", "grafiche pubblicitarie", "decorazione"],
    "vetri": ["oscuramento vetri", "vetri", "vetri posteriori", "oscuramento vetri posteriori", "finestrini posteriori"],
    "fari": ["pellicole fari posteriori", "fari posteriori", "fari", "oscuramento fari"],
}

def norm(value):
    return re.sub(r"\s+", " ", re.sub(r"[_+\-]+", " ", str(value or "").strip().lower()))

# Shared, series-specific catalog tariff map (validated against the frontend
# in its catalog regression tests). No client-supplied visual effect can
# override the tariff for a known 3M product.
CATALOG_TARIFFS = json.loads(Path(__file__).with_name("wrap_catalog_pricing.json").read_text(encoding="utf-8"))

def finish_category(value):
    label = norm(value)
    return {"super lucida":"alta lucida","superlucida":"alta lucida","altalucida":"alta lucida",
            "testurizzata":"texture","texturizzata":"texture"}.get(label,label)

def catalog_price_finish(line):
    if line.manufacturer.strip().lower() != "3m":
        return None
    return CATALOG_TARIFFS.get(line.series.strip().lower()+"|"+line.code.strip().upper())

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
    graphics_logo: str = Field(default="", max_length=160000)
    graphics_configuration: str = Field(default="", max_length=65536)
    graphics_assets: dict[str, str] = Field(default_factory=dict, max_length=12)
    consent: bool
    expected_estimate: EstimateTotal

def decode_graphics_logo(data: str):
    """Bounded PNG attachment; never execute or render untrusted SVG/HTML."""
    prefix = "data:image/png;base64,"
    if not data.startswith(prefix) or len(data)>160000:
        raise HTTPException(422,"Logo PNG non valido")
    try:
        raw = base64.b64decode(data[len(prefix):],validate=True)
        if raw[:8]!=b"\x89PNG\r\n\x1a\n" or len(raw)<45:
            raise ValueError()
        width,height=struct.unpack(">II",raw[16:24])
        if not (1<=width<=512 and 1<=height<=512) or raw[12:16]!=b"IHDR":
            raise ValueError()
        pos=8
        seen_data=False
        while pos+12<=len(raw):
            size=struct.unpack(">I",raw[pos:pos+4])[0]
            end=pos+12+size
            if end>len(raw) or zlib.crc32(raw[pos+4:end-4])!=(struct.unpack(">I",raw[end-4:end])[0]):
                raise ValueError()
            tag=raw[pos+4:pos+8]
            if tag==b"IDAT":
                seen_data=True
            if tag==b"IEND":
                if size==0 and end==len(raw) and seen_data:
                    return raw
                raise ValueError()
            pos=end
    except (ValueError,binascii.Error,struct.error):
        pass
    raise HTTPException(422,"Logo PNG non valido")

def validate_graphic_values(value, depth=0):
    if depth>8:
        raise ValueError()
    if isinstance(value,dict):
        for key,child in value.items():
            if key in {"__proto__","constructor","prototype"}:
                raise ValueError()
            if key in {"hex","primary","secondary","ink"} and child is not None and not re.fullmatch(r"#[0-9a-fA-F]{6}",str(child)):
                raise ValueError()
            if key in {"scale","scaleX","scaleY"} and (not isinstance(child,(int,float)) or not .2<=child<=5):
                raise ValueError()
            if key=="crop":
                if not isinstance(child,dict) or any(k not in {"left","right","top","bottom"} or not isinstance(v,(int,float)) or not 0<=v<=.95 for k,v in child.items()):
                    raise ValueError()
                if child.get("left",0)+child.get("right",0)>.950001 or child.get("top",0)+child.get("bottom",0)>.950001:
                    raise ValueError()
            validate_graphic_values(child,depth+1)
    elif isinstance(value,list):
        if len(value)>12:
            raise ValueError()
        for child in value:
            validate_graphic_values(child,depth+1)
    elif isinstance(value,str):
        if len(value)>1000 or value.startswith("data:"):
            raise ValueError()
    elif isinstance(value,(int,float)):
        if not -100000<=value<=100000:
            raise ValueError()
    elif value is not None:
        raise ValueError()

def validate_graphics_logo(data: QuoteRequest):
    graphics = any(line.service=="graphics" for line in data.lines)
    if data.graphics_logo:
        if not graphics:
            raise HTTPException(422,"Il logo richiede una lavorazione grafica")
        decode_graphics_logo(data.graphics_logo)
    if data.graphics_assets:
        if not graphics or not data.graphics_configuration:
            raise HTTPException(422,"Immagini prive di configurazione")
        for asset in data.graphics_assets.values():
            decode_graphics_logo(asset)
    if data.graphics_configuration:
        if not graphics:
            raise HTTPException(422,"Configurazione grafica non valida")
        try:
            config = json.loads(data.graphics_configuration)
            if not isinstance(config, dict):
                raise ValueError()
            if config.get("version") == 2:
                items=config.get("items")
                if not isinstance(items,list) or not 1<=len(items)<=12:
                    raise ValueError()
                ids=set()
                for item in items:
                    if not isinstance(item,dict) or not isinstance(item.get("id"),str) or not re.fullmatch(r"[\w-]{1,80}",item["id"]) or item["id"] in ids:
                        raise ValueError()
                    ids.add(item["id"])
                    if item.get("kind") not in {"motif","text","image","logo","company","activity","contacts"} or "logo" in item or "items" in item:
                        raise ValueError()
                    if item.get("logoRef") and (item["logoRef"] != item["id"] or item["logoRef"] not in data.graphics_assets):
                        raise ValueError()
                    validate_graphic_values(item)
                refs={item["logoRef"] for item in items if item.get("logoRef")}
                if set(data.graphics_assets)!=refs:
                    raise ValueError()
            elif not data.vehicle.startswith("commercial_") or data.graphics_assets:
                raise ValueError()
        except (ValueError, RecursionError):
            raise HTTPException(422,"Configurazione grafica non valida")

def estimate_prices(data: EstimateInput, entries: list[dict]):
    if len({line.service for line in data.lines}) != len(data.lines):
        raise HTTPException(422, "Lavorazioni duplicate")
    # The whole-body price already includes normal wrap work. Only explicit
    # installer-defined accent supplements may be combined with a supported vehicle full wrap.
    services = {line.service for line in data.lines}
    accents = {"full_wrap_accent_cofano", "full_wrap_accent_tetto", "full_wrap_accent_specchietti"}
    if services & accents and (data.vehicle not in {"city","suv","wagon","minivan"} or "full_wrap" not in services):
        raise HTTPException(422, "Supplementi a contrasto disponibili solo con full wrap City Car, SUV, Station Wagon o Pulmino")
    if "full_wrap" in {line.service for line in data.lines} and any(line.service in {"cofano","tetto","specchietti","porte_fiancate","parte_inferiore"} for line in data.lines):
        raise HTTPException(422, "Full wrap e singole parti della carrozzeria non cumulabili")
    if data.vehicle.startswith("commercial_") and any(line.service not in {"full_wrap", "graphics"} for line in data.lines):
        raise HTTPException(422, "Lavorazione non ancora disponibile per il veicolo commerciale")
    lines=[]
    for line in data.lines:
        catalog_finish = catalog_price_finish(line)
        matches=[e for e in entries if line.manufacturer and e["vehicle"]==data.vehicle and service_id(e["service"])==line.service
            and (norm(e["manufacturer"])==norm(line.manufacturer) if catalog_finish else e["manufacturer"]==line.manufacturer)
            and (norm(e.get("series"))==norm(line.series) if catalog_finish else (e.get("series") or "")==line.series)
            and (finish_category(e.get("finish"))==finish_category(catalog_finish) if catalog_finish else (e.get("finish") or "")==line.finish)]
        matched=matches[0] if len(matches)==1 else {}
        resolved_line=line.model_dump()
        if catalog_finish:
            resolved_line["finish"]=matched.get("finish",catalog_finish)
        lines.append({**resolved_line,"mode":matched.get("mode","quote"),"min_cents":matched.get("min_cents"),"max_cents":matched.get("max_cents")})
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
        validate_graphics_logo(data)
        calculated=estimate_prices(data,(doc or {}).get("entries",[]))
        if {key:calculated[key] for key in ("mode","min_cents","max_cents")} != data.expected_estimate.model_dump():
            raise HTTPException(409,"Listino aggiornato. Controlla il totale.")
        request_id="wrap_"+uuid.uuid4().hex
        record={**data.model_dump(exclude={"expected_estimate","consent"}),"request_id":request_id,
            "lines":[EstimateLine(**l).model_dump() for l in calculated["lines"]],
            "has_graphics_logo":bool(data.graphics_logo or data.graphics_assets),
            "company_id":user["company_id"],"created_at":datetime.now(timezone.utc).isoformat(),"status":"new","estimate":calculated}
        await db.wrap_quote_requests.insert_one(record)
        return {"request_id":request_id,"status":"new"}

    @router.get("/publication")
    async def publication(user=Depends(require_company_roles("owner", "admin"))):
        doc = await db.wrap_price_lists.find_one({"_id":user["company_id"]},{"public_token":1,"public_name":1,"public_enabled":1})
        return {"token":(doc or {}).get("public_token"),"name":(doc or {}).get("public_name",""),"enabled":(doc or {}).get("public_enabled",False)}

    class Publication(BaseModel):
        name: str = Field(min_length=1,max_length=100)
        enabled: bool

    @router.put("/publication")
    async def publish(data: Publication,user=Depends(require_company_roles("owner","admin"))):
        name=data.name.strip()
        if not name:
            raise HTTPException(422,"Nome obbligatorio")
        doc=await db.wrap_price_lists.find_one_and_update({"_id":user["company_id"]},
            {"$set":{"public_name":name,"public_enabled":data.enabled},
             "$setOnInsert":{"manufacturers":PriceList().manufacturers,"entries":[]}},
            upsert=True,return_document=ReturnDocument.AFTER)
        if not doc.get("public_token"):
            await db.wrap_price_lists.update_one({"_id":user["company_id"],"public_token":{"$exists":False}},{"$set":{"public_token":secrets.token_urlsafe(24)}})
            doc=await db.wrap_price_lists.find_one({"_id":user["company_id"]})
        return {"token":doc["public_token"],"name":name,"enabled":data.enabled}

    async def public_list(token):
        if not re.fullmatch(r"[A-Za-z0-9_-]{32}",token):
            raise HTTPException(404,"Configuratore non disponibile")
        doc=await db.wrap_price_lists.find_one({"public_token":token,"public_enabled":True})
        if not doc:
            raise HTTPException(404,"Configuratore non disponibile")
        return doc

    @router.get("/public/{token}")
    async def public_prices(token: str):
        doc=await public_list(token)
        return {"name":doc["public_name"],"manufacturers":doc.get("manufacturers",[]),"entries":doc.get("entries",[])}

    @router.post("/public/{token}/estimate")
    async def public_estimate(token: str,data: EstimateInput):
        doc=await public_list(token)
        return estimate_prices(data,doc.get("entries",[]))

    @router.post("/public/{token}/requests",status_code=201)
    async def public_request(token: str,data: QuoteRequest):
        doc=await public_list(token)
        if not data.consent or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+",data.email):
            raise HTTPException(422,"Email o consenso mancanti")
        validate_graphics_logo(data)
        calculated=estimate_prices(data,doc.get("entries",[]))
        if {k:calculated[k] for k in ("mode","min_cents","max_cents")} != data.expected_estimate.model_dump():
            raise HTTPException(409,"Listino aggiornato. Controlla il totale.")
        # Atomic per-publication hourly quota; no client-supplied tenant identifier.
        hour=datetime.now(timezone.utc).strftime("%Y%m%d%H")
        quota=await db.wrap_price_lists.update_one({"_id":doc["_id"],"public_enabled":True,"public_token":token,
            "$or":[{"public_quota.hour":{"$ne":hour}},{"public_quota.count":{"$lt":30}}]},
            [{"$set":{"public_quota":{"hour":hour,"count":{"$cond":[{"$eq":["$public_quota.hour",hour]},{"$add":["$public_quota.count",1]},1]}}}}])
        if not quota.matched_count:
            raise HTTPException(429,"Limite richieste raggiunto. Riprova più tardi.")
        request_id="wrap_"+uuid.uuid4().hex
        await db.wrap_quote_requests.insert_one({**data.model_dump(exclude={"expected_estimate","consent"}),
            "lines":[EstimateLine(**l).model_dump() for l in calculated["lines"]],
            "has_graphics_logo":bool(data.graphics_logo or data.graphics_assets),
            "request_id":request_id,"company_id":doc["_id"],"created_at":datetime.now(timezone.utc).isoformat(),
            "status":"new","estimate":calculated,"source":"public"})
        return {"request_id":request_id,"status":"new"}

    @router.get("/requests")
    async def list_requests(user=Depends(require_company_roles("owner", "admin", "member"))):
        return await db.wrap_quote_requests.find({"company_id":user["company_id"]},{"_id":0,"company_id":0,"graphics_logo":0,"graphics_assets":0}).sort("created_at",-1).limit(100).to_list(length=100)

    @router.get("/requests/{request_id}/graphics-logo")
    async def download_graphics_logo(request_id: str,user=Depends(require_company_roles("owner","admin","member"))):
        doc=await db.wrap_quote_requests.find_one({"request_id":request_id,"company_id":user["company_id"]},{"graphics_logo":1})
        if not doc or not doc.get("graphics_logo"):
            raise HTTPException(404,"Logo non disponibile")
        return Response(decode_graphics_logo(doc["graphics_logo"]),media_type="image/png",
                        headers={"Content-Disposition":'attachment; filename="logo-anteprima.png"',"X-Content-Type-Options":"nosniff","Cache-Control":"no-store"})

    @router.get("/requests/{request_id}/graphics-assets/{asset_id}")
    async def download_graphics_asset(request_id: str,asset_id: str,user=Depends(require_company_roles("owner","admin","member"))):
        doc=await db.wrap_quote_requests.find_one({"request_id":request_id,"company_id":user["company_id"]},{"graphics_assets":1})
        asset=(doc or {}).get("graphics_assets",{}).get(asset_id)
        if not asset:
            raise HTTPException(404,"Immagine non disponibile")
        return Response(decode_graphics_logo(asset),media_type="image/png",
            headers={"Content-Disposition":'attachment; filename="grafica-anteprima.png"',"X-Content-Type-Options":"nosniff","Cache-Control":"no-store"})

    @router.patch("/requests/{request_id}/reviewed")
    async def mark_reviewed(request_id: str, user=Depends(require_company_roles("owner", "admin", "member"))):
        updated=await db.wrap_quote_requests.update_one({"request_id":request_id,"company_id":user["company_id"]},{"$set":{"status":"reviewed"}})
        if not updated.matched_count:
            raise HTTPException(404,"Richiesta non trovata")
        return {"status":"reviewed"}
    return router

