#!/usr/bin/env python3
"""Make run/sample-marina-bay.gpx: a synthetic 5.7 km run around Marina Bay for the /run/ demo.

Not anyone's real activity. Geometry: OSRM foot routing over OpenStreetMap (routing.openstreetmap.de)
between hand-picked waypoints, out-and-back spurs at waypoints removed. Times: a made-up 5:40/km
pace with gentle variation, one fix every 2 s, ±1.5 m jitter like a phone GPS. Elevation: flat
with a bump over the Helix Bridge.

Usage: python3 tools/run_sample.py [clean.json]   (a cached coordinate list skips the network)
"""
import json, math, os, random, sys, urllib.request
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WAYPOINTS = "103.8545,1.2868;103.8556,1.2898;103.8590,1.2892;103.8601,1.2876;103.8598,1.2840;103.8636,1.2816;103.8655,1.2800;103.8607,1.2810;103.8545,1.2795;103.8530,1.2838;103.8545,1.2868"
COS = math.cos(math.radians(1.28))


def m(a, b):
    return math.hypot((b[0] - a[0]) * 111320 * COS, (b[1] - a[1]) * 110574)


def br(a, b):
    return math.degrees(math.atan2((b[0] - a[0]) * COS, b[1] - a[1]))


def route():
    if len(sys.argv) > 1:
        return json.load(open(sys.argv[1]))
    url = f"https://routing.openstreetmap.de/routed-foot/route/v1/foot/{WAYPOINTS}?overview=full&geometries=geojson"
    c = json.load(urllib.request.urlopen(url))["routes"][0]["geometry"]["coordinates"]
    changed = True
    while changed:  # drop out-and-back spurs where a waypoint sat off the path
        changed = False
        for i in range(1, len(c) - 1):
            if abs((br(c[i], c[i + 1]) - br(c[i - 1], c[i]) + 180) % 360 - 180) > 150:
                k = 1
                while i - k - 1 >= 0 and i + k + 1 < len(c) and m(c[i - k - 1], c[i + k + 1]) < 20:
                    k += 1
                c = c[: i - k + 1] + c[i + k:]
                changed = True
                break
    return c


def main():
    random.seed(7)
    c = route()
    cum = [0.0]
    for i in range(1, len(c)):
        cum.append(cum[-1] + m(c[i - 1], c[i]))
    total = cum[-1]
    start = datetime(2026, 11, 29, 6, 40, 0, tzinfo=timezone(timedelta(hours=8)))
    t, s, j, pts = 0.0, 0.0, 0, []
    while s < total:
        while j < len(c) - 2 and cum[j + 1] < s:
            j += 1
        u = (s - cum[j]) / max(cum[j + 1] - cum[j], 1e-9)
        lng = c[j][0] + (c[j + 1][0] - c[j][0]) * u
        lat = c[j][1] + (c[j + 1][1] - c[j][1]) * u
        lng += random.gauss(0, 1.0) / (111320 * COS)
        lat += random.gauss(0, 1.0) / 110574
        helix = math.exp(-((lng - 103.8597) ** 2 / 0.0004 ** 2 + (lat - 1.2885) ** 2 / 0.0008 ** 2))
        ele = 4 + 5 * helix + math.sin(s / 700) * 0.8
        pts.append((lat, lng, ele, start + timedelta(seconds=round(t))))
        pace = 340 * (1 + 0.06 * math.sin(s / 900) + 0.03 * math.sin(s / 170)) + (12 if s < 400 else 0)
        t += 2
        s += 2 * 1000 / pace
    pts.append((c[-1][1], c[-1][0], 4.0, start + timedelta(seconds=round(t))))
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<gpx version="1.1" creator="GoSG Map sample (gosgapps.com/run)" xmlns="http://www.topografix.com/GPX/1/1">',
           '<metadata><name>Marina Bay loop (sample)</name><desc>Synthetic sample run made by Best Apps Club for the gosgapps.com/run demo: '
           'street geometry from OpenStreetMap (ODbL) via OSRM routing; times and elevation are made up. Not a real person\'s activity.</desc>'
           f'<time>{start.isoformat()}</time></metadata>',
           '<trk><name>Marina Bay loop (sample)</name><type>running</type><trkseg>']
    for lat, lng, ele, ts in pts:
        out.append(f'<trkpt lat="{lat:.6f}" lon="{lng:.6f}"><ele>{ele:.1f}</ele><time>{ts.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}</time></trkpt>')
    out.append('</trkseg></trk></gpx>')
    path = os.path.join(ROOT, "run", "sample-marina-bay.gpx")
    open(path, "w").write("\n".join(out) + "\n")
    print(path, len(pts), "points", round(total), "m", round(t / 60, 1), "min")


main()
