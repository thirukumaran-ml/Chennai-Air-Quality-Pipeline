import glob
import sys
import time
from pathlib import Path

import pandas as pd

LANDING = Path("data/landing")
LANDING.mkdir(parents=True, exist_ok=True)
for f in LANDING.glob("*"):          # start clean on every run
    f.unlink()

DELAY = float(sys.argv[1]) if len(sys.argv) > 1 else 2.0

df = pd.concat(pd.read_csv(f) for f in glob.glob("data/raw/*.csv"))
df = df.rename(columns={"period.datetimeFrom.utc": "ts_utc",
                        "coverage.percentComplete": "coverage_pct"})
df = df[["location_id", "sensor_id", "ts_utc", "value", "coverage_pct"]]
df["day"] = pd.to_datetime(df["ts_utc"], utc=True).dt.date
df = df.sort_values("ts_utc")

for day, chunk in df.groupby("day"):
    tmp = LANDING / f".{day}.tmp"            # hidden file: Spark ignores it
    chunk.drop(columns="day").to_csv(tmp, index=False)
    tmp.rename(LANDING / f"batch_{day}.csv")  # appears fully written
    print("sent", day, len(chunk), flush=True)
    time.sleep(DELAY)