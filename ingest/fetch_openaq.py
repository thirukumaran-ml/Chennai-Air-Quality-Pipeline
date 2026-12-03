import time
from pathlib import Path

import pandas as pd
import requests

from config.settings import OPENAQ_KEY, BASE, SENSORS, START, END

OUT = Path("data/raw")
OUT.mkdir(parents=True, exist_ok=True)


def fetch(sensor_id):
    rows, page = [], 1
    while True:
        r = requests.get(
            f"{BASE}/sensors/{sensor_id}/hours",
            headers={"X-API-Key": OPENAQ_KEY},
            params={"datetime_from": START, "datetime_to": END, "limit": 1000, "page": page},
        )
        if r.status_code == 429:      # rate limited: wait and retry the same page
            time.sleep(30)
            continue
        r.raise_for_status()
        res = r.json()["results"]
        rows += res
        if len(res) < 1000:
            break
        page += 1
        time.sleep(1.1)               # stay under the per-minute limit
    return rows


for sid, loc in SENSORS.items():
    df = pd.json_normalize(fetch(sid))
    df["sensor_id"], df["location_id"] = sid, loc
    df.to_csv(OUT / f"{loc}_{sid}.csv", index=False)
    print(sid, loc, len(df))
    time.sleep(2)