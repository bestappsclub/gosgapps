#!/usr/bin/env python3
"""SEO + GEO pass for the hand-made app pages (bus, explore, holiday, oldground, lookoo, pocketgb, chatgpt).

Idempotent: everything it adds sits between <!-- geo:...:start --> / <!-- geo:...:end --> markers or in
<script id="geo-ld">, and is replaced on each run. Adds:
  * an answer-first "In short" summary + facts list + visible "Last updated" under the hero
  * assistant-style questions in the visible FAQ and in FAQPage JSON-LD
  * dateModified / softwareVersion / aggregateRating (only when the App Store shows ratings) on the app JSON-LD
  * BreadcrumbList + WebPage JSON-LD, related-apps links before the footer
  * meta title/description trimmed to <=60 / <=155 characters
Rating numbers come from tools/facts-existing.json (refresh with --lookup).

Usage: python3 tools/geo.py [--lookup] [page ...]
"""
import html as H, json, os, re, sys, urllib.request
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://gosgapps.com"
TODAY = date.today().isoformat()
DEV_URL = "https://apps.apple.com/developer/id1632188995"
ORG = {"@id": f"{SITE}/#org"}

LTA = '<a href="https://datamall.lta.gov.sg/content/datamall/en.html">LTA DataMall</a>'
MOM = '<a href="https://www.mom.gov.sg/employment-practices/public-holidays">Ministry of Manpower</a>'
MOE = '<a href="https://www.moe.gov.sg/calendar">Ministry of Education</a>'

