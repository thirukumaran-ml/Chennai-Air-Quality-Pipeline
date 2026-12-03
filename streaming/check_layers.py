import pandas as pd

b = pd.read_parquet("data/bronze")
s = pd.read_parquet("data/silver")

g = b.groupby("location_id").agg(bronze=("ts", "size"), first=("ts", "min"), last=("ts", "max"))
g["silver"] = s.groupby("location_id").size()
g["dropped_%"] = ((1 - g["silver"] / g["bronze"]) * 100).round(1)
print(g)

print("null values:", b["value"].isna().sum(),
      "| coverage<75:", (b["coverage_pct"] < 75).sum(),
      "| negative:", (b["value"] < 0).sum(),
      "| >=1000:", (b["value"] >= 1000).sum())
print(b["value"].describe())

print("\n--- Extreme PM2.5 Readings ---")

print(
    b[b["value"] > 200][
        ["location_id", "sensor_id", "ts", "value", "coverage_pct"]
    ].sort_values("value", ascending=False).head(15)
)

print("\n--- High Value Counts ---")

for threshold in [100, 200, 300, 500]:
    print(f"Above {threshold}: {(b['value'] > threshold).sum()}")

print("\n--- Manali Sensor Readings Around Extreme Events ---")

manali = b[
    (b["location_id"] == 2586) &
    (b["sensor_id"] == 12235653)
].copy()

manali["ts"] = pd.to_datetime(manali["ts"])

print(
    manali[
        (manali["ts"] >= "2025-04-19 15:00:00") &
        (manali["ts"] <= "2025-04-20 06:00:00")
    ][["ts", "value", "coverage_pct"]]
    .sort_values("ts")
    .to_string(index=False)
)

print("\n--- Comparing Both Manali Sensors ---")

comparison = b[
    (b["location_id"] == 2586) &
    (b["ts"] >= "2025-04-19 15:00:00") &
    (b["ts"] <= "2025-04-20 06:00:00")
][["sensor_id", "ts", "value", "coverage_pct"]]

print(
    comparison
    .sort_values(["ts", "sensor_id"])
    .to_string(index=False)
)

print("\n--- Manali Sensor Data Availability ---")

manali_sensors = b[b["location_id"] == 2586]

sensor_summary = manali_sensors.groupby("sensor_id").agg(
    records=("value", "size"),
    first_reading=("ts", "min"),
    last_reading=("ts", "max"),
    mean_value=("value", "mean"),
    max_value=("value", "max")
)

print(sensor_summary)

print("\n--- Duplicate Location-Timestamp Records ---")

duplicates = b.duplicated(
    subset=["location_id", "ts"],
    keep=False
)

print("Duplicate records:", duplicates.sum())

print(
    b[duplicates][
        ["location_id", "sensor_id", "ts", "value"]
    ].sort_values(["location_id", "ts"]).head(20)
)

print("\n--- Sensor Availability by Location ---")

sensor_summary = b.groupby(
    ["location_id", "sensor_id"]
).agg(
    records=("value", "size"),
    first_reading=("ts", "min"),
    last_reading=("ts", "max"),
    mean_value=("value", "mean"),
    max_value=("value", "max")
).reset_index()

print(sensor_summary.to_string(index=False))

print("\n--- Hourly Data Gap Analysis ---")

for location_id, group in b.groupby("location_id"):

    group = group.sort_values("ts")

    gaps = group["ts"].diff()

    print(f"\nLocation: {location_id}")
    print("Records:", len(group))
    print("First:", group["ts"].min())
    print("Last:", group["ts"].max())
    print("Gaps greater than 1 hour:", (gaps > pd.Timedelta(hours=1)).sum())
    print("Largest gap:", gaps.max())