#!/usr/bin/env python3
"""Pinterest pins (1000x1500) for Oldground "then and now" places, from the cached Commons photos.

    python3 tools/oldground_pins.py OUTDIR "Eiffel Tower|ParisEiffel1890|Paris" "Colosseum|Colosseum and Meta Sudans|Rome" ...

Each argument: <place title in the cache>|<start of the photo's Commons title>|<city>. Only public-domain /
no-known-restrictions photos are used. Writes <slug>.jpg and meta.json (link, year, credit) to OUTDIR.
Pick real photographs, not engravings, and look at each pin before posting.
"""
import io, json, re, sys, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

CACHE = Path(__file__).with_name("oldground_places_cache.json")
UA = {"User-Agent": "Oldground/2.4 (https://gosgapps.com/oldground)"}
SERIF = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
SANS = "/System/Library/Fonts/Supplemental/Arial.ttf"
SANSB = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"


def pin(ph, place, city, out):
    try:
        data = urllib.request.urlopen(urllib.request.Request(re.sub(r"/\d+px-", "/1280px-", ph["thumb"]), headers=UA), timeout=60).read()
    except Exception:
        data = urllib.request.urlopen(urllib.request.Request(ph["thumb"], headers=UA), timeout=60).read()
    im = Image.open(io.BytesIO(data)).convert("RGB")
    W, H, PH = 1000, 1500, 1040
    can = Image.new("RGB", (W, H))
    r = max(W / im.width, PH / im.height)
    im2 = im.resize((int(im.width * r) + 1, int(im.height * r) + 1), Image.LANCZOS)
    x, y = (im2.width - W) // 2, (im2.height - PH) // 2
    can.paste(im2.crop((x, y, x + W, y + PH)), (0, 0))
    d = ImageDraw.Draw(can)
    d.rectangle((0, PH, W, H), fill=(42, 33, 25))
    d.rounded_rectangle((40, 40, 230, 118), 18, fill=(180, 83, 42))
    d.text((135, 79), str(ph["year"]), font=ImageFont.truetype(SANSB, 46), fill="white", anchor="mm")
    d.text((60, PH + 60), place, font=ImageFont.truetype(SERIF, 64), fill=(243, 236, 223))
    d.text((60, PH + 150), f"{city}, then and now", font=ImageFont.truetype(SANS, 38), fill=(217, 204, 182))
    d.text((60, PH + 215), "Stand where it was taken. Line it up.", font=ImageFont.truetype(SANS, 34), fill=(217, 204, 182))
    d.text((60, H - 75), "gosgapps.com/oldground", font=ImageFont.truetype(SANSB, 36), fill=(229, 140, 100))
    d.text((W - 60, H - 75), "Oldground", font=ImageFont.truetype(SERIF, 36), fill=(243, 236, 223), anchor="ra")
    can.save(out, quality=90)


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower().replace("'", "")).strip("-")


def main():
    outdir = Path(sys.argv[1]); outdir.mkdir(parents=True, exist_ok=True)
    cache = json.loads(CACHE.read_text())
    meta = []
    for arg in sys.argv[2:]:
        place, key, city = arg.split("|")
        ph = next(x for x in cache[place]["photos"] if x["title"].startswith(key)
                  and ("public domain" in x["licence"].lower() or "restriction" in x["licence"].lower() or x["licence"].upper() == "CC0"))
        f = outdir / f"{slug(place)}.jpg"
        pin(ph, place, city, f)
        meta.append({"place": place, "city": city, "year": ph["year"], "file": str(f), "source": ph["page"],
                     "link": f"https://gosgapps.com/oldground/places/{slug(cache[place]['title'])}.html",
                     "credit": f"{ph['artist'] or 'Unknown'} · {ph['licence']}"})
        print(f"{place}: {ph['year']} {f}")
    (outdir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