PAGES = {
    "bus": dict(
        file="bus/index.html", id=6758246086, store="sg", name="GoSG Bus",
        no_summary=True,  # Dec 9 2026: owner asked to drop the visible "In short" box on /bus/
        desc="Live arrival times for every bus stop in Singapore from official LTA data, with leave-now alerts, widgets and Apple Watch. Free, no ads.",
        summary="<b>GoSG Bus</b> is a free iPhone, iPad and Apple Watch app by Best Apps Club that shows live arrival times for every bus stop in Singapore, from the Land Transport Authority's official LTA DataMall data. It has no ads and needs no account, works in 6 languages, and an Android version is in testing.",
        facts=[("Price", "Free. No ads, no in-app purchases"), ("Platforms", "iPhone and iPad (iOS 17+), Apple Watch, Macs with Apple silicon; Android in beta"),
               ("Languages", "English, 简体中文, 繁體中文, Bahasa Melayu, தமிழ், हिन्दी"), ("Data source", f"Live arrivals from {LTA} (SBS Transit, SMRT, Tower Transit, Go-Ahead)"),
               ("Privacy", "No account for bus times; favourites stay on the phone and location is used on the device")],
        faq=[("What is the best bus arrival app in Singapore?", "Most Singapore bus apps, including LTA's own MyTransport.SG and GoSG Bus, show the same official LTA DataMall arrival estimates, so the difference is in design, ads and extras. GoSG Bus is free with no ads and adds Home Screen widgets, live Lock Screen countdowns, leave-now alerts, an MRT planner and an Apple Watch app. Try two on your own commute and keep the one you open fastest."),
             ("How do I check when my bus is coming in Singapore?", "Open GoSG Bus near the stop: nearby stops are on the first screen. Or search the 5-digit bus stop code, or use the <a href=\"bus-times.html\">live bus times page</a> in any browser."),
             ("Is there a Singapore bus app without ads?", "Yes. GoSG Bus has no ads and no paid tier.")],
        related=["explore", "holiday", "map", "chatgpt"]),
    "explore": dict(
        file="explore/index.html", id=6837199347, store="sg", name="GoSG Explore",
        title="GoSG Explore: SG Attractions – kids stamp hunt",
        desc="Singapore attractions, parks and nature trails for families: collect a stamp at 37 places and snap animals and plants to identify them. Free iPhone app.",
        summary="<b>GoSG Explore</b> is a free-to-start iPhone app by Best Apps Club for family days out in Singapore: collect a stamp at 37 places from Singapore Zoo, Bird Paradise and the Botanic Gardens to Pulau Ubin, snap an animal or plant to find out what it is, and replay the day on a map. Optional Pro adds more identifications. On the Singapore App Store.",
        facts=[("Price", "Free to start; optional Pro subscription for more identifications"), ("Platforms", "iPhone and iPad; Android in beta"),
               ("Places", "37 stamp places across Singapore"), ("Privacy", "Photos stay on the phone; only a photo you choose to identify is sent, and it isn't kept")],
        faq=[("What are fun places to visit in Singapore with kids?", "GoSG Explore lists 37 family places with a stamp at each, including Singapore Zoo, Night Safari, Bird Paradise, the Botanic Gardens, Gardens by the Bay, nature reserves and Pulau Ubin. See our <a href=\"guides/\">days-out guides</a> for free and rainy-day ideas."),
             ("Is there an app to identify animals and plants in Singapore?", "Yes. In GoSG Explore, snap an animal, plant or insect and it tells you what it is. AI can be wrong, so never eat a wild plant or mushroom based on an app.")],
        related=["bus", "holiday", "spotlens", "map"]),
    "holiday": dict(
        file="holiday/index.html", id=6839470526, store="sg", name="GoSG Holiday", category="LifestyleApplication",
        summary="<b>GoSG Holiday</b> is a free web page and iPhone app by Best Apps Club listing Singapore's public holidays (from the Ministry of Manpower) and MOE primary and secondary school holidays for 2026 and 2027, with a countdown, long weekends, leave tips and add-to-calendar. No ads, no sign-up.",
        facts=[("Price", "Free, no ads"), ("Platforms", "This web page, and the iPhone app with reminders and widgets"),
               ("Sources", f"Public holidays: {MOM}. School holidays: {MOE}"), ("Rule", "When a public holiday falls on a Sunday, the Monday after is a holiday")],
        faq=[("When is the next public holiday in Singapore?", "The countdown at the top of this page always shows the next one. The last public holiday of 2026 is Christmas Day, Friday 25 December 2026."),
             ("How many public holidays does Singapore have?", "11 gazetted public holidays a year, published by the Ministry of Manpower. If one falls on a Sunday, the next Monday is a public holiday."),
             ("When are the school holidays in Singapore in 2027?", "See <a href=\"school-holidays-2027.html\">MOE school holidays 2027</a> for primary and secondary schools, taken from the Ministry of Education calendar."),
             ("How many long weekends are there in 2027?", "See <a href=\"long-weekends-2027.html\">Singapore long weekends in 2027</a>, with the days of leave that turn them into 4-day breaks."),
             ("Is there an app for Singapore public holidays?", "Yes. GoSG Holiday for iPhone is free, with reminders before each holiday and a countdown widget.")],
        new_faq=True, related=["bus", "explore", "psle", "wannianli"]),
    "oldground": dict(
        file="oldground/index.html", id=6760963039, store=None, name="Oldground",
        desc="Drop a pin anywhere and Oldground reads you the history that happened right there, in a natural voice, in 17 languages. Free for iPhone.",
        summary="<b>Oldground</b> is a free-to-start iPhone app by Best Apps Club (Android in beta) that finds the battles, fires, churches and lost buildings around any pin on the map, using Wikipedia and Wikidata, and reads them aloud in a natural voice in 17 languages. No ads, no account; an optional subscription adds more.",
        facts=[("Price", "Free to start; optional subscription"), ("Platforms", "iPhone; Android in beta"), ("Languages", "17, including English, Chinese, Japanese, Korean, Spanish and Malay"),
               ("Data source", "<a href=\"https://www.wikipedia.org/\">Wikipedia</a> and Wikidata (CC BY-SA)"), ("Privacy", "Location is used on the phone and never sent to us")],
        faq=[("Is there an app that tells you the history of where you are?", "Yes. Oldground shows what happened around you or any pin you drop, from Wikipedia and Wikidata, and reads it aloud in a natural voice."),
             ("What is a good free audio tour app for walking around a city?", "Oldground's Walk turns the best stories nearby into stops in walking order, with distance and direction, and keeps playing with the screen locked. It's free to start.")],
        related=["map", "explore", "spotlens", "bus"]),
    "lookoo": dict(
        file="lookoo/index.html", id=6758523840, store=None, name="Lookoo",
        desc="Kids point the camera at a cup, a cat or a banana and Lookoo says its name in English, Spanish, French, German, Japanese, Chinese or Korean.",
        summary="<b>Lookoo</b> is an iPhone app by Best Apps Club for young children learning their first words in a new language: point the camera at an everyday object and Snappy says its name in English, Spanish, French, German, Japanese, Chinese or Korean, with pronunciation and a fun fact. 3 snaps free, no ads; Lookoo Pro is a subscription.",
        facts=[("Price", "3 snaps free; Lookoo Pro subscription for up to 30 snaps a day"), ("Languages taught", "English, Spanish, French, German, Japanese, Chinese, Korean"),
               ("Platforms", "iPhone and iPad"), ("Privacy", "No ads, no account; a photo is only used to name the object in it")],
        faq=[("What is a good app for kids to learn vocabulary in another language?", "Lookoo turns the camera into a word game: your child snaps a real object and hears its name in one of 7 languages, with a short sentence and a fun fact to talk about together.")],
        related=["phonics", "24math", "spotlens", "psle"]),
    "pocketgb": dict(
        file="pocketgb/index.html", id=6759354771, store=None, name="PocketGB",
        desc="Free iPhone storage cleaner: see how many GB you can free, then clear similar photos, blurry shots, old screenshots and big videos. No subscription.",
        summary="<b>PocketGB</b> is a free iPhone storage cleaner by Best Apps Club: it shows how many gigabytes you can get back and helps you clear similar photos, blurry shots, old screenshots and big videos safely. Every feature is free, with no subscription, no ads and no account, and everything runs on the phone.",
        facts=[("Price", "Free. No subscription, no ads, nothing to unlock"), ("Platforms", "iPhone; Android in beta"),
               ("Safety", "Nothing is deleted without your tap; deleted items stay in Recently Deleted for 30 days"), ("Privacy", "Scanning runs on the iPhone; no uploads, no account")],
        faq=[("How do I free up storage on my iPhone for free?", "Start with photos and videos, which usually take the most space. PocketGB groups similar photos and keeps the best shot, finds blurry shots and old screenshots, and compresses big videos, all free with no subscription."),
             ("Is there an iPhone cleaner app without a subscription?", "Yes. PocketGB is completely free: no subscription, no ads and no account.")],
        related=["tapewell", "passportphoto", "mezo", "videoflow"]),
    "chatgpt": dict(
        file="chatgpt/index.html", id=None, name="GoSG for ChatGPT",
        summary="<b>GoSG for ChatGPT</b> is a free ChatGPT app by Best Apps Club that answers questions about Singapore buses and holidays: live bus arrival times and nearby stops from LTA DataMall, first and last bus times, and public and school holidays from MOM and MOE. No account and nothing stored about you.",
        facts=[("Price", "Free"), ("Works in", "ChatGPT"), ("Data sources", f"{LTA}; {MOM}; {MOE}")],
        faq=[], related=["bus", "holiday", "explore"]),
}

