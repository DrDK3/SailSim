"""SailSim: today's shops in Dartmouth and Kingswear, for the shopfronts (src/render/fabric/todayShops.json).

Gull Britannia's shopfronts came with 1967's trades dealt by chance. Here each town building that holds a shop, cafe,
restaurant or pub today has the generic word of its trade, from the Overture Maps places theme. Only the word is kept,
never a business's name: names are read here only to tell a deli from a cafe or a butcher from a grocer.

    python -I tools/geodata/today_shops.py fetch PLACES_JSON [--release 2026-12-16.0]   the places in the map's box
    python -I tools/geodata/today_shops.py build PLACES_JSON                             src/render/fabric/todayShops.json

`fetch` reads the public Overture bucket anonymously (pyarrow); `build` needs pyproj and shapely
(research/geodata/requirements.txt). Licence and attribution: docs/SOURCES.md G11.
"""
import argparse
import collections
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
BBOX = (-3.62, 50.30, -3.52, 50.39)  # as research/geodata/extract_overture.py
PROJ = "+proj=tmerc +lat_0=50.34801 +lon_0=-3.57339 +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m +no_defs"  # common.py PROJ
# The two towns (src/render/population.ts TOWNS), local metres.
TOWNS = [(-720, -180, -40, 1000), (-60, 420, -220, 420)]
LEAST_CONFIDENCE = 0.5
NEAR = 4.0  # m: a place this close to a building's outline is in it (the points stand on the pavement as often as not)
# When a building holds several, the trade it shows: shops before food and drink, food and drink before offices (E).
ORDER = [
    "POST OFFICE", "CHEMIST", "BAKER", "BUTCHER", "GREENGROCER", "FISHMONGER", "FISH AND CHIPS", "DELI", "GROCER",
    "CONFECTIONER", "ICE CREAM", "CLOTHING", "GIFTS", "GALLERY", "JEWELLER", "BOOKSELLER", "ANTIQUES", "CHARITY SHOP",
    "CHANDLER", "IRONMONGER", "CAFE", "RESTAURANT", "PUB", "ESTATE AGENT", "HAIRDRESSER", "TRAVEL AGENT", "BANK",
    "DRY CLEANERS",
]


def rx(p, s):
    return re.search(p, s or "", re.I) is not None


def trade(cat, name):
    """The generic trade of a place (Overture's basic_category, with the name to tell the kind), or None: not a shopfront."""
    n = name or ""
    if rx(r"post office", n) and not rx(r"travel money", n):
        return "POST OFFICE"
    if rx(r"pharmacy|chemist", n):
        return "CHEMIST"
    if rx(r"jewel|goldsmith|silversmith", n):
        return "JEWELLER"
    if rx(r"chandl|marine store", n):
        return "CHANDLER"
    if cat == "restaurant":
        return "FISH AND CHIPS" if rx(r"fish (and|&|n) chip|chippy|frying", n) else "RESTAURANT"
    if cat in ("cafe", "coffee_shop"):
        return "CAFE"
    if cat == "casual_eatery":
        if rx(r"\bdeli", n):
            return "DELI"
        if rx(r"bak|cake|dough|pastr|patisser|pasty|bread", n):
            return "BAKER"
        if rx(r"ice cream|gelat|dairy", n):
            return "ICE CREAM"
        if rx(r"fish|chip", n):
            return "FISH AND CHIPS"
        if rx(r"fudge|sweet|chocolat", n):
            return "CONFECTIONER"
        return "CAFE"
    if cat in ("bar", "inn"):
        return "PUB"
    if cat == "fashion_and_apparel_store":
        return "CLOTHING"
    if cat in ("personal_or_beauty_service", "personal_care_and_beauty_store"):
        return "HAIRDRESSER"
    if cat == "real_estate_service":
        return "ESTATE AGENT"
    if cat == "flowers_and_gifts_store":
        return "GIFTS"
    if cat in ("art_gallery", "arts_crafts_and_hobby_store") or (cat == "arts_and_entertainment" and rx(r"galler|\bart", n)):
        return "GALLERY"
    if cat == "books_music_and_video_store":
        return "BOOKSELLER"
    if cat == "bank_or_credit_union":
        return "BANK"
    if cat == "convenience_store":
        return "GROCER"
    if cat == "travel_service":
        return "TRAVEL AGENT"
    if cat == "laundry_service":
        return "DRY CLEANERS"
    if cat == "second_hand_store":
        return "ANTIQUES" if rx(r"antique", n) else "CHARITY SHOP"
    if cat == "food_and_beverage_store":
        if rx(r"butcher", n):
            return "BUTCHER"
        if rx(r"dragon|\binn\b|arms\b|tavern", n):
            return "PUB"
        if rx(r"fish", n):
            return "FISHMONGER"
        if rx(r"bak", n):
            return "BAKER"
        if rx(r"fudge|sweet|chocolat", n):
            return "CONFECTIONER"
        if rx(r"farm|green|fruit|veg|health", n):
            return "GREENGROCER"
        if rx(r"lidl|co-?op|costcutter|spar\b|tesco|stores|somerfield|mart\b|budgens|londis|marks (and|&) spencer", n):
            return "GROCER"
        return "DELI"
    if cat == "hardware_home_and_garden_store":
        if rx(r"candle|interior|home|living|gift", n):
            return "GIFTS"
        if rx(r"hardware|ironmong|tool", n):
            return "IRONMONGER"
        return None
    if cat in ("shopping", "specialty_store"):
        if rx(r"fudge|sweet", n):
            return "CONFECTIONER"
        if rx(r"book", n):
            return "BOOKSELLER"
        if rx(r"gift|present|card|toy", n):
            return "GIFTS"
        return None
    return None


