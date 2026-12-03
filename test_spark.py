from pyspark.sql import SparkSession
spark = SparkSession.builder.master("local[*]").getOrCreate()
spark.range(5).write.mode("overwrite").parquet("data/_test")
print(spark.read.parquet("data/_test").count())