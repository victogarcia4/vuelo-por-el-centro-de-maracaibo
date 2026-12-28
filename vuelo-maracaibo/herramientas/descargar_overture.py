"""Descarga de Overture Maps los datos de la zona a herramientas/data/ (solo si quieres regenerar la ciudad).
Uso: pip install -r requirements.txt && python descargar_overture.py [version]"""
import json, os, sys
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, shapely
VERSION = sys.argv[1] if len(sys.argv) > 1 else "2026-12-16.0"
os.chdir(os.path.dirname(os.path.abspath(__file__))); os.makedirs("data", exist_ok=True)
proxy = os.environ.get("HTTPS_PROXY")
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", **({"proxy_options": proxy} if proxy else {}))
CENTRO = (-71.63087, 10.6165, -71.58691, 10.6606)
TRABAJOS = [("b_buildings", "buildings/type=building", CENTRO), ("parts", "buildings/type=building_part", (-71.632, 10.627, -71.594, 10.660)),
    ("r_roads", "transportation/type=segment", CENTRO), ("r_infra", "base/type=infrastructure", CENTRO), ("r_land", "base/type=land", CENTRO),
    ("w_water", "base/type=water", (-71.80, 10.45, -71.35, 10.80)), ("u_roads", "transportation/type=segment", (-71.63, 10.54, -71.52, 10.62))]
COLS = ("id", "names", "height", "num_floors", "subtype", "class", "geometry", "sources")
for nombre, tema, b in TRABAJOS:
    d = ds.dataset(f"overturemaps-us-west-2/release/{VERSION}/theme={tema}", filesystem=s3, format="parquet")
    f = (pc.field("bbox", "xmin") < b[2]) & (pc.field("bbox", "xmax") > b[0]) & (pc.field("bbox", "ymin") < b[3]) & (pc.field("bbox", "ymax") > b[1])
    filas = d.to_table(columns=[c for c in COLS if c in d.schema.names], filter=f).to_pylist()
    for x in filas:
        x["geometry"] = shapely.geometry.mapping(shapely.from_wkb(x["geometry"]))
        x["name"] = (x.pop("names", None) or {}).get("primary")
        x["src"] = [s["dataset"] for s in x.pop("sources", None) or []]
    json.dump(filas, open(f"data/{nombre}.json", "w")); print(nombre, len(filas), flush=True)
