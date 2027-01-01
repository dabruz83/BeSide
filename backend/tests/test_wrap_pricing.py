import sys
import base64
import struct
import zlib
import unittest
from pathlib import Path
from types import SimpleNamespace
from fastapi import FastAPI, HTTPException, Request
from fastapi.testclient import TestClient
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from wrap_pricing import EstimateInput, estimate_prices, build_wrap_pricing_router, CATALOG_TARIFFS

def row(vehicle="commercial_large",service="Full wrap",finish="Lucida",mode="fixed",minimum=150000,maximum=None,brand="3M",series="2080"):
    return dict(vehicle=vehicle,service=service,finish=finish,mode=mode,min_cents=minimum,max_cents=maximum,manufacturer=brand,series=series)

def line(service="full_wrap",manufacturer="3M",series="2080",finish="Lucida"):
    return dict(service=service,manufacturer=manufacturer,series=series,finish=finish)

def estimate(rows,lines=None,vehicle="commercial_large"):
    return estimate_prices(EstimateInput(vehicle=vehicle,lines=lines or [line()]),rows)

class TestPriceEngine(unittest.TestCase):
    def test_exact_price_and_unknown(self):
        self.assertEqual(estimate([row()])["min_cents"],150000)
        self.assertEqual(estimate([row()],vehicle="commercial_compact")["mode"],"quote")
        self.assertEqual(estimate([row()],[line(manufacturer="")])["mode"],"quote")
        self.assertEqual(estimate([row()],[line(finish="Opaca")])["mode"],"quote")
        self.assertEqual(estimate([row(),row()])["mode"],"quote")
    def test_catalog_finish_is_authoritative(self):
        names={"lucida":"Lucida","alta_lucida":"Alta lucida","opaca":"Opaca","satinata":"Satinata",
               "metallizzata":"Metallizzata","perlescente":"Perlescente","cangiante":"Cangiante",
               "carbonio":"Carbonio","texture":"Testurizzata"}
        examples={"2080-G203":"metallizzata","2080-G363":"metallizzata","2080-G53":"lucida",
                  "2080-M203":"metallizzata","2080-M12":"opaca","2080-HG212":"metallizzata",
                  "2080-HG12":"alta_lucida","2080-S363":"metallizzata","2080-S12":"satinata",
                  "2080-GP272":"perlescente","2080-SP281":"cangiante","2080-BR212":"texture",
                  "2080-CFS12":"carbonio"}
        for code, category in examples.items():
            self.assertEqual(CATALOG_TARIFFS["2080|"+code],category)
        self.assertEqual(len(CATALOG_TARIFFS),237)
        for key, category in CATALOG_TARIFFS.items():
            series, code=key.split("|")
            rows=[row(series=series,finish=label,minimum=10000+i) for i,label in enumerate(names.values())]
            match=next(r for r in rows if r["finish"]==names[category])
            data=[{**line(series=series,finish="wrong"),"code":code}]
            with self.subTest(code=code):
                self.assertEqual(estimate(rows,data)["min_cents"],match["min_cents"])
                self.assertEqual(estimate(rows,data)["lines"][0]["finish"],match["finish"])
                self.assertEqual(estimate([r for r in rows if r!=match],data)["mode"],"quote")
        data=[{**line(finish="Lucida"),"code":"2080-HG12"}]
        self.assertEqual(estimate([row(finish="Super lucida")],data)["min_cents"],150000)
        self.assertEqual(estimate([row(finish="Alta lucida"),row(finish="Super lucida")],data)["mode"],"quote")

    def test_combine_modes(self):
        rows=[row(),row(service="Grafica",finish="",mode="range",minimum=10000,maximum=30000)]
        lines=[line(),line(service="graphics",finish="")]
        self.assertEqual((estimate(rows,lines)["mode"],estimate(rows,lines)["max_cents"]),("range",180000))
        rows[1].update(mode="from",max_cents=None)
        self.assertEqual((estimate(rows,lines)["mode"],estimate(rows,lines)["min_cents"]),("from",160000))
        rows[1].update(mode="quote",min_cents=None)
        self.assertEqual(estimate(rows,lines)["mode"],"quote")
    def test_duplicate_and_unsupported_rejected(self):
        for lines in ([line(),line()],[line(),line(service="cofano")],[line(service="vetri")]):
            with self.assertRaises(HTTPException): estimate([row()],lines)

    def test_city_contrast_pricing(self):
        rows=[row(vehicle="city"), row(vehicle="city",service="Cofano",minimum=30000),
              row(vehicle="city",service="Supplemento full wrap · Cofano a contrasto",minimum=5000)]
        lines=[line(),line(service="full_wrap_accent_cofano")]
        self.assertEqual(estimate(rows,lines,"city")["min_cents"],155000)
        self.assertEqual(estimate(rows[:2],lines,"city")["mode"],"quote")
        suv_rows=[{**entry,"vehicle":"suv"} for entry in rows]
        self.assertEqual(estimate(suv_rows,lines,"suv")["min_cents"],155000)
        self.assertEqual(estimate([{**entry,"vehicle":"wagon"} for entry in rows],lines,"wagon")["min_cents"],155000)
        self.assertEqual(estimate([{**entry,"vehicle":"minivan"} for entry in rows],lines,"minivan")["min_cents"],155000)
        for vehicle, items in [("city",[lines[1]]),("city",[line(),line(service="cofano")]),("commercial_large",lines)]:
            with self.assertRaises(HTTPException): estimate(rows,items,vehicle)


