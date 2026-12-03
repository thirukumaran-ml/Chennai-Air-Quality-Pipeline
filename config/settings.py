import os
from dotenv import load_dotenv

load_dotenv()
OPENAQ_KEY = os.getenv("OPENAQ_API_KEY")
BASE = "https://api.openaq.org/v3"
CHENNAI_BBOX = "80.10,12.85,80.35,13.25"   # minLon,minLat,maxLon,maxLat
PM25_ID = 2

SENSORS = {  # sensor_id: location_id
    12235653: 2586, 14319: 2586,
    12235531: 5655, 15136: 5655,
    39321: 11578, 12236299: 11578,
    12236308: 11579, 39326: 11579,
    12236274: 11581, 39335: 11581,
}
START = "2021-01-01T00:00:00Z"
END = "2026-12-03T00:00:00Z"