CARDS = {
    "bus": ("GoSG Bus", "Live Singapore bus arrival times, free and ad-free."),
    "explore": ("GoSG Explore", "Stamps at 37 places and snap-to-identify nature."),
    "holiday": ("GoSG Holiday", "Singapore public and MOE school holidays."),
    "psle": ("PSLE Guide", "Secondary school cut-off points next to your child's score."),
    "map": ("GoSG Map", "Find any HDB block by Blk number or postal code."),
    "chatgpt": ("GoSG for ChatGPT", "Ask ChatGPT about buses and holidays."),
    "spotlens": ("Spotlens", "Identify plants, insects and more from a photo."),
    "wannianli": ("万年历", "农历、黄历、节气和家人农历生日提醒。"),
    "phonics": ("Phonics Explorer", "Learn to read in 5 minutes a day, K1 to P1."),
    "24math": ("24 Math Master", "The classic make-24 maths game."),
    "tapewell": ("Tapewell", "A voice recorder that never loses a recording."),
    "passportphoto": ("PassportPic", "Passport and IC photos on your iPhone."),
    "mezo": ("Mezo", "Tape measure, level and paint calculator."),
    "videoflow": ("Video Flow", "A calm, private browser for video sites."),
}

STYLE = ("<style>.geo{padding:28px 0}.geo a{color:var(--brand,var(--blue,#2563eb))}.geo h2{font-size:22px;margin:0 0 8px}.geo .ans{font-size:17px;line-height:1.6}"
         ".geo dl{display:grid;grid-template-columns:minmax(110px,190px) 1fr;border-top:1px solid var(--line,#e5e7eb);margin:14px 0 0}"
         ".geo dt,.geo dd{padding:9px 0;border-bottom:1px solid var(--line,#e5e7eb);margin:0}.geo dt{font-weight:700}"
         ".geo dd{color:var(--muted,var(--sub,#5b6170))}.geo .upd{font-size:13px;color:var(--muted,var(--sub,#5b6170));margin-top:10px}"
         ".geo details{margin:8px 0}.geo-rel{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px;margin-top:10px}"
         ".geo-rel a{display:block;border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px;color:inherit;text-decoration:none}"
         ".geo-rel a b{display:block}.geo-rel a span{font-size:14px;color:var(--muted,var(--sub,#5b6170))}"
         "@media(max-width:560px){.geo dl{grid-template-columns:1fr}.geo dt{border-bottom:0;padding-bottom:0}}</style>")