class FakeCollection:
    def __init__(self,docs=()):self.docs=list(docs)
    def matches(self,d,q):return all(d.get(k)==v for k,v in q.items())
    async def find_one(self,q,p):return next((dict(d) for d in self.docs if self.matches(d,q)),None)
    async def insert_one(self,d):self.docs.append(dict(d))
    def find(self,q,p):
        found=[{k:v for k,v in d.items() if k not in p or p[k]!=0} for d in self.docs if self.matches(d,q)]
        class Cursor:
            def sort(self,*a):return self
            def limit(self,*a):return self
            async def to_list(self,length):return found[:length]
        return Cursor()
    async def update_one(self,q,data,upsert=False):
        for d in self.docs:
            if self.matches(d,q):
                d.update(data["$set"]);return SimpleNamespace(matched_count=1)
        if upsert:self.docs.append({**q,**data["$set"]})
        return SimpleNamespace(matched_count=0)

class TestRoutes(unittest.TestCase):
    def setUp(self):
        self.db=SimpleNamespace(wrap_price_lists=FakeCollection([{"_id":"A","entries":[row()]},{"_id":"B","entries":[row(minimum=99999)]}]),wrap_quote_requests=FakeCollection())
        def roles(*allowed):
            async def get(request:Request):
                role=request.headers.get("role","owner")
                if role not in allowed:raise HTTPException(403,"Forbidden")
                return {"company_id":request.headers.get("company","A"),"role":role}
            return get
        app=FastAPI();app.include_router(build_wrap_pricing_router(self.db,roles));self.client=TestClient(app)
    def test_tenant_scoped_estimate(self):
        data={"vehicle":"commercial_large","lines":[line()]}
        self.assertEqual(self.client.post("/api/wrap-pricing/estimate",json=data).json()["min_cents"],150000)
        self.assertEqual(self.client.post("/api/wrap-pricing/estimate",json=data,headers={"company":"B"}).json()["min_cents"],99999)
    def test_graphic_logo_attachment_tenant_isolation(self):
        def chunk(tag,data):
            return struct.pack(">I",len(data))+tag+data+struct.pack(">I",zlib.crc32(tag+data))
        raw=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",1,1,8,6,0,0,0))+chunk(b"IDAT",zlib.compress(b"\x00\xff\x00\x00\xff"))+chunk(b"IEND",b"")
        logo="data:image/png;base64,"+base64.b64encode(raw).decode()
        data={"vehicle":"city","lines":[line(service="graphics",manufacturer="")],"email":"test@example.com","consent":True,"expected_estimate":{"mode":"quote"},"graphics_logo":logo}
        self.assertEqual(self.client.post("/api/wrap-pricing/requests",json={**data,"vehicle":"wagon"}).status_code,201)
        r=self.client.post("/api/wrap-pricing/requests",json=data)
        self.assertEqual(r.status_code,201,r.text)
        rid=r.json()["request_id"]
        response=self.client.get("/api/wrap-pricing/requests").json()[0]
        self.assertTrue(response["has_graphics_logo"])
        self.assertNotIn("graphics_logo",response)
        url=f"/api/wrap-pricing/requests/{rid}/graphics-logo"
        self.assertEqual(self.client.get(url).content,raw)
        self.assertEqual(self.client.get(url,headers={"company":"B"}).status_code,404)
        self.assertEqual(self.client.get(url,headers={"role":"viewer"}).status_code,403)
        for invalid in ("data:image/svg+xml;base64,YQ==","data:image/png;base64,YQ=="):
            self.assertEqual(self.client.post("/api/wrap-pricing/requests",json={**data,"graphics_logo":invalid}).status_code,422)
        self.assertEqual(self.client.post("/api/wrap-pricing/requests",json={**data,"lines":[line()]}).status_code,422)

    def test_commercial_artwork_is_saved_for_correct_company(self):
        def chunk(tag,data):
            return struct.pack(">I",len(data))+tag+data+struct.pack(">I",zlib.crc32(tag+data))
        raw=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",1,1,8,6,0,0,0))+chunk(b"IDAT",zlib.compress(b"\x00\xff\x00\x00\xff"))+chunk(b"IEND",b"")
        logo="data:image/png;base64,"+base64.b64encode(raw).decode()
        config='{"layout":"wave","placements":{"rear":{"motif":{"x":12,"y":23,"scale":2,"rotation":5}}}}'
        for vehicle in ("commercial_compact","commercial_large","commercial_flatbed"):
            data={"vehicle":vehicle,"lines":[line(service="graphics",manufacturer="")],"email":"test@example.com","consent":True,"expected_estimate":{"mode":"quote"},"graphics_logo":logo,"graphics_configuration":config}
            r=self.client.post("/api/wrap-pricing/requests",json=data)
            self.assertEqual(r.status_code,201,r.text)
            rid=r.json()["request_id"]
            record=next(item for item in self.client.get("/api/wrap-pricing/requests").json() if item["request_id"]==rid)
            self.assertEqual(record["graphics_configuration"],config)
            self.assertNotIn("graphics_logo",record)
            url=f"/api/wrap-pricing/requests/{rid}/graphics-logo"
            self.assertEqual(self.client.get(url).content,raw)
            self.assertEqual(self.client.get(url,headers={"company":"B"}).status_code,404)
            self.assertEqual(self.client.post("/api/wrap-pricing/requests",json={**data,"graphics_configuration":"[]"}).status_code,422)

    def test_multi_graphics_roundtrip_assets_price_and_permissions(self):
        import json
        def chunk(tag,data):
            return struct.pack(">I",len(data))+tag+data+struct.pack(">I",zlib.crc32(tag+data))
        raw=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",1,1,8,6,0,0,0))+chunk(b"IDAT",zlib.compress(b"\x00\xff\x00\x00\xff"))+chunk(b"IEND",b"")
        logo="data:image/png;base64,"+base64.b64encode(raw).decode()
        items=[{"id":"mountain","kind":"motif","preset":"montagne","hex":"#FF0000"},
               {"id":"stripe","kind":"motif","preset":"striscia-singola","hex":"#00FF00","layout":{"front":{"motif":{"scaleX":1.5,"scaleY":.8,"crop":{"left":.1,"right":.2}}}}},
               {"id":"brand","kind":"image","logoRef":"brand"}]
        for vehicle in ("city","suv","wagon","minivan","commercial_compact","commercial_large","commercial_flatbed"):
            config=json.dumps({"version":2,"items":items})
            data={"vehicle":vehicle,"lines":[line(service="graphics",manufacturer="")],"email":"test@example.com","consent":True,"expected_estimate":{"mode":"quote"},"graphics_configuration":config,"graphics_assets":{"brand":logo}}
            response=self.client.post("/api/wrap-pricing/requests",json=data)
            self.assertEqual(response.status_code,201,response.text)
            rid=response.json()["request_id"]
            record=next(r for r in self.client.get("/api/wrap-pricing/requests").json() if r["request_id"]==rid)
            self.assertEqual(record["graphics_configuration"],config)
            self.assertEqual(len(record["lines"]),1)
            self.assertNotIn("graphics_assets",record)
            url=f"/api/wrap-pricing/requests/{rid}/graphics-assets/brand"
            self.assertEqual(self.client.get(url).content,raw)
            self.assertEqual(self.client.get(url,headers={"company":"B"}).status_code,404)
            self.assertEqual(self.client.get(url,headers={"role":"viewer"}).status_code,403)
        for invalid in [items+[items[0]],items*5,[{**items[0],"scaleX":float('inf')}],[{**items[0],"crop":{"left":.7,"right":.6}}],[{**items[0],"hex":"bad"}], [{**items[0],"logo":"data:image/svg+xml,bad"}]]:
            bad={**data,"graphics_configuration":json.dumps({"version":2,"items":invalid})}
            self.assertEqual(self.client.post("/api/wrap-pricing/requests",json=bad).status_code,422)
        self.assertEqual(self.client.post("/api/wrap-pricing/requests",json={**data,"graphics_assets":{"brand":"data:image/png;base64,YQ=="}}).status_code,422)
        self.assertEqual(self.client.post("/api/wrap-pricing/requests",json={**data,"lines":data["lines"]*2}).status_code,422)

    def test_request_stale_price_and_tenant_isolation(self):
        data={"vehicle":"commercial_large","lines":[line(manufacturer="")],"email":"test@example.com","consent":True,"expected_estimate":{"mode":"fixed","min_cents":1}}
        self.assertEqual(self.client.post("/api/wrap-pricing/requests",json=data).status_code,409)
        data["expected_estimate"]={"mode":"quote"}
        response=self.client.post("/api/wrap-pricing/requests",json=data)
        self.assertEqual(response.status_code,201,response.text)
        rid=response.json()["request_id"]
        self.assertEqual(len(self.client.get("/api/wrap-pricing/requests").json()),1)
        self.assertEqual(self.client.get("/api/wrap-pricing/requests",headers={"company":"B"}).json(),[])
        self.assertEqual(self.client.get("/api/wrap-pricing/requests",headers={"role":"viewer"}).status_code,403)
        self.assertEqual(self.client.patch(f"/api/wrap-pricing/requests/{rid}/reviewed",headers={"company":"B"}).status_code,404)
        self.assertEqual(self.client.patch(f"/api/wrap-pricing/requests/{rid}/reviewed").status_code,200)
        self.assertEqual(self.client.get("/api/wrap-pricing/requests").json()[0]["status"],"reviewed")

if __name__=="__main__":unittest.main()
