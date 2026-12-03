
from pyspark.sql import SparkSession, functions as F

# 1. Initialize Spark
spark = (
    SparkSession.builder
    .master("local[*]")
    .appName("AirQualityPipeline")
    .config("spark.sql.shuffle.partitions", "4")
    .getOrCreate()
)

spark.sparkContext.setLogLevel("WARN")

# 2. Define incoming CSV schema
schema = """
    location_id INT,
    sensor_id INT,
    ts_utc STRING,
    value DOUBLE,
    coverage_pct DOUBLE
"""

# 3. Read streaming data from landing folder
raw = (
    spark.readStream
    .schema(schema)
    .option("header", True)
    .option("maxFilesPerTrigger", 20)
    .csv("data/landing")
)

# 4. Bronze layer: Preserve incoming records
bronze = (
    raw
    .withColumn(
        "ts",
        F.to_timestamp("ts_utc", "yyyy-MM-dd'T'HH:mm:ssX")
    )
    .withColumn("ingested_at", F.current_timestamp())
)

# 5. Silver layer: Clean and transform records
silver = (
    bronze
    .filter(
        F.col("value").isNotNull()
        & (F.col("value") >= 0)
        & (F.col("value") < 1000)
        & (F.col("coverage_pct") >= 75)
    )
    .withWatermark("ts", "1 day")
    .dropDuplicates(["location_id", "ts"])
    .withColumn(
        "ts_local",
        F.from_utc_timestamp("ts", "Asia/Kolkata")
    )
    .select(
        "location_id",
        "ts",
        "ts_local",
        "value",
        "coverage_pct"
    )
)

# 6. Write streaming data to Parquet
def sink(df, name):
    return (
        df.writeStream
        .format("parquet")
        .outputMode("append")
        .option("path", f"data/{name}")
        .option("checkpointLocation", f"data/checkpoints/{name}")
        .trigger(processingTime="5 seconds")
        .start()
    )

# 7. Start Bronze and Silver streaming queries
bronze_query = sink(bronze, "bronze")
silver_query = sink(silver, "silver")

# 8. Keep Spark streaming active
spark.streams.awaitAnyTermination()
