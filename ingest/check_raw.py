import glob
import pandas as pd

for f in sorted(glob.glob("data/raw/*.csv")):
    df = pd.read_csv(f)
    col = next(c for c in df.columns if c.endswith("datetimeFrom.utc"))
    t = pd.to_datetime(df[col], utc=True)
    hours = max((t.max() - t.min()).days * 24, 1)
    print(f, len(df), t.min().date(), t.max().date(), f"{len(df) / hours:.0%} of hours filled")