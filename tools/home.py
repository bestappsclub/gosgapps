#!/usr/bin/env python3
"""Rebuild the homepage app grid (Singapore apps / Other apps) and its JSON-LD graph.

Hand-written cards for the older pages stay in index.html; cards for the generated pages
(tools/apps_content.py) are rebuilt here. Run after tools/apppages.py.
"""
import json, os, re, sys
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apps_content import APPS  # noqa: E402

SITE = "https://gosgapps.com"
DEV_URL = "https://apps.apple.com/developer/id1632188995"
LEGAL = "https://bestappsclub.github.io/application/"
TODAY = date.today().isoformat()

# Not listed on gosgapps.com (user decision 2026-12-03); also dropped from the JSON-LD graph.
EXCLUDED = ["MovieBox", "Prank ScareBox", "Newsfold"]
RENAMED = ["Lorong"]  # old JSON-LD names of apps whose page moved (Lorong -> GoSG Map at /map/)

SG = ["bus", "map", "explore", "holiday", "neighbour", "psle", "lessonreel"]

# GoSG family (shared/gosg-brand in ExploreMeApp): same card for all five, family order Bus, Map, Explore,
# Holiday, Neighbour; h2 = home-screen name, kicker = the store name's keyword phrase; Support/Privacy on gosgapps.com.
GOSG = {
    "bus": dict(name="GoSG Bus", id="6758246086", kicker="SG Bus Timing &amp; Arrival",
                blurb="Live bus arrivals for every stop in Singapore from LTA data, the MRT map with station exits, leave-now alerts, widgets and Apple Watch.",
                extra=[("bus/bus-times.html", "Live bus times on the web")]),
    "map": dict(name="GoSG Map", id="6840488990", kicker="HDB Block Finder",
                blurb="Find any HDB block by Blk number or postal code: the car parks that serve it with live free lots, remaining lease, resale prices and schools within 1 km. Works offline.",
                extra=[("run/", "3D run replay video")]),
    "explore": dict(name="GoSG Explore", id="6837199347", kicker="SG Attractions",
                    blurb="Collect a stamp at 37 places around Singapore, from the Zoo and Gardens by the Bay to Pulau Ubin. Snap an animal or plant to find out what it is, then replay your day on a map.",
                    extra=[("explore/itineraries/", "Itineraries"), ("explore/whats-on/", "What's on this month"), ("explore/mrt/", "MRT lines"), ("explore/guides/", "Days-out guides")]),
    "holiday": dict(name="GoSG Holiday", id="6839470526", kicker="SG Public &amp; School Holidays",
                    blurb="Singapore public holidays and MOE school holidays for 2026 and 2027, with a countdown, long weekends, reminders and home-screen widgets.",
                    extra=[("holiday/2027/", "2027 holidays"), ("holiday/long-weekends-2027.html", "Long weekends 2027")]),
    "neighbour": dict(name="GoSG Neighbour", id="6836602787", kicker="HDB Town Today",
                      blurb="Today in your HDB town: weather, PSI, hawker centre closures, dengue clusters and MRT status near you, from official data. Then ask your neighbours, anonymously.",
                      extra=[("neighbour/#towns", "27 towns today")]),
}
OTHER = ["wannianli", "oldground", "videoflow", "mezo", "notebuddy", "tapewell", "spotlens",
         "passportphoto", "upword", "phonics", "24math", "lookoo", "pocketgb", "wayglobe"]

# Live on the App Store since 2026-12 (lookup returns it), no landing page yet.
LESSONREEL = """    <article class="app">
      <a href="https://apps.apple.com/sg/app/id6840586079?ct=gosg-home&amp;pt=127920570" aria-label="Lessonreel on the App Store"><img src="lessonreel/icon.jpg" alt="Lessonreel icon" width="72" height="72" loading="lazy"></a>
      <div>
        <h2><a href="https://apps.apple.com/sg/app/id6840586079?ct=gosg-home&amp;pt=127920570">Lessonreel</a></h2>
        <p>One-minute animated lessons across 8 subjects: maths, science, English, Chinese idioms (成语), Singapore history, geography, computing &amp; AI and money. In Chinese and English, each ending with a one-question quiz. For primary and secondary students. Free, no ads, no account.</p>
        <div class="links">
          <a class="get" href="https://apps.apple.com/sg/app/id6840586079?ct=gosg-home&amp;pt=127920570">Get on the App Store</a>
        </div>
      </div>
    </article>"""



def gosg_card(slug):
    a = GOSG[slug]
    if slug == "neighbour":
        cfg = json.load(open(os.path.join(ROOT, "tools", "neighbour", "config.json")))
        live = cfg.get("live")
    else:
        live = True
    store_url = f"https://apps.apple.com/sg/app/id{a['id']}?ct=gosg-home&amp;pt=127920570"
    get = (f'<a class="get" href="{store_url}">Get on the App Store</a>' if live
           else '<span class="get" aria-disabled="true">Coming soon to the App Store</span>')
    extra = "".join(f'\n          <a href="{h}">{t}</a>' for h, t in a["extra"])
    return f"""    <article class="app" data-gosg="{slug}">
      <a href="{slug}/" aria-label="{a['name']}"><img src="{slug}/img/icon.jpg" alt="{a['name']} icon" width="72" height="72" loading="lazy"></a>
      <div>
        <h2><a href="{slug}/">{a['name']}</a></h2>
        <p class="kicker">{a['kicker']}</p>
        <p>{a['blurb']}</p>
        <div class="links">
          {get}
          <a href="{slug}/">More</a>{extra}
          <a href="{slug}/support.html">Support</a>
          <a href="{slug}/privacy.html">Privacy</a>
        </div>
      </div>
    </article>"""


def neighbour_card():
    """GoSG Neighbour: page built by tools/neighbour/build.mjs; the store link appears once config.json says live."""
    cfg = json.load(open(os.path.join(ROOT, "tools", "neighbour", "config.json")))
    get = (f'<a class="get" href="https://apps.apple.com/sg/app/id{cfg["appId"]}?ct=gosg-home&amp;pt=127920570">Get on the App Store</a>'
           if cfg.get("live") else '<span class="get" aria-disabled="true">Coming soon to the App Store</span>')
    return f"""    <article class="app">
      <a href="neighbour/" aria-label="GoSG Neighbour"><img src="neighbour/img/icon.jpg" alt="GoSG Neighbour icon" width="72" height="72" loading="lazy"></a>
      <div>
        <h2><a href="neighbour/">GoSG Neighbour</a></h2>
        <p>Today in your HDB town: weather, PSI, hawker centre closures, dengue clusters and MRT status near you, from official data. Then ask your neighbours, anonymously. Free, iPhone.</p>
        <div class="links">
          {get}
          <a href="neighbour/">More</a>
          <a href="neighbour/#towns">27 towns today</a>
        </div>
      </div>
    </article>"""

def store(a):
    region = f"{a['store']}/" if a.get("store") else ""
    return f"https://apps.apple.com/{region}app/id{a['id']}?ct=gosg-home&amp;pt=127920570"


def card(a):
    s = a["slug"]
    name = a["name"] if a.get("lang") != "zh" else "万年历 Calendar &amp; Lunar"
    blurb = a["blurb"] if a.get("lang") != "zh" else "农历阳历对照、黄历宜忌、节气、家人农历生日提醒和天气。A free Chinese lunar calendar with family birthday reminders."
    legal = LEGAL + a["legal"] + "/"
    return f"""    <article class="app">
      <a href="{s}/" aria-label="{name}"><img src="{s}/img/icon.jpg" alt="{name} icon" width="72" height="72" loading="lazy"></a>
      <div>
        <h2><a href="{s}/">{name}</a></h2>
        <p>{blurb}</p>
        <div class="links">
          <a class="get" href="{store(a)}">Get on the App Store</a>
          <a href="{s}/">More</a>
          <a href="{legal}support.html">Support</a>
          <a href="{legal}privacy.html">Privacy</a>
        </div>
      </div>
    </article>"""


# Free web tools (Worldpeek also has an iPhone app).
WEB = """    <article class="app">
      <a href="https://gosgapps.com/worldpeek/" aria-label="Worldpeek random street views"><img src="worldpeek/icon.jpg" alt="Worldpeek icon" width="72" height="72" loading="lazy"></a>
      <div>
        <h2><a href="https://gosgapps.com/worldpeek/">Worldpeek</a></h2>
        <p>Press Go and land on a random street somewhere on Earth: 360° street views from 150+ cities, a country filter, a slideshow and a guess-where mode. Free in your browser, no sign-up.</p>
        <div class="links">
          <a class="get" href="https://gosgapps.com/worldpeek/">Open in browser</a>
          <a href="https://apps.apple.com/app/id6842810893?ct=gosgapps-home">iPhone app</a>
        </div>
      </div>
    </article>
    <article class="app">
      <a href="https://osiris-bestappsclub.vercel.app/" aria-label="Osiris live world dashboard"><img src="osiris/icon.jpg" alt="Osiris icon" width="72" height="72" loading="lazy"></a>
      <div>
        <h2><a href="https://osiris-bestappsclub.vercel.app/">Osiris</a></h2>
        <p>A live world dashboard on a 3D globe: flights, ships, earthquakes, wildfires, satellites, public traffic cameras and 24/7 news in one view. Open source (MIT) by simplifaisoul; our free copy, no sign-up.</p>
        <div class="links">
          <a class="get" href="https://osiris-bestappsclub.vercel.app/">Open in browser</a>
          <a href="https://github.com/simplifaisoul/osiris">Source</a>
        </div>
      </div>
    </article>"""


def main():
    p = os.path.join(ROOT, "index.html")
    html = open(p).read()
    m = re.search(r'  <main class="apps">\n(.*?)\n  </main>', html, re.S)
    body = m.group(1)
    old = {}
    for art in re.findall(r"    <article class=\"app\">.*?</article>", body, re.S):
        if "bus/img/icon" in art: old["bus"] = art
        elif "explore/img/icon" in art: old["explore"] = art
        elif "holiday/img/icon" in art: old["holiday"] = art
        elif "psle/icon" in art: old["psle"] = art
        elif "oldground/img/icon" in art: old["oldground"] = art
        elif "wayglobe/icon" in art: old["wayglobe"] = art
        elif "lookoo/img/icon" in art: old["lookoo"] = art
        elif "pocketgb/img/icon" in art: old["pocketgb"] = art
        elif "lessonreel/icon" in art: old["lessonreel"] = art
        elif 'data-gen' in art: pass
    old["lessonreel"] = LESSONREEL
    old["neighbour"] = neighbour_card()

    def get(s):
        if s in GOSG:
            return gosg_card(s)
        return card(APPS[s]).replace('<article class="app">', '<article class="app" data-gen>', 1) if s in APPS else old[s]

    new_body = ('    <h2 class="group" id="singapore">Singapore apps</h2>\n' + "\n".join(get(s) for s in SG) +
                '\n    <h2 class="group" id="more">Other apps</h2>\n' + "\n".join(get(s) for s in OTHER) +
                '\n    <h2 class="group" id="web">Free on the web</h2>\n' + WEB)
    html = html[:m.start(1)] + new_body + html[m.end(1):]

    # JSON-LD graph
    m = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    g = json.loads(m.group(1))
    graph = [x for x in g["@graph"] if x.get("@type") in ("Organization", "WebSite") or x.get("name") not in
             [APPS[s]["name"] for s in APPS] + ["Lessonreel"] + EXCLUDED + RENAMED]
    for x in graph:
        if x.get("@type") == "Organization":
            x["name"] = "Best Apps Club"
            x["alternateName"] = "GoSG"
            sa = x.setdefault("sameAs", [])
            if DEV_URL not in sa:
                sa.insert(0, DEV_URL)
        if x.get("@type") == "WebSite":
            x["name"] = "GoSG apps by Best Apps Club"
        if x.get("name") == "Wayglobe":
            x["url"] = "https://bestappsclub.github.io/wayglobe/"
    graph.append({"@type": "MobileApplication", "name": "Lessonreel", "operatingSystem": "iOS",
                  "applicationCategory": "EducationalApplication", "url": "https://apps.apple.com/sg/app/id6840586079",
                  "downloadUrl": "https://apps.apple.com/sg/app/id6840586079",
                  "description": "One-minute animated lessons for students in 8 subjects (maths, science, English, Chinese idioms, Singapore history, geography, computing and AI, money), in Chinese and English, each ending with a quick-check question.",
                  "image": f"{SITE}/lessonreel/icon.jpg", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "SGD"},
                  "publisher": {"@id": f"{SITE}/#org"}})
    facts = json.load(open(os.path.join(ROOT, "tools", "facts.json")))
    for s in SG + OTHER:
        if s in APPS:
            f = facts[s]
            a = APPS[s]
            region = f"{a['store']}/" if a.get("store") else ""
            graph.append({"@type": "MobileApplication", "@id": f"{SITE}/{s}/#app", "name": a["name"], "operatingSystem": "iOS",
                          "applicationCategory": a["category"], "url": f"{SITE}/{s}/",
                          "downloadUrl": f"https://apps.apple.com/{region}app/id{a['id']}",
                          "description": re.sub(r"<[^>]+>", "", a["blurb"]), "image": f"{SITE}/{s}/img/og-card.jpg",
                          "offers": {"@type": "Offer", "price": str(f["price"]) if f["price"] else "0", "priceCurrency": f["currency"]},
                          **({"aggregateRating": {"@type": "AggregateRating", "ratingValue": round(f["rating"], 1), "ratingCount": f["rcount"]}} if f["rcount"] else {}),
                          "publisher": {"@id": f"{SITE}/#org"}})
    g["@graph"] = graph
    html = html[:m.start(1)] + json.dumps(g, ensure_ascii=False) + html[m.end(1):]

    if ".kicker{" not in html:
        html = html.replace("</style>", ".app p.kicker{margin:-2px 0 6px;font-size:14px;font-weight:600;color:var(--deep)}\n</style>", 1)
    if ".group{" not in html:
        html = html.replace("</style>", ".group{font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:var(--sub);margin:18px 0 0}\n</style>", 1)
    open(p, "w").write(html)
    print("home: %d SG + %d other cards" % (len(SG), len(OTHER)))


if __name__ == "__main__":
    main()