def fetch(out, release):
    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    import pyarrow.fs as pfs

    w, s, e, n = BBOX
    fs = pfs.S3FileSystem(anonymous=True, region="us-west-2")
    d = ds.dataset(f"overturemaps-us-west-2/release/{release}/theme=places/type=place/", filesystem=fs, format="parquet")
    f = (pc.field("bbox", "xmin") < e) & (pc.field("bbox", "xmax") > w) & (pc.field("bbox", "ymin") < n) & (pc.field("bbox", "ymax") > s)
    t = d.to_table(filter=f, columns=["id", "bbox", "names", "confidence", "basic_category", "operating_status", "sources"])
    rows = []
    for r in t.to_pylist():
        b = r["bbox"]
        rows.append(dict(
            id=r["id"], lon=(b["xmin"] + b["xmax"]) / 2, lat=(b["ymin"] + b["ymax"]) / 2,
            name=(r.get("names") or {}).get("primary"), conf=r.get("confidence"), basic=r.get("basic_category"),
            status=r.get("operating_status"), datasets=sorted({q.get("dataset") for q in (r.get("sources") or []) if q.get("dataset")}),
        ))
    json.dump(dict(release=release, places=rows), open(out, "w"))
    print(f"{len(rows)} places from release {release}", file=sys.stderr)


def build(src):
    import pyproj
    from shapely.geometry import Point, Polygon

    got = json.load(open(src))
    to_local = pyproj.Transformer.from_crs("EPSG:4326", PROJ, always_xy=True)
    feats = json.load(open(os.path.join(ROOT, "public/geo/features.json")))
    intown = lambda e, n: any(a <= e <= b and c <= n <= d for a, b, c, d in TOWNS)
    # Every building is a candidate, as at run time (src/render/fabric/today.ts todayShopsOf); a shop counts only if its
    # building stands in a town.
    rings, town = [], []
    for b in feats["buildings"]:
        r = b["r"]
        if len(r) < 3:
            continue
        ce, cn = sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r)
        rings.append(Polygon(r))
        town.append(intown(ce, cn))
    kept, datasets, per = [], collections.Counter(), collections.defaultdict(list)
    for p in got["places"]:
        if (p["conf"] or 0) < LEAST_CONFIDENCE or p["status"] == "permanently_closed":
            continue
        t = trade(p["basic"], p["name"])
        if not t:
            continue
        e, n = to_local.transform(p["lon"], p["lat"])
        if not intown(e, n):
            continue
        pt = Point(e, n)
        d, k = min((poly.distance(pt), k) for k, poly in enumerate(rings))
        if d > NEAR or not town[k]:
            continue
        per[k].append((t, e, n))
        datasets.update(p["datasets"])
    # One point a building: its trade by ORDER.
    for k, v in per.items():
        v.sort(key=lambda q: ORDER.index(q[0]))
        # The point kept is one well inside the building (not the place's own, which stands on a party wall or the
        # pavement as often as not), so that the game finds the same building without a doubt.
        t = v[0][0]
        q = rings[k].representative_point()
        kept.append([round(q.x, 1), round(q.y, 1), t])
    kept.sort(key=lambda q: (q[0], q[1]))
    out = dict(
        note=("SailSim: the trade of each town building with a shop, cafe, restaurant or pub today (tools/geodata/today_shops.py). "
              "A point inside its building's outline (the shop's place was inside or within 4 m of it), in local metres (e, n); the generic word of its trade, "
              "never the business's name. Source: Overture Maps Foundation, places theme, release " + got["release"] +
              f" (its datasets: {', '.join(sorted(datasets))}); CDLA Permissive 2.0. docs/SOURCES.md G11."),
        release=got["release"],
        shops=kept,
    )
    path = os.path.join(ROOT, "src/render/fabric/todayShops.json")
    with open(path, "w", encoding="utf8") as f:
        json.dump(out, f, ensure_ascii=False, indent=0)
        f.write("\n")
    print(f"{len(kept)} buildings with a shop today; trades {collections.Counter(q[2] for q in kept).most_common()}", file=sys.stderr)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("step", choices=["fetch", "build"])
    ap.add_argument("places")
    ap.add_argument("--release", default="2026-12-16.0")
    a = ap.parse_args()
    fetch(a.places, a.release) if a.step == "fetch" else build(a.places)