def lookup(app_id, country):
    with urllib.request.urlopen(f"https://itunes.apple.com/lookup?id={app_id}&country={country}", timeout=30) as r:
        d = json.load(r)
    return d["results"][0] if d.get("resultCount") else None


def facts_for(refresh):
    fp = os.path.join(ROOT, "tools", "facts-existing.json")
    facts = json.load(open(fp)) if os.path.exists(fp) else {}
    if refresh:
        for k, p in PAGES.items():
            if not p.get("id"):
                continue
            st = [s for s in (lookup(p["id"], "us"), lookup(p["id"], "sg")) if s]
            main = lookup(p["id"], p.get("store") or "us") or st[0]
            best = max(st, key=lambda s: s.get("userRatingCount", 0))
            facts[k] = dict(version=main["version"], price=main.get("price", 0), currency=main.get("currency", "USD"),
                            rating=best.get("averageUserRating", 0), rcount=best.get("userRatingCount", 0),
                            minos=main.get("minimumOsVersion"), store_name=main["trackName"])
        json.dump(facts, open(fp, "w"), indent=1, sort_keys=True, ensure_ascii=False)
    return facts


def strip(s):
    return H.unescape(re.sub(r"<[^>]+>", "", s))


def block(name, inner):
    return f"<!-- geo:{name}:start -->{inner}<!-- geo:{name}:end -->"


def put_block(s, name, inner, anchor_re, after=True):
    s = re.sub(rf"\n?<!-- geo:{name}:start -->.*?<!-- geo:{name}:end -->\n?", "", s, flags=re.S)
    m = re.search(anchor_re, s, re.S)
    if not m:
        raise SystemExit(f"anchor for {name} not found: {anchor_re}")
    pos = m.end() if after else m.start()
    return s[:pos] + "\n" + block(name, inner) + "\n" + s[pos:]


def set_meta(s, title=None, desc=None):
    if title:
        old = re.search(r"<title>(.*?)</title>", s, re.S).group(1)
        s = s.replace(f"<title>{old}</title>", f"<title>{H.escape(title, quote=False)}</title>")
        for prop in ('property="og:title"', 'name="twitter:title"'):
            s = re.sub(rf'(<meta {prop} content=")[^"]*(")', lambda m: m.group(1) + H.escape(title) + m.group(2), s)
    if desc:
        for prop in ('name="description"', 'property="og:description"', 'name="twitter:description"'):
            s = re.sub(rf'(<meta {prop} content=")[^"]*(")', lambda m: m.group(1) + H.escape(desc) + m.group(2), s)
    return s


