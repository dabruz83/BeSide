"""Tenant-scoped manual WRAPCONFIG price lists."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Literal, Optional
from datetime import datetime, timezone

class PriceEntry(BaseModel):
    vehicle: Literal["city", "suv", "wagon", "minivan", "commercial_compact", "commercial_large", "commercial_flatbed"]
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
            key = (entry.vehicle, entry.manufacturer, entry.series, entry.finish, entry.service)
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
    return router
