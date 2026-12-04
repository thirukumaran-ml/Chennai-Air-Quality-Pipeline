import os
import sys
from pathlib import Path
from pyspark.sql import SparkSession, Window
from pyspark.sql import functions as F
from pyspark.sql.types import IntegerType, StringType, StructField, StructType


STATIONS_DATA = [
    (2586, "Manali", "Chennai"),
    (5655, "Velachery", "Chennai"),
    (11578, "Royapuram", "Chennai"),
    (11579, "Kodungaiyur", "Chennai"),
    (11581, "Arumbakkam", "Chennai"),
]


def create_spark_session() -> SparkSession:
    os.environ.setdefault("PYSPARK_PYTHON", sys.executable)
    os.environ.setdefault("PYSPARK_DRIVER_PYTHON", sys.executable)
    spark = (
        SparkSession.builder.appName("ChennaiAirQualityGoldTransformations")
        .master("local[*]")
        .config("spark.sql.session.timeZone", "UTC")
        .getOrCreate()
    )
    spark.sparkContext.setLogLevel("WARN")
    return spark


def write_gold_table(df, output_dir: Path, name: str) -> int:
    target = output_dir / name
    row_count = df.count()
    df.coalesce(1).write.mode("overwrite").parquet(str(target))
    print(f"[GOLD] {name:<22} -> {row_count:>6} rows written to {target}")
    return row_count