def patch(key, s, facts):
    p = PAGES[key]
    url = f"{SITE}/{key}/"
    f = facts.get(key, {})
    s = set_meta(s, p.get("title"), p.get("desc"))

    # 1. answer-first summary + facts, under the hero
    rows = [("Developer", f'Best Apps Club (<a href="{DEV_URL}">App Store developer page</a>)')] + p["facts"]
    if f.get("version"):
        rows.append(("Current version", f["version"]))
    if f.get("rcount"):
        rows.append(("App Store rating", f"{f['rating']:.1f} / 5 ({f['rcount']} rating{'s' if f['rcount'] > 1 else ''})"))
    dl = "".join(f"<dt>{a}</dt><dd>{b}</dd>" for a, b in rows)
    faq_html = ""
    if p.get("new_faq"):
        faq_html = '<h2 id="faq">Common questions</h2>' + "".join(f"<details><summary>{q}</summary><p>{a}</p></details>" for q, a in p["faq"])
    inner = (f'<section class="geo" id="in-short"><div class="wrap narrow">{STYLE}<h2>In short</h2><p class="ans">{p["summary"]}</p>'
             f'<dl>{dl}</dl><p class="upd">Last updated: <time datetime="{TODAY}">{TODAY}</time></p>{faq_html}</div></section>')
    if p.get("no_summary"):
        s = re.sub(r"\n?<!-- geo:summary:start -->.*?<!-- geo:summary:end -->\n?", "\n", s, flags=re.S)
    elif key == "holiday":
        s = put_block(s, "summary", inner, r'<ul id="list"></ul>')
    elif key == "chatgpt":
        s = put_block(s, "summary", inner, r'<p class="lead dark">.*?</p>')
    else:
        s = put_block(s, "summary", inner, r'<section class="hero".*?</div></section>')

    # 2. extra assistant-style questions in the visible FAQ
    if p["faq"] and not p.get("new_faq"):
        extra = "".join(f"<details><summary>{q}</summary><p>{a}</p></details>" for q, a in p["faq"])
        s = re.sub(r"<!-- geo:faq:start -->.*?<!-- geo:faq:end -->", "", s, flags=re.S)
        m = re.search(r'<section id="faq">.*?<h2>[^<]*</h2>', s, re.S)
        s = s[:m.end()] + block("faq", extra) + s[m.end():]

    # 3. related apps before the footer
    rel = "".join(f'<a href="../{r}/"><b>{CARDS[r][0]}</b><span>{CARDS[r][1]}</span></a>' for r in p["related"])
    rel_html = f'<section class="geo"><div class="wrap"><h2>More from Best Apps Club</h2><div class="geo-rel">{rel}</div></div></section>'
    s = put_block(s, "related", rel_html, r"<footer", after=False)

    # 4. JSON-LD
    faq_q = [(strip(q), strip(a)) for q, a in p["faq"]]

    def fix_ld(m):
        try:
            j = json.loads(m.group(2))
        except ValueError:
            return m.group(0)
        t = j.get("@type")
        if t in ("SoftwareApplication", "MobileApplication"):
            j["@id"] = url + "#app"
            j["dateModified"] = TODAY
            if f.get("version"):
                j["softwareVersion"] = f["version"]
            j["author"] = ORG
            j["publisher"] = ORG
            if f.get("rcount"):
                j["aggregateRating"] = {"@type": "AggregateRating", "ratingValue": round(f["rating"], 1), "ratingCount": f["rcount"], "bestRating": 5, "worstRating": 1}
        elif t == "FAQPage":
            names = {q["name"] for q in j["mainEntity"]}
            j["mainEntity"] = [q for q in j["mainEntity"] if q["name"] not in {x for x, _ in faq_q}]
            j["mainEntity"] = [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq_q] + j["mainEntity"]
            del names
        elif t == "WebPage":
            j["dateModified"] = TODAY
        return m.group(1) + json.dumps(j, ensure_ascii=False).replace("</", "<\\/") + "</script>"

    s = re.sub(r'(<script type="application/ld\+json">)(.*?)</script>', fix_ld, s, flags=re.S)
    extra_ld = [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Best Apps Club", "item": f"{SITE}/"},
        {"@type": "ListItem", "position": 2, "name": p["name"], "item": url}]},
        {"@context": "https://schema.org", "@type": "Organization", "@id": f"{SITE}/#org", "name": "Best Apps Club", "url": f"{SITE}/", "sameAs": [DEV_URL]}]
    base = re.sub(r'<script type="application/ld\+json" id="geo-ld">.*?</script>', "", s, flags=re.S)
    if not re.search(r'"@type": ?"WebPage"', base):
        extra_ld.append({"@context": "https://schema.org", "@type": "WebPage", "url": url, "dateModified": TODAY, "inLanguage": "en", "isPartOf": {"@id": f"{SITE}/#site"}})
    has_app = re.search(r'"@type": ?"(SoftwareApplication|MobileApplication)"', re.sub(r'<script type="application/ld\+json" id="geo-ld">.*?</script>', "", s, flags=re.S))
    if not has_app:
        app = {"@context": "https://schema.org", "@type": "SoftwareApplication", "@id": url + "#app", "name": p["name"],
               "applicationCategory": p.get("category", "TravelApplication"), "description": strip(p["summary"]), "url": url,
               "offers": {"@type": "Offer", "price": "0", "priceCurrency": "SGD"}, "author": ORG, "publisher": ORG, "dateModified": TODAY}
        if p.get("id"):
            app.update(operatingSystem="iOS", downloadUrl=f"https://apps.apple.com/{p['store'] + '/' if p.get('store') else ''}app/id{p['id']}",
                       softwareVersion=f.get("version"))
            if f.get("rcount"):
                app["aggregateRating"] = {"@type": "AggregateRating", "ratingValue": round(f["rating"], 1), "ratingCount": f["rcount"], "bestRating": 5, "worstRating": 1}
        else:
            app["operatingSystem"] = "ChatGPT"
        extra_ld.append(app)
    if not re.search(r'"@type": ?"FAQPage"', re.sub(r'<script type="application/ld\+json" id="geo-ld">.*?</script>', "", s, flags=re.S)) and faq_q:
        extra_ld.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq_q]})
    ld = '<script type="application/ld+json" id="geo-ld">' + json.dumps(extra_ld, ensure_ascii=False).replace("</", "<\\/") + "</script>"
    s = re.sub(r'<script type="application/ld\+json" id="geo-ld">.*?</script>\n?', "", s, flags=re.S)
    s = s.replace("</head>", ld + "\n</head>", 1)
    if key == "chatgpt" and 'property="og:image"' not in s:
        s = s.replace('<link rel="icon"', f'<meta property="og:type" content="website">\n<meta property="og:title" content="GoSG for ChatGPT – Singapore bus times and holidays">\n'
                      f'<meta property="og:description" content="Ask ChatGPT when your bus is coming and when the next Singapore holiday is, with live LTA data and official MOM and MOE dates.">\n'
                      f'<meta property="og:url" content="{url}">\n<meta property="og:image" content="{SITE}/bus/img/og-card.jpg">\n<meta name="twitter:card" content="summary_large_image">\n<link rel="icon"', 1)
    return s


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    facts = facts_for("--lookup" in sys.argv)
    for k in args or PAGES:
        fp = os.path.join(ROOT, PAGES[k]["file"])
        s = open(fp).read()
        out = patch(k, s, facts)
        assert "G-153BDPCC9N" in out, k
        open(fp, "w").write(out)
        print("geo:", k)


if __name__ == "__main__":
    main()
    import subprocess, sys as _s; subprocess.run([_s.executable, __file__.rsplit("/", 1)[0] + "/adsense.py"], check=False)  # AdSense in every page
