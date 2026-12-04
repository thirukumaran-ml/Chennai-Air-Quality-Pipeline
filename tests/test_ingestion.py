from pathlib import Path
import pandas as pd

from analytics.gold_transformations import STATIONS_DATA


EXPECTED_STATIONS = {
    2586: "Manali",
    5655: "Velachery",
    11578: "Royapuram",
    11579: "Kodungaiyur",
    11581: "Arumbakkam",
}


def test_station_id_mappings():
    mapped = {loc_id: name for loc_id, name, _ in STATIONS_DATA}
    assert mapped == EXPECTED_STATIONS
    assert all(city == "Chennai" for _, _, city in STATIONS_DATA)


def test_silver_schema_columns():
    silver_dir = Path("data/silver")
    assert silver_dir.exists(), "data/silver directory must exist"
    df = pd.read_parquet(silver_dir)
    assert list(df.columns) == [
        "location_id",
        "ts",
        "ts_local",
        "value",
        "coverage_pct",
    ]


def test_silver_quality_boundaries():
    df = pd.read_parquet("data/silver")
    assert len(df) == 6970
    assert df["value"].notna().all()
    assert (df["value"] >= 0).all()
    assert (df["value"] < 1000).all()
    assert (df["coverage_pct"] >= 75.0).all()
    assert df.duplicated(subset=["location_id", "ts"]).sum() == 0
    assert set(df["location_id"].unique()) == set(EXPECTED_STATIONS.keys())
