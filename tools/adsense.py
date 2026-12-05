#!/usr/bin/env python3
"""Puts the AdSense code (pub-4700173493911987) in the <head> of every HTML page on gosgapps.com.

Idempotent: pages that already load adsbygoogle.js are left alone. Run it after any generator
(home.py, apppages.py, guides.py, bus/neighbour/wannianli builders...) and before pushing.
Ads are placed by AdSense Auto ads (turned on in the AdSense dashboard), plus one slot above the footer
from /ads.js (our own app card until AdSense approves the site; set ADSENSE_SLOT there after).
"""
import pathlib, re, sys

PUB = "ca-pub-4700173493911987"
TAG = (f'<meta name="google-adsense-account" content="{PUB}">\n'
       f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={PUB}" crossorigin="anonymous"></script>\n')
ROOT = pathlib.Path(__file__).resolve().parent.parent
HEAD = re.compile(r"<head\b[^>]*>", re.I)
SLOT = '<script src="/ads.js" defer></script>\n'
BODY_END = re.compile(r"</body>", re.I)

def main() -> int:
    added = skipped = nohead = slots = 0
    for p in ROOT.rglob("*.html"):
        if ".git" in p.parts or "tools" in p.relative_to(ROOT).parts[:1]:
            continue
        s = p.read_text(encoding="utf-8", errors="surrogateescape")
        if "/ads.js" not in s:
            ends = list(BODY_END.finditer(s))
            if ends:
                s = s[:ends[-1].start()] + SLOT + s[ends[-1].start():]
                p.write_text(s, encoding="utf-8", errors="surrogateescape"); slots += 1
        if "adsbygoogle.js" in s:
            skipped += 1; continue
        m = HEAD.search(s)
        if not m:
            nohead += 1; print("no <head>:", p.relative_to(ROOT), file=sys.stderr); continue
        tag = TAG if "google-adsense-account" not in s else TAG.split("\n", 1)[1]
        p.write_text(s[:m.end()] + "\n" + tag + s[m.end():].lstrip("\n"), encoding="utf-8", errors="surrogateescape")
        added += 1
    print(f"added {added}, already had it {skipped}, no <head> {nohead}, ad slot added {slots}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
