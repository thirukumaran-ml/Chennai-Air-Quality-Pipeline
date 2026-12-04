from pathlib import Path
import pandas as pd


GOLD_DIR = Path("data/gold")

EXPECTED_COUNTS = {
    "stations": 5,
    "hourly_air_quality": 11660,
    "daily_air_quality": 490,
    "monthly_air_quality": 20,
    "station_summary": 5,
    "data_quality_report": 365,
}


def test_gold_table_row_counts():
    for table, expected_rows in EXPECTED_COUNTS.items():
        table_path = GOLD_DIR / table
        assert table_path.exists(), f"Missing Gold table directory: {table_path}"
        df = pd.read_parquet(table_path)
        assert len(df) == expected_rows, f"{table} expected {expected_rows} rows, got {len(df)}"


def test_bronze_silver_reconciliation():
    dqr = pd.read_parquet(GOLD_DIR / "data_quality_report")
    assert int(dqr["total_bronze_records"].sum()) == 7833
    assert int(dqr["valid_silver_records"].sum()) == 6970
    assert int(dqr["rejected_records"].sum()) == 863
    assert int(dqr["null_value_count"].sum()) == 4
    assert int(dqr["out_of_range_count"].sum()) == 0
    assert int(dqr["low_coverage_count"].sum()) == 859
    assert int(dqr["duplicate_count"].sum()) == 0


def test_ist_timezone_offset():
    hourly = pd.read_parquet(GOLD_DIR / "hourly_air_quality")
    offsets = hourly["ts_ist"] - hourly["hour_ts"]
    assert (offsets == pd.Timedelta(hours=5, minutes=30)).all()


def test_manali_extreme_plume_preserved():
    summary = pd.read_parquet(GOLD_DIR / "station_summary")
    manali = summary[summary["location_id"] == 2586]
    assert len(manali) == 1
    assert float(manali["max_pm25"].iloc[0]) == 757.0
