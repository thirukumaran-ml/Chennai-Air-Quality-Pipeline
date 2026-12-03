import requests
from config.settings import OPENAQ_KEY, BASE, CHENNAI_BBOX, PM25_ID

r = requests.get(
    f"{BASE}/locations",
    headers={"X-API-Key": OPENAQ_KEY},
    params={"bbox": CHENNAI_BBOX, "parameters_id": PM25_ID, "limit": 100},
)
r.raise_for_status()

for loc in r.json()["results"]:
    pm25 = [s["id"] for s in loc["sensors"] if s["parameter"]["name"] == "pm25"]
    first = (loc.get("datetimeFirst") or {}).get("utc")
    last = (loc.get("datetimeLast") or {}).get("utc")
    print(loc["id"], loc["name"], loc["provider"]["name"], pm25, first, last)