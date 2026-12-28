import sys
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
        for vehicle, items in [("city",[lines[1]]),("city",[line(),line(service="cofano")]),("suv",lines)]:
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