def main() -> None:
    spark = create_spark_session()

    bronze_path = Path("data/bronze")
    silver_path = Path("data/silver")
    gold_path = Path("data/gold")
    gold_path.mkdir(parents=True, exist_ok=True)

    # 1. Stations dimension table
    station_schema = StructType(
        [
            StructField("location_id", IntegerType(), False),
            StructField("station_name", StringType(), False),
            StructField("city", StringType(), False),
        ]
    )
    stations_df = spark.createDataFrame(STATIONS_DATA, schema=station_schema)
    write_gold_table(stations_df, gold_path, "stations")

    # 2. Load Bronze and Silver
    bronze_df = spark.read.parquet(str(bronze_path))
    silver_df = spark.read.parquet(str(silver_path)).select(
        "location_id",
        "ts",
        "value",
        "coverage_pct",
    )

    # Derive explicit IST fields from UTC `ts`
    silver_ist = (
        silver_df.withColumn("ts_ist", F.from_utc_timestamp(F.col("ts"), "Asia/Kolkata"))
        .withColumn("date_ist", F.to_date(F.col("ts_ist")))
        .withColumn("hour_ist", F.hour(F.col("ts_ist")))
        .withColumn("month_ist", F.date_format(F.col("ts_ist"), "yyyy-MM"))
    )

    # 3. Continuous Hourly Spine (location_id x hour_ts)
    bounds = silver_ist.agg(
        F.min("ts").alias("min_ts"),
        F.max("ts").alias("max_ts"),
    ).collect()[0]

    hours_spine = spark.range(1).select(
        F.explode(
            F.sequence(
                F.lit(bounds["min_ts"]).cast("timestamp"),
                F.lit(bounds["max_ts"]).cast("timestamp"),
                F.expr("INTERVAL 1 HOUR"),
            )
        ).alias("hour_ts")
    )

    station_hour_spine = stations_df.select("location_id", "station_name").crossJoin(
        hours_spine
    )

    hourly_gold = (
        station_hour_spine.join(
            silver_ist.select(
                "location_id",
                F.col("ts").alias("hour_ts"),
                "value",
                "coverage_pct",
            ),
            on=["location_id", "hour_ts"],
            how="left",
        )
        .withColumn("ts_ist", F.from_utc_timestamp(F.col("hour_ts"), "Asia/Kolkata"))
        .withColumn("date_ist", F.to_date(F.col("ts_ist")))
        .withColumn("hour_ist", F.hour(F.col("ts_ist")))
        .withColumn("is_observed", F.col("value").isNotNull())
        .select(
            "location_id",
            "station_name",
            "hour_ts",
            "ts_ist",
            "date_ist",
            "hour_ist",
            "value",
            "coverage_pct",
            "is_observed",
        )
        .orderBy("location_id", "hour_ts")
    )
    write_gold_table(hourly_gold, gold_path, "hourly_air_quality")

    # 4. Daily Air Quality (IST calendar day grain, rolled up from hourly spine)
    daily_gold = (
        hourly_gold.groupBy("location_id", "station_name", "date_ist")
        .agg(
            F.round(F.avg("value"), 2).alias("avg_pm25"),
            F.min("value").alias("min_pm25"),
            F.max("value").alias("max_pm25"),
            F.round(F.avg("coverage_pct"), 2).alias("avg_coverage_pct"),
            F.sum(F.when(F.col("is_observed"), 1).otherwise(0)).alias("observed_hours"),
            F.count("*").alias("expected_hours"),
        )
        .withColumn(
            "completeness_pct",
            F.round((F.col("observed_hours") / F.col("expected_hours")) * 100.0, 2),
        )
        .orderBy("location_id", "date_ist")
    )
    write_gold_table(daily_gold, gold_path, "daily_air_quality")

    # 5. Monthly Air Quality (IST month grain)
    monthly_gold = (
        hourly_gold.withColumn("month_ist", F.date_format(F.col("ts_ist"), "yyyy-MM"))
        .groupBy("location_id", "station_name", "month_ist")
        .agg(
            F.round(F.avg("value"), 2).alias("avg_pm25"),
            F.min("value").alias("min_pm25"),
            F.max("value").alias("max_pm25"),
            F.round(F.avg("coverage_pct"), 2).alias("avg_coverage_pct"),
            F.sum(F.when(F.col("is_observed"), 1).otherwise(0)).alias("observed_hours"),
            F.count("*").alias("expected_hours"),
        )
        .withColumn(
            "completeness_pct",
            F.round((F.col("observed_hours") / F.col("expected_hours")) * 100.0, 2),
        )
        .orderBy("location_id", "month_ist")
    )
    write_gold_table(monthly_gold, gold_path, "monthly_air_quality")

    # 6. Station Summary (overall station KPIs)
    station_summary = (
        hourly_gold.groupBy("location_id", "station_name")
        .agg(
            F.round(F.avg("value"), 2).alias("avg_pm25"),
            F.min("value").alias("min_pm25"),
            F.max("value").alias("max_pm25"),
            F.round(F.avg("coverage_pct"), 2).alias("avg_coverage_pct"),
            F.sum(F.when(F.col("is_observed"), 1).otherwise(0)).alias("valid_observations"),
            F.count("*").alias("expected_hours"),
            F.min(F.when(F.col("is_observed"), F.col("hour_ts"))).alias("first_observed_ts"),
            F.max(F.when(F.col("is_observed"), F.col("hour_ts"))).alias("last_observed_ts"),
        )
        .withColumn(
            "completeness_pct",
            F.round((F.col("valid_observations") / F.col("expected_hours")) * 100.0, 2),
        )
        .orderBy("location_id")
    )
    write_gold_table(station_summary, gold_path, "station_summary")

    # 7. Data Quality Report (evaluated from Bronze with mutually exclusive rules)
    dedup_window = Window.partitionBy("location_id", "ts").orderBy(F.col("ts"))
    bronze_classified = (
        bronze_df.withColumn("ts_ist", F.from_utc_timestamp(F.col("ts"), "Asia/Kolkata"))
        .withColumn("date_ist", F.to_date(F.col("ts_ist")))
        .withColumn("rn", F.row_number().over(dedup_window))
        .withColumn(
            "quality_status",
            F.when(F.col("value").isNull(), F.lit("null_value"))
            .when((F.col("value") < 0) | (F.col("value") >= 1000), F.lit("out_of_range"))
            .when(F.col("coverage_pct") < 75.0, F.lit("low_coverage"))
            .when(F.col("rn") > 1, F.lit("duplicate"))
            .otherwise(F.lit("valid")),
        )
    )

    data_quality_report = (
        bronze_classified.join(
            stations_df.select("location_id", "station_name"),
            on="location_id",
            how="left",
        )
        .groupBy("location_id", "station_name", "date_ist")
        .agg(
            F.count("*").alias("total_bronze_records"),
            F.sum(F.when(F.col("quality_status") == "valid", 1).otherwise(0)).alias(
                "valid_silver_records"
            ),
            F.sum(F.when(F.col("quality_status") != "valid", 1).otherwise(0)).alias(
                "rejected_records"
            ),
            F.sum(F.when(F.col("quality_status") == "null_value", 1).otherwise(0)).alias(
                "null_value_count"
            ),
            F.sum(F.when(F.col("quality_status") == "out_of_range", 1).otherwise(0)).alias(
                "out_of_range_count"
            ),
            F.sum(F.when(F.col("quality_status") == "low_coverage", 1).otherwise(0)).alias(
                "low_coverage_count"
            ),
            F.sum(F.when(F.col("quality_status") == "duplicate", 1).otherwise(0)).alias(
                "duplicate_count"
            ),
            F.round(F.avg("coverage_pct"), 2).alias("avg_raw_coverage_pct"),
        )
        .orderBy("location_id", "date_ist")
    )
    write_gold_table(data_quality_report, gold_path, "data_quality_report")

    spark.stop()


if __name__ == "__main__":
    main()