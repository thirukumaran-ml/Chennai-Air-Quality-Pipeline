import os
from pathlib import Path
from typing import Any

import pandas as pd
import psycopg2
from dotenv import load_dotenv
from psycopg2.extras import execute_values


GOLD_TABLES = [
    "stations",
    "hourly_air_quality",
    "daily_air_quality",
    "monthly_air_quality",
    "station_summary",
    "data_quality_report",
]

UTC_TS_COLUMNS = {"hour_ts", "first_observed_ts", "last_observed_ts"}


def _normalize_value(val: Any, is_utc_ts: bool = False) -> Any:
    """Convert Pandas/NumPy scalars and missing values to psycopg2-safe Python types."""
    if val is None or pd.isna(val):
        return None
    if isinstance(val, pd.Timestamp):
        if is_utc_ts:
            val = val.tz_localize("UTC") if val.tzinfo is None else val.tz_convert("UTC")
        return val.to_pydatetime()
    if hasattr(val, "item"):
        return val.item()
    return val


def dataframe_to_rows(df: pd.DataFrame) -> tuple[list[str], list[tuple[Any, ...]]]:
    """Convert a Gold Parquet DataFrame into column names and Python-native row tuples."""
    columns = list(df.columns)
    utc_flags = [col in UTC_TS_COLUMNS for col in columns]
    rows = [
        tuple(_normalize_value(val, is_utc_ts=is_utc) for val, is_utc in zip(row, utc_flags))
        for row in df.itertuples(index=False, name=None)
    ]
    return columns, rows


def main() -> None:
    load_dotenv()
    db_url = (os.getenv("SUPABASE_DB_URL") or "").strip()
    if db_url.startswith("SUPABASE_DB_URL="):
        db_url = db_url.split("=", 1)[1].strip()
    db_url = db_url.strip('"').strip("'")
    if not db_url:
        raise RuntimeError("SUPABASE_DB_URL is not set in environment or .env")

    schema_path = Path("database/schema.sql")
    gold_dir = Path("data/gold")
    schema_sql = schema_path.read_text(encoding="utf-8")

    conn = psycopg2.connect(db_url)
    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute(schema_sql)
                truncate_targets = ", ".join(GOLD_TABLES)
                cur.execute(f"TRUNCATE TABLE {truncate_targets} CASCADE;")

                for table in GOLD_TABLES:
                    df = pd.read_parquet(gold_dir / table)
                    columns, rows = dataframe_to_rows(df)
                    cols_sql = ", ".join(columns)
                    insert_sql = f"INSERT INTO {table} ({cols_sql}) VALUES %s"
                    execute_values(cur, insert_sql, rows, page_size=1000)
                    print(f"[DB] {table:<22} -> {len(rows):>6} rows loaded")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
