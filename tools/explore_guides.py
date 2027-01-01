#!/usr/bin/env python3
"""GoSG Explore content pages: itineraries, what's on this month, MRT lines.

    python3 tools/explore_guides.py sync    # copy the JSON from ExploreMeApp and compress the posters
    python3 tools/explore_guides.py         # build the pages from explore/data/*.json

Data lives in explore/data/ (also the URLs the apps fetch): itineraries.json, events.json (current month),
events-YYYY-MM.json (archive), mrt-lines.json. Posters are published as WebP (page hero) and JPEG (og:image)
under explore/img/posters/, each kept under 300 KB. PNG originals stay in ExploreMeApp.

Pages (every one bilingual; the first language is the audience's):
  /explore/itineraries/               zh-first index          /explore/itineraries/<id>/       zh-first, 4 pages
  /explore/whats-on/                  zh-first, current month /explore/whats-on/<YYYY-MM>/     archive per month
  /explore/mrt/                       en-first index          /explore/mrt/<line>/             en-first, 6 pages

The month page rolls over by itself: `/explore/whats-on/` always shows the newest events-YYYY-MM.json and the
month folders keep the archive (the current month's folder canonicalises to /explore/whats-on/).
"""
import datetime as dt
import glob
import html
import json
import os
import pathlib
import re
import shutil
import sys
from urllib.parse import quote

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from guides import APPLE, GA  # noqa: E402  (shared badge SVG and analytics snippet)

SITE = "https://gosgapps.com/"
DATA = ROOT / "explore" / "data"
POSTERS = ROOT / "explore" / "img" / "posters"
SRC = pathlib.Path(os.environ.get("EXPLORE_CONTENT", os.path.expanduser("~/dev/ExploreMeApp/sgNatureSpotter/content")))
TODAY = dt.date.today().isoformat()
EXPLORE_ID, BUS_ID = "6837199347", "6758246086"
CT = "seo-guides"
EXPLORE_URL = f"https://apps.apple.com/sg/app/id{EXPLORE_ID}?ct={CT}&amp;pt=127920570"
BUS_URL = f"https://apps.apple.com/sg/app/id{BUS_ID}?ct={CT}&amp;pt=127920570"
ORG = {"@id": SITE + "#org"}
H = html.escape

LINE_SLUG = {"EW": "ew", "NS": "ns", "NE": "ne", "CC": "cc", "DT": "dt", "TE": "te"}
LINE_NUM = {"EW": 1, "NS": 2, "NE": 3, "CC": 4, "DT": 5, "TE": 6}
MODE_ICON = {"mrt": "🚇", "walk": "🚶", "bus": "🚌", "shuttle": "🚝"}
TAG_EN = {"shop": "Shopping", "food": "Food", "photo": "Photos", "kids": "Kids"}
CAT_ZH = {"lights": "灯饰", "show": "演出", "family": "亲子", "exhibition": "展览", "countdown": "跨年", "market": "市集", "nature": "自然"}
CAT_EN = {"lights": "Lights", "show": "Shows", "family": "Family", "exhibition": "Exhibitions", "countdown": "Countdown", "market": "Markets", "nature": "Nature"}
PRICE_ZH = {"free": "免费", "paid": "收费", "free+paid": "部分免费"}
PRICE_EN = {"free": "Free", "paid": "Ticketed", "free+paid": "Partly free"}
COST_ZH = {"$": "花费少", "$$": "花费中等", "$$$": "花费较高"}
COST_EN = {"$": "low spend", "$$": "medium spend", "$$$": "higher spend"}

CSS = """
.post{padding:28px 20px 70px}.post h2{font-size:24px;margin-top:38px}.post h3{font-size:19px;margin:22px 0 6px}
.post .lead{max-width:none}.post ul,.post ol{padding-left:1.3em}
.poster{margin:22px 0 6px}.poster img{width:100%;height:auto;border-radius:18px;box-shadow:var(--shadow);display:block}
.poster figcaption,.fine2{font-size:13px;color:var(--muted);margin-top:8px}
.pgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:14px 0}.pgrid img{width:100%;height:auto;border-radius:12px;border:1px solid var(--line);display:block}
@media(max-width:560px){.pgrid{grid-template-columns:1fr 1fr}}
.kv{display:grid;grid-template-columns:minmax(96px,150px) 1fr;border-top:1px solid var(--line);margin:18px 0 0;font-size:15px}.kv dt,.kv dd{padding:8px 0;border-bottom:1px solid var(--line);margin:0}.kv dt{font-weight:700}.kv dd{color:var(--muted)}
.notice{background:#fff7e0;border:1px solid #f1dd9a;border-radius:14px;padding:14px 16px;margin:18px 0;font-size:15px}.notice b{display:block;margin-bottom:4px}
.dayh{display:flex;align-items:center;gap:10px}.dot{width:14px;height:14px;border-radius:50%;display:inline-block;flex:none}
.stops{list-style:none;padding:0;margin:10px 0 0;border-left:3px solid var(--line)}.stops>li{position:relative;padding:4px 0 18px 26px}
.stops>li::before{content:attr(data-n);position:absolute;left:-15px;top:6px;width:26px;height:26px;border-radius:50%;background:var(--brand);color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center}
.stops .t{font-size:13px;color:var(--muted);font-weight:700;letter-spacing:.04em}.stops b.n{font-size:18px}.stops small{color:var(--muted);font-weight:400;margin-left:6px}
.stops p{margin:6px 0;font-size:15px}.stops .tr{color:var(--muted)}.stops .mrt{font-size:14px}.stops ul.facts{margin:4px 0;padding-left:1.1em;font-size:14px}.stops ul.facts li{font-size:14px}
.stops .links a,.ev .links a,.st .links a{font-size:14px;margin-right:12px}.unv{font-size:13px;color:#8a5a00}.opt{font-size:12px;border:1px solid var(--line);border-radius:6px;padding:1px 6px;color:var(--muted);margin-left:6px;vertical-align:2px}
.chip{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:2px 9px;margin:0 4px 4px 0;background:var(--surface2);color:var(--brand)}
.chip.free{background:#e3f6e6;color:#1d7a33}.chip.paid{background:#fdeaea;color:#b4262b}.chip.mix{background:#fff1dc;color:#9a5a00}.chip.ok{background:#e9eefc;color:#2f4fb3}
.ev{border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:14px 0;background:var(--surface)}.ev h3{margin:0 0 4px;font-size:19px}.ev .num{display:inline-flex;width:24px;height:24px;border-radius:50%;background:var(--brand);color:#fff;font-size:13px;font-weight:700;align-items:center;justify-content:center;margin-right:8px;vertical-align:2px}
.ev p{margin:6px 0;font-size:15px}.ev .when{font-size:14px}.ev.past{opacity:.6}.ev .ended{display:none;font-size:12px;color:#b4262b;font-weight:700;margin-left:6px}.ev.past .ended{display:inline}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}.stats div{border:1px solid var(--line);border-radius:14px;padding:12px;text-align:center}.stats b{display:block;font-size:26px;color:var(--brand)}.stats span{font-size:13px;color:var(--muted)}
@media(max-width:560px){.stats{grid-template-columns:1fr 1fr}}
.lineh{display:flex;align-items:center;gap:12px}.lineh .bar2{width:12px;height:44px;border-radius:6px;flex:none}
.st{border:1px solid var(--line);border-radius:16px;padding:14px 18px;margin:14px 0;background:var(--surface)}.st h3{margin:0 0 4px;font-size:19px;display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.code{display:inline-block;color:#fff;font-size:12px;font-weight:700;border-radius:6px;padding:2px 7px;letter-spacing:.02em}
.st .tip{color:var(--muted);font-size:15px;margin:4px 0 8px}.picks{list-style:none;padding:0;margin:0}.picks li{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px dashed var(--line);font-size:15px}.picks li span{color:var(--muted);font-size:13px;white-space:nowrap}
.combo{border-left:4px solid var(--brand);padding:6px 12px;margin:10px 0;background:var(--surface2);border-radius:0 12px 12px 0;font-size:15px}
.cards .card img{width:100%;height:auto;border-radius:10px;margin-bottom:6px}
.faq details{border-bottom:1px solid var(--line);padding:10px 0}.faq summary{font-weight:700;cursor:pointer;font-size:16px}.faq p{font-size:15px;margin:8px 0 0}
.src{font-size:13px;color:var(--muted)}.src li{font-size:13px;word-break:break-all}
.lang{margin-top:50px;padding-top:24px;border-top:2px solid var(--line)}
.sgnote{font-size:13px;color:var(--muted)}
"""

PAST_JS = ("<script>(function(){var d=new Date(Date.now()+8*36e5).toISOString().slice(0,10);"
           "document.querySelectorAll('.ev[data-expires]').forEach(function(e){if(e.dataset.expires<d)e.classList.add('past')})})();</script>")


# ----------------------------------------------------------------------------------------------- helpers
def load(name):
    return json.loads((DATA / name).read_text())


def maps(name, lat, lng, zh=False):
    a = f"https://maps.apple.com/?ll={lat},{lng}&amp;q={quote(name)}"
    g = f"https://www.google.com/maps/search/?api=1&amp;query={lat}%2C{lng}"
    return (f'<a href="{a}" rel="noopener">{"Apple 地图" if zh else "Apple Maps"}</a>'
            f'<a href="{g}" rel="noopener">{"Google 地图" if zh else "Google Maps"}</a>')


def mrt_zh(m):
    if not m:
        return ""
    st = m.get("station_zh") or m["station"]
    far = "，离站较远" if m["metres"] > 1000 else ""
    return f'最近地铁：{H(st)}站（{"/".join(m["codes"])}）{H(m["exit"])} 出口 · 直线约 {m["metres"]} 米{far}'


def mrt_en(m):
    if not m:
        return ""
    far = ", not a walk" if m["metres"] > 1000 else ""
    return f'Nearest MRT: {H(m["station"])} ({"/".join(m["codes"])}) Exit {H(m["exit"])} · about {m["metres"]} m in a straight line{far}'


def clean_pick(name):
    name = re.sub(r"\s+(Carpark|Car Park|Car park)$", "", name)
    return name.replace("'S ", "'s ")


def ld_script(objs):
    return "".join(f'<script type="application/ld+json">{json.dumps(o, ensure_ascii=False)}</script>\n' for o in objs)


def crumbs_ld(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(items)]}


def faq_ld(pairs):
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in pairs]}


def faq_html(pairs, title):
    return f'<h2 id="faq">{title}</h2><div class="faq">' + "".join(
        f"<details><summary>{H(q)}</summary><p>{H(a)}</p></details>" for q, a in pairs) + "</div>"


def badge(zh, bus=False):
    if zh:
        head, sub = ("出口、首末班车在 GoSG Bus。" if bus else "路线装进手机里。"), (
            "免费查新加坡每个地铁站的出口和首末班车，以及巴士实时到站。" if bus else
            "GoSG Explore 收录 37 个新加坡景点，到了就能盖章；拍下动物、植物立刻知道是什么。免费开始。")
        note = "两个 App 都只在新加坡区 App Store 上架。" if bus else "GoSG Explore 只在新加坡区 App Store 上架。"
    else:
        head, sub = ("Exits and first/last trains: GoSG Bus." if bus else "Take the route with you."), (
            "Every MRT station's exits and first and last trains, plus live bus arrivals, free." if bus else
            "GoSG Explore has 37 places around Singapore with a stamp at each, and names any animal or plant you snap. Free to start.")
        note = "Both apps are on the Singapore App Store only." if bus else "GoSG Explore is on the Singapore App Store only."
    url = BUS_URL if bus else EXPLORE_URL
    name = "GoSG Bus" if bus else "GoSG Explore"
    return (f'<div class="tryit"><b>{head}</b><span>{sub}</span><a class="badge" href="{url}" aria-label="Download {name} on the App Store">'
            f'{APPLE}<span><small>Download on the</small><b>App Store</b></span></a></div><p class="sgnote">{note}</p>')


def card(href, small, title, desc, img=None):
    im = f'<img src="{img}" alt="" loading="lazy" width="540" height="720">' if img else ""
    return f'<a class="card" href="{href}">{im}<small>{H(small)}</small><b>{H(title)}</b><span>{H(desc)}</span></a>'


def shell(*, lang, url, title, desc, og, body, ld, crumbs, updated, width=1080, height=1440):
    assert len(html.unescape(title)) <= 60, (len(title), title)
    assert len(html.unescape(desc)) <= 155, (len(desc), desc)
    zh = lang.startswith("zh")
    nav_items = [("/explore/itineraries/", "行程" if zh else "Itineraries"), ("/explore/whats-on/", "本月活动" if zh else "What's on"),
                 ("/explore/mrt/", "地铁沿线" if zh else "MRT lines"), ("/explore/guides/", "指南" if zh else "Guides")]
    nav = "".join(f'<a href="{h}">{t}</a>' for h, t in nav_items)
    crumb = " / ".join(f'<a href="{u}">{H(n)}</a>' for n, u in crumbs[:-1]) + f" / {H(crumbs[-1][0])}"
    ld = [crumbs_ld([(n, SITE + u.lstrip("/")) for n, u in crumbs])] + ld + [
        {"@context": "https://schema.org", "@type": "WebPage", "url": url, "name": title, "inLanguage": lang,
         "dateModified": updated, "isPartOf": {"@id": SITE + "#site"}, "publisher": ORG,
         "primaryImageOfPage": {"@type": "ImageObject", "url": og, "width": width, "height": height}}]
    foot_guides = ("行程" if zh else "Itineraries", "本月活动" if zh else "What's on this month", "地铁沿线" if zh else "MRT lines")
    return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta name="apple-itunes-app" content="app-id={EXPLORE_ID}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="article">
<meta property="og:site_name" content="GoSG Explore">
<meta property="og:locale" content="{'zh_CN' if zh else 'en_SG'}">
<meta property="og:locale:alternate" content="{'en_SG' if zh else 'zh_CN'}">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{og}">
<meta property="og:image:width" content="{width}">
<meta property="og:image:height" content="{height}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{og}">
<link rel="icon" href="/explore/img/icon.jpg">
<link rel="stylesheet" href="/explore/site.css">
<link rel="stylesheet" href="/explore/content.css">
{ld_script(ld)}{GA}
</head>
<body>
<header class="bar"><div class="wrap">
  <a class="logo" href="/explore/"><img src="/explore/img/icon.jpg" alt=""> GoSG Explore</a>
  <nav>{nav}<a class="get" href="{EXPLORE_URL}">{'下载 App' if zh else 'Get the app'}</a></nav>
</div></header>

<article class="wrap narrow post">
  <p class="crumb">{crumb}</p>
{body}
</article>

<footer><div class="wrap cols">
  <div><b>GoSG</b><p>{'新加坡出行、游玩和假期的免费 App，Best Apps Club 出品。' if zh else 'Free apps for getting around Singapore, days out and holidays, by Best Apps Club.'}</p></div>
  <div><b>Apps</b><a href="/bus/">GoSG Bus</a><a href="/explore/">GoSG Explore</a><a href="/holiday/">GoSG Holiday</a><a href="/map/">GoSG Map</a></div>
  <div><b>{'攻略' if zh else 'Guides'}</b><a href="/explore/itineraries/">{foot_guides[0]}</a><a href="/explore/whats-on/">{foot_guides[1]}</a><a href="/explore/mrt/">{foot_guides[2]}</a><a href="/explore/guides/">{'亲子出游指南（英文）' if zh else 'Days out with kids'}</a></div>
  <div><b>{'联系' if zh else 'Contact'}</b><a href="mailto:bestappsclub@gmail.com">bestappsclub@gmail.com</a></div>
</div><div class="wrap fine">© 2027 Best Apps Club · {'出发前请在官网核对开放时间和票价。地图 © OpenStreetMap 贡献者。' if zh else 'Check opening hours and prices on each official site before you go. Map © OpenStreetMap contributors.'}</div></footer>
</body>
</html>
"""


def write(path, text):
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text)
    print("wrote", path, len(text) // 1024, "KB")


def poster(name, ext="webp"):
    return f"/explore/img/posters/{name}.{ext}"


# ----------------------------------------------------------------------------------------------- itineraries
def itin_url(i):
    return f"{SITE}explore/itineraries/{i['id']}/"


# Klook affiliate (aid 147551, ad 1637773), same list as the GoSG Explore app (SpotSG/Services/Tickets.swift).
KLOOK = {"zoo": "Singapore Zoo", "nightsafari": "Night Safari Singapore", "riverwonders": "River Wonders Singapore",
         "birdparadise": "Bird Paradise Singapore", "rainforestwild": "Rainforest Wild Asia", "gardensbay": "Gardens by the Bay",
         "oceanarium": "Singapore Oceanarium", "uss": "Universal Studios Singapore", "sentosa": "Sentosa Singapore",
         "merlion": "Singapore River Cruise", "clarkequay": "Singapore River Cruise", "mbs": "Marina Bay Sands SkyPark",
         "flyer": "Singapore Flyer", "nationalgallery": "National Gallery Singapore", "jewel": "Jewel Changi Canopy Park",
         "hawpar": "Hell's Museum Singapore", "sciencecentre": "Science Centre Singapore"}
KLOOK_NOTE_ZH = "门票链接通过 Klook 联盟计划，你预订时我们可能获得少量佣金，价格不变。"
KLOOK_NOTE_EN = "Ticket links go through the Klook affiliate programme: if you book, we may earn a small commission at no extra cost to you."


def klook_url(venue_id, zh):
    q = KLOOK.get(venue_id or "")
    if not q:
        return ""
    target = f"https://www.klook.com/{'zh-CN' if zh else 'en-SG'}/search/result/?query={quote(q)}"
    return f"https://affiliate.klook.com/redirect?aid=147551&aff_adid=1637773&k_site={quote(target, safe='')}"


def stop_li(s, zh):
    name = f'<b class="n">{H(s["name_zh"] if zh else s["name_en"])}</b><small>{H(s["name_en"] if zh else (s["name_zh"] or ""))}</small>'
    opt = f'<span class="opt">{"可选" if zh else "optional"}</span>' if s.get("optional") else ""
    dur = f'{s["minutes"] // 60} 小时' + (f' {s["minutes"] % 60} 分钟' if s["minutes"] % 60 else "") if zh else (
        f'{s["minutes"] // 60} h' + (f' {s["minutes"] % 60} min' if s["minutes"] % 60 else ""))
    if s["minutes"] < 60:
        dur = f'{s["minutes"]} 分钟' if zh else f'{s["minutes"]} min'
    out = [f'<li data-n="{s["n"]}"><div class="t">{s["time"]} · {"停留约" if zh else "about"} {dur}</div><div>{name}{opt}']
    tr = s.get("transport_from_prev")
    if tr:
        out.append(f'<p class="tr">{MODE_ICON.get(tr["mode"], "")} {H(tr["zh"] if zh else tr["en"])}</p>')
    out.append(f'<p>{H(s["note_zh"] if zh else s["note_en"])}</p>')
    if s["facts"]:
        out.append('<ul class="facts">' + "".join(
            f'<li>{H(f["zh"] if zh else f["en"])} <a href="{H(f["source"])}" rel="noopener">{"来源" if zh else "source"}</a> · {"核对于" if zh else "checked"} {f["checked_on"]}</li>'
            for f in s["facts"]) + "</ul>")
    if s.get("unverified"):
        out.append(f'<p class="unv">{"未核实：" if zh else "Not confirmed: "}{H(s["unverified"])}</p>')
    out.append(f'<p class="mrt">{mrt_zh(s["nearest_mrt"]) if zh else mrt_en(s["nearest_mrt"])}</p>')
    stamp = f'<a href="/explore/">{"GoSG Explore 有这个地点的印章" if zh else "Stamp in GoSG Explore"}</a>' if s.get("venue_id") else ""
    k = klook_url(s.get("venue_id"), zh)
    tickets = f'<a href="{H(k)}" rel="sponsored noopener" target="_blank">{"🎟 门票和行程（Klook）" if zh else "🎟 Tickets & tours (Klook)"}</a>' if k else ""
    out.append(f'<p class="links">{maps(s["name_en"], s["lat"], s["lng"], zh)}{tickets}{stamp}</p></div></li>')
    return "".join(out)


def itin_faq(i, zh):
    stops = [s for d in i["days"] for s in d["stops"]]
    modes = {s["transport_from_prev"]["mode"] for s in stops if s.get("transport_from_prev")}
    mins = [s["minutes"] for s in stops]
    days_zh = "；".join(f'第 {d["day"]} 天：' + "、".join(s["name_zh"] for s in d["stops"]) for d in i["days"])
    days_en = "; ".join(f'Day {d["day"]}: ' + ", ".join(s["name_en"] for s in d["stops"]) for d in i["days"])
    if zh:
        q = [(f'{i["title_zh"].split("｜")[0]}怎么安排？', f'{i["summary_zh"]} {days_zh}。'),
             ("适合带孩子吗？", f'适合。每站预留 {min(mins)} 到 {max(mins)} 分钟，路线以{"地铁和步行" if "mrt" in modes else "步行"}为主' + ("，去万态要在卡迪站转 M2 接驳巴士。" if "bus" in modes else "。")),
             ("下雨天能走吗？", "可以，三个站点都在室内或有遮盖。" if i["rain_ok"] else "不完全。有户外站点。新加坡午后常有雷阵雨，一般一两个小时后转晴，可以把室内站点放在下午，或者参考「下雨天也能玩」路线。"),
             ("需要提前买票吗？", "本页不写价格。有官方页面的站点在每站的「来源」里给了链接，出发前以官方为准。"),
             ("这些信息什么时候核对的？", f'{i["checked_on"]}，只核对官方页面；核对不到的地方会标「未核实」。')]
        for n in i["seasonal_notes"]:
            q.append((f'{n["starts"][5:].replace("-", "/")} 到 {n["ends"].replace("-", "/")} 这段时间要注意什么？', n["zh"]))
    else:
        q = [(f'How do you plan {i["title_en"].split(":")[0].lower()}?', f'{i["summary_en"]} {days_en}.'),
             ("Is it OK with kids?", f'Yes. Each stop has {min(mins)} to {max(mins)} minutes, mostly by {"MRT and on foot" if "mrt" in modes else "foot"}' + (", with the M2 shuttle from Khatib for Mandai." if "bus" in modes else ".")),
             ("Does it work on a rainy day?", "Yes, all three stops are indoors or covered." if i["rain_ok"] else "Partly. Some stops are outdoors. Afternoon storms in Singapore usually clear within an hour or two, so keep indoor stops for the afternoon or switch to the rainy-day route."),
             ("Do I need to book tickets?", "This page lists no prices. Stops with an official page link to it under 'source'; check there before you go."),
             ("When was this checked?", f'{i["checked_on"]}, against official pages only. Anything we could not confirm is marked.')]
        for n in i["seasonal_notes"]:
            q.append((f'What changes between {n["starts"]} and {n["ends"]}?', n["en"]))
    return q


def itin_page(i, all_itins):
    url = itin_url(i)
    og = SITE + poster(f'itinerary-{i["id"]}', "jpg").lstrip("/")
    title = f'{i["title_zh"]}（{i["title_en"]}）'
    desc = i["summary_zh"] + " " + i["summary_en"]
    if len(desc) > 155:
        desc = desc[:152].rsplit(" ", 1)[0] + "…"
    stops = [s for d in i["days"] for s in d["stops"]]
    sources = sorted({f["source"] for s in stops for f in s["facts"]} | {n["source"] for n in i["seasonal_notes"]})
    active = [n for n in i["seasonal_notes"] if n["ends"] >= TODAY]
    faq_zh, faq_en = itin_faq(i, True), itin_faq(i, False)

    def notices(zh):
        return "".join(f'<div class="notice"><b>{"季节提醒" if zh else "Seasonal note"} · {n["starts"]} → {n["ends"]}</b>{H(n["zh"] if zh else n["en"])} '
                       f'<a href="{H(n["source"])}" rel="noopener">{"来源" if zh else "source"}</a> · {"核对于" if zh else "checked"} {n["checked_on"]}</div>' for n in active)

    def days(zh):
        out = []
        for d in i["days"]:
            out.append(f'<h2 id="{"day" if not zh else "d"}{d["day"]}" class="dayh"><span class="dot" style="background:{d["colour"]}"></span>'
                       f'{"第" if zh else "Day"} {d["day"]} {"天" if zh else ""} · {H(d["title_zh"] if zh else d["title_en"])}</h2>'
                       f'<ol class="stops">{"".join(stop_li(s, zh) for s in d["stops"])}</ol>')
        return "".join(out)

    kv_zh = (f'<dl class="kv"><dt>天数</dt><dd>{i["days_count"]} 天 {i["nights"]} 晚 · {len(stops)} 站</dd><dt>花费</dt><dd>{COST_ZH[i["cost_band"]]}（{i["cost_band"]}，本页不写票价）</dd>'
             f'<dt>带孩子</dt><dd>{"适合" if i["kids_ok"] else "不太适合"}</dd><dt>下雨天</dt><dd>{"可以" if i["rain_ok"] else "部分站点在户外"}</dd>'
             f'<dt>标签</dt><dd>{" · ".join(i["tags"])}</dd><dt>核对日期</dt><dd>{i["checked_on"]}（只核对官方页面）</dd></dl>')
    kv_en = (f'<dl class="kv"><dt>Length</dt><dd>{i["days_count"]} day{"s" if i["days_count"] > 1 else ""}, {i["nights"]} night{"s" if i["nights"] != 1 else ""} · {len(stops)} stops</dd><dt>Spend</dt><dd>{COST_EN[i["cost_band"]]} ({i["cost_band"]}; no prices on this page)</dd>'
             f'<dt>With kids</dt><dd>{"Yes" if i["kids_ok"] else "Not ideal"}</dd><dt>Rainy day</dt><dd>{"Yes" if i["rain_ok"] else "Some stops are outdoors"}</dd>'
             f'<dt>Tags</dt><dd>{" · ".join(i["tags"])}</dd><dt>Checked on</dt><dd>{i["checked_on"]} (official pages only)</dd></dl>')
    toc = "".join(f'<li><a href="#d{d["day"]}">第 {d["day"]} 天 · {H(d["title_zh"])}</a></li>' for d in i["days"]) + '<li><a href="#tips">小贴士</a></li><li><a href="#faq">常见问题</a></li><li><a href="#sources">来源</a></li><li><a href="#en">English</a></li>'
    others = [o for o in all_itins if o["id"] != i["id"]]
    related = "".join(card(f'/explore/itineraries/{o["id"]}/', f'{o["days_count"]} 天', o["title_zh"], o["summary_zh"], poster(f'itinerary-{o["id"]}')) for o in others)
    related += card("/explore/whats-on/", "本月", "新加坡这个月去哪玩", "主办方官网已确认的活动，含日期、票价、最近地铁站。") + card("/explore/mrt/", "地铁", "新加坡地铁怎么玩", "6 条线、每线 10 个站：出哪个口、附近吃什么玩什么。")

    body = f"""  <p class="eyebrow">抄作业路线图 · {i["emoji"]} {i["days_count"]} 天 {i["nights"]} 晚</p>
  <h1 class="ph1">{H(i["title_zh"])}</h1>
  <p class="lead dark">{H(i["summary_zh"])}</p>
  <p class="meta">GoSG Explore · 核对于 {i["checked_on"]} · <a href="#en">English below</a></p>
  <figure class="poster"><img src="{poster('itinerary-' + i['id'])}" width="1080" height="1440" alt="{H(i['title_zh'])} 手绘路线图：{H('、'.join(s['name_zh'] for s in stops))}"><figcaption>海报由代码绘制，可长按保存。地图 © OpenStreetMap 贡献者。</figcaption></figure>
  {kv_zh}
  <nav class="toc"><b>本页内容</b><ol>{toc}</ol></nav>
  {notices(True)}
  {days(True)}
  <h2 id="tips">小贴士</h2><ul>{"".join(f"<li>{H(t)}</li>" for t in i["tips_zh"])}</ul>
  {badge(True)}
  {faq_html(faq_zh, "常见问题")}
  <h2 id="sources">来源与说明</h2>
  <p class="src">{H(i.get("note", ""))} 最近地铁口是直线距离最近的 LTA 出口，不是步行路线。{KLOOK_NOTE_ZH if any(KLOOK.get(x.get("venue_id") or "") for x in stops) else ""}{H(all_itins_attr)}</p>
  <ul class="src">{"".join(f'<li><a href="{H(s)}" rel="noopener">{H(s)}</a></li>' for s in sources)}</ul>
  <section id="en" class="lang" lang="en">
  <p class="eyebrow">English</p>
  <h2 style="margin-top:6px">{H(i["title_en"])}</h2>
  <p class="lead dark">{H(i["summary_en"])}</p>
  {kv_en}
  {notices(False)}
  {days(False)}
  <h3>Tips</h3><ul>{"".join(f"<li>{H(t)}</li>" for t in i["tips_en"])}</ul>
  {faq_html(faq_en, "Questions")}
  <p class="src">Nearest MRT exits are the closest LTA exit in a straight line, not a walking route. Facts were checked on the official pages linked above; no prices are listed. {KLOOK_NOTE_EN if any(KLOOK.get(x.get("venue_id") or "") for x in stops) else ""}</p>
  {badge(False)}
  </section>
  <h2>更多路线 · More routes</h2><div class="cards">{related}</div>"""

    trip = {"@context": "https://schema.org", "@type": "TouristTrip", "@id": url + "#trip", "name": i["title_en"], "alternateName": i["title_zh"],
            "description": i["summary_en"], "url": url, "image": og, "inLanguage": ["zh-Hans", "en"], "provider": ORG,
            "touristType": ["Families" if i["kids_ok"] else "Adults", "First-time visitors"] if "first-time" in i["tags"] else ["Families"],
            "itinerary": {"@type": "ItemList", "numberOfItems": len(stops), "itemListElement": [
                {"@type": "ListItem", "position": k + 1, "item": {
                    "@type": "TouristAttraction", "name": s["name_en"], "alternateName": s["name_zh"],
                    "geo": {"@type": "GeoCoordinates", "latitude": s["lat"], "longitude": s["lng"]},
                    "address": {"@type": "PostalAddress", "addressCountry": "SG"}}} for k, s in enumerate(stops)]}}
    ld = [trip, faq_ld(faq_zh + faq_en)]
    return shell(lang="zh-Hans", url=url, title=title, desc=desc, og=og, body=body, ld=ld, updated=i["checked_on"],
                 crumbs=[("GoSG Explore", "/explore/"), ("行程", "/explore/itineraries/"), (i["title_zh"], url.replace(SITE, "/"))])


def itin_index(it):
    url = SITE + "explore/itineraries/"
    og = SITE + poster("itinerary-first-time-3d2n", "jpg").lstrip("/")
    title = "新加坡旅游路线图：一日游、3 天 2 晚、带娃、下雨天 | GoSG Explore"
    desc = "4 条新加坡手绘行程：一日游、第一次来 3 天 2 晚、带娃万态一日、下雨天室内线。每站有时间、最近地铁口、官方核对日期，中英文。"
    cards = "".join(card(f'/explore/itineraries/{i["id"]}/', f'{i["emoji"]} {i["days_count"]} 天 {i["nights"]} 晚', i["title_zh"], i["summary_zh"], poster(f'itinerary-{i["id"]}')) for i in it["itineraries"])
    cards_en = "".join(card(f'/explore/itineraries/{i["id"]}/', f'{i["days_count"]} day{"s" if i["days_count"] > 1 else ""}', i["title_en"], i["summary_en"]) for i in it["itineraries"])
    faq_zh = [("第一次去新加坡玩几天合适？", "市区精华一天能走完（老街、海湾、灯光秀）；加上圣淘沙和植物园要 3 天 2 晚；带孩子去万态野生动物园另外留一整天。"),
              ("这些路线怎么来的？", "站点来自 GoSG Explore 的 37 个新加坡景点，开放时间只写官方页面核对过的，最近地铁口按 LTA 出口数据直线距离算出来。文字是我们自己写的，不写价格。"),
              ("路线会更新吗？", f"每月重新核对一次，页面上写了核对日期（当前 {it['checked_on']}）。")]
    faq_en = [("How many days do you need in Singapore?", "The city centre fits in one day (old streets, the bay, the light shows); add Sentosa and the Botanic Gardens for 3 days, 2 nights; a day at Mandai with kids is a day on its own."),
              ("Where do these routes come from?", "Stops are GoSG Explore's 37 Singapore places. Opening facts come only from official pages, and the nearest MRT exit is computed from LTA exit data in a straight line. The text is ours and there are no prices.")]
    body = f"""  <p class="eyebrow">抄作业路线图</p>
  <h1 class="ph1">新加坡旅游路线图</h1>
  <p class="lead dark">4 条手绘行程：每站有时间、备注、最近地铁口和官方核对日期。中文在前，英文在后。</p>
  <p class="meta">GoSG Explore · 核对于 {it["checked_on"]}</p>
  <div class="cards">{cards}</div>
  {badge(True)}
  {faq_html(faq_zh, "常见问题")}
  <section id="en" class="lang" lang="en"><p class="eyebrow">English</p><h2 style="margin-top:6px">Singapore itineraries</h2>
  <p class="lead dark">Four hand-drawn routes with times, notes, the nearest MRT exit and a checked-on date for every stop.</p>
  <div class="cards">{cards_en}</div>{faq_html(faq_en, "Questions")}{badge(False)}</section>
  <h2>更多 · More</h2><div class="cards">{card("/explore/whats-on/", "本月", "新加坡这个月去哪玩", "主办方官网已确认的活动。")}{card("/explore/mrt/", "地铁", "新加坡地铁怎么玩", "6 条线、每线 10 个站。")}{card("/explore/guides/", "Guides", "Days out with kids (English)", "Mandai, Pulau Ubin, free places, rainy days.")}</div>"""
    ld = [{"@context": "https://schema.org", "@type": "ItemList", "name": "Singapore itineraries by GoSG Explore", "url": url, "numberOfItems": len(it["itineraries"]),
           "itemListElement": [{"@type": "ListItem", "position": k + 1, "url": itin_url(i), "name": i["title_en"]} for k, i in enumerate(it["itineraries"])]}, faq_ld(faq_zh + faq_en)]
    return shell(lang="zh-Hans", url=url, title=title, desc=desc, og=og, body=body, ld=ld, updated=it["checked_on"],
                 crumbs=[("GoSG Explore", "/explore/"), ("行程", "/explore/itineraries/")])


# ----------------------------------------------------------------------------------------------- what's on
def ev_block(k, e, zh):
    pc = {"free": "free", "paid": "paid", "free+paid": "mix"}[e["price"]]
    chips = (f'<span class="chip {pc}">{(PRICE_ZH if zh else PRICE_EN)[e["price"]]}</span><span class="chip">{(CAT_ZH if zh else CAT_EN)[e["category"]]}</span>'
             + (f'<span class="chip ok">{"适合带娃" if zh else "Kids"}</span>' if e["kids_ok"] else "") + (f'<span class="chip ok">{"下雨也能去" if zh else "Rain OK"}</span>' if e["rain_ok"] else ""))
    when = e["when_zh"] if zh else e["when_en"]
    dates = f'{e["start"]} → {e["end"]}' if e["start"] != e["end"] else e["start"]
    links = maps(e["venue_en"], e["lat"], e["lng"], zh) + f'<a href="{H(e["source_url"])}" rel="noopener">{"官方页面" if zh else "Official page"}</a>'
    if e.get("ticket_url") and e["ticket_url"] != e["source_url"]:
        links += f'<a href="{H(e["ticket_url"])}" rel="noopener">{"购票" if zh else "Tickets"}</a>'
    stamp = f' · <a href="/explore/">{"GoSG Explore 有这里的印章" if zh else "stamp in GoSG Explore"}</a>' if e.get("explore_venue_id") else ""
    return (f'<article class="ev" id="{"zh-" if zh else "en-"}{e["id"]}" data-expires="{e["expires"]}"><h3><span class="num">{k}</span>{H(e["name_zh"] if zh else e["name_en"])}'
            f'<span class="ended">{"已结束" if zh else "Ended"}</span></h3>'
            f'<p class="when">📍 {H(e["venue_zh"] if zh else e["venue_en"])} · 📅 {dates}' + (f' · {H(when)}' if when else "") + f'{" · 日期未明确" if zh and e["date_status"] != "confirmed" else ""}</p>'
            f'<p>{chips}</p><p>{H(e["desc_zh"] if zh else e["desc_en"])}</p><p class="when">{H(e["price_zh"] if zh else e["price_en"])}</p>'
            + (f'<p class="unv">{"未核实：" if zh else "Not confirmed: "}{H(e["unverified"])}</p>' if e.get("unverified") else "")
            + (f'<p class="mrt">{mrt_zh(e["nearest_mrt"]) if zh else mrt_en(e["nearest_mrt"])}{stamp}</p>' if e.get("show_mrt", True) else f'<p class="mrt">{stamp.lstrip(" ·")}</p>' if stamp else "") +
            f'<p class="links">{links}</p><p class="fine2">{"核对于" if zh else "Checked"} {e["checked_on"]}</p></article>')


def events_faq(ev, zh):
    E = ev["events"]
    free = [e for e in E if e["price"] == "free"]
    rain = [e for e in E if e["rain_ok"]]
    fam = [e for e in E if e["category"] == "family"]
    cd = [e for e in E if e["category"] == "countdown"]
    cats = {}
    for e in E:
        cats[e["category"]] = cats.get(e["category"], 0) + 1
    y, m = ev["month"].split("-")
    if zh:
        q = [(f'新加坡 {y} 年 {int(m)} 月有什么活动？', f'本页收录 {len(E)} 个主办方官网已确认 {y} 年这一届的活动：' + "、".join(f'{CAT_ZH[c]} {n} 个' for c, n in cats.items()) + "。" + "包括" + "、".join(e["name_zh"] for e in E[:5]) + "等。"),
             (f'{int(m)} 月哪些活动免费？', "、".join(e["name_zh"] for e in free) + "。" + "部分免费的有：" + "、".join(e["name_zh"] for e in E if e["price"] == "free+paid") + "。"),
             ("下雨天可以去哪些？", "、".join(e["name_zh"] for e in rain) + "。"),
             ("带孩子适合哪些？", "、".join(e["name_zh"] for e in fam) + "。")]
        if cd:
            q.append(("跨年烟花在哪里看、几点开始？", f'{cd[0]["venue_zh"]}：{cd[0]["when_zh"]}'))
        q.append(("活动信息什么时候核对的？", f'{ev["checked_on"]}，只看主办方官网。日期、时间、票价以官网为准；没写明 {y} 年这一届的活动没有收录，页面下方列出了没收的和原因。'))
    else:
        q = [(f'What is on in Singapore in {dt.date(int(y), int(m), 1).strftime("%B %Y")}?', f'{len(E)} events confirmed for their {y} edition on the organiser pages: ' + ", ".join(f'{n} {CAT_EN[c].lower()}' for c, n in cats.items()) + ". They include " + ", ".join(e["name_en"] for e in E[:5]) + "."),
             (f'Which {dt.date(int(y), int(m), 1).strftime("%B")} events are free?', ", ".join(e["name_en"] for e in free) + ". Partly free: " + ", ".join(e["name_en"] for e in E if e["price"] == "free+paid") + "."),
             ("Which ones work on a rainy day?", ", ".join(e["name_en"] for e in rain) + "."),
             ("Which are for kids?", ", ".join(e["name_en"] for e in fam) + ".")]
        if cd:
            q.append(("Where and when are the New Year fireworks?", f'{cd[0]["venue_en"]}: {cd[0]["when_en"]}'))
        q.append(("When was this checked?", f'{ev["checked_on"]}, organiser pages only. Dates, times and prices can change; events without a {y} page were left out and are listed below with the reason.'))
    return q


def events_page(ev, months, current):
    month = ev["month"]
    y, m = month.split("-")
    E = ev["events"]
    is_current = month == current
    url = SITE + ("explore/whats-on/" if is_current else f"explore/whats-on/{month}/")
    folder_url = SITE + f"explore/whats-on/{month}/"
    og = SITE + poster(f"events-{month}-0-cover", "jpg").lstrip("/")
    title = f'新加坡 {int(m)} 月去哪玩 {y}：{len(E)} 个活动 | What\'s on in Singapore'
    desc = f'{y} 年 {int(m)} 月新加坡 {len(E)} 个官方确认的活动：{ev.get("themes_zh", "圣诞灯饰、演出、展览、跨年烟花")}。日期、免费或收费、最近地铁站、核对日期。What\'s on in Singapore, {dt.date(int(y), int(m), 1).strftime("%B %Y")}.'
    free = sum(e["price"] == "free" for e in E)
    mix = sum(e["price"] == "free+paid" for e in E)
    paid = sum(e["price"] == "paid" for e in E)
    rain = sum(e["rain_ok"] for e in E)
    pages = [p for p in range(1, 4) if (POSTERS / f"events-{month}-{p}.webp").exists()]
    gallery = "".join(f'<a href="{poster(f"events-{month}-{p}", "jpg")}"><img src="{poster(f"events-{month}-{p}")}" width="540" height="720" alt="{H(ev["title_zh"])} 活动清单 {p}/{len(pages)}" loading="lazy"></a>' for p in pages)
    faq_zh, faq_en = events_faq(ev, True), events_faq(ev, False)
    rejected = "".join(f'<li>{H(r["name"])}：{H(r["reason"])}</li>' for r in ev.get("rejected", []))
    archive = "".join(f'<li><a href="/explore/whats-on/{mo}/">{mo}</a>{" · 当前" if mo == current else ""}</li>' for mo in sorted(months, reverse=True))
    banner = "" if is_current else f'<div class="notice"><b>这是 {y} 年 {int(m)} 月的存档</b><a href="/explore/whats-on/">看本月活动 →</a></div>'
    stats = (f'<div class="stats"><div><b>{free}</b><span>个免费 · free</span></div><div><b>{mix}</b><span>个部分免费 · partly free</span></div>'
             f'<div><b>{paid}</b><span>个要买票 · ticketed</span></div><div><b>{rain}</b><span>个下雨也能去 · rain OK</span></div></div>')
    toc = '<li><a href="#list">活动清单</a></li><li><a href="#not">没收录的活动</a></li><li><a href="#faq">常见问题</a></li><li><a href="#archive">往月</a></li><li><a href="#en">English</a></li>'
    body = f"""  <p class="eyebrow">{y} · 官方活动合集</p>
  <h1 class="ph1">{H(ev["title_zh"])}</h1>
  <p class="lead dark">{len(E)} 个活动，只收主办方官网已公布 {y} 年这一届的：每个活动的地点、日期、要不要买票、离哪个地铁站近。中文在前，英文在后。</p>
  <p class="meta">GoSG Explore · 核对于 {ev["checked_on"]} · <a href="#en">English below</a></p>
  {banner}
  <figure class="poster"><img src="{poster(f'events-{month}-0-cover')}" width="1080" height="1440" alt="{H(ev['title_zh'])}：{len(E)} 个活动的地图封面"><figcaption>编号对应下面的清单。海报由代码绘制，可长按保存；地图 © OpenStreetMap 贡献者。</figcaption></figure>
  <div class="pgrid">{gallery}</div>
  {stats}
  <nav class="toc"><b>本页内容</b><ol>{toc}</ol></nav>
  <h2 id="list">活动清单</h2>
  <p class="fine2">活动不用主办方照片（版权原因）。已过期的活动会自动标「已结束」。</p>
  {"".join(ev_block(k + 1, e, True) for k, e in enumerate(E))}
  {badge(True)}
  <h2 id="not">看过但没收录的活动</h2>
  <p>{ev["checked_on"]} 看过官网，没有写进来的，原因写在后面：</p><ul class="src">{rejected}</ul>
  {faq_html(faq_zh, "常见问题")}
  <h2 id="archive">往月</h2><ul>{archive}</ul>
  <p class="src">数据文件：<a href="/explore/data/events-{month}.json">events-{month}.json</a>。最近地铁口按 LTA 出口数据（data.gov.sg，新加坡开放数据许可 1.0）直线距离计算。</p>
  <section id="en" class="lang" lang="en">
  <p class="eyebrow">English</p>
  <h2 style="margin-top:6px">{H(ev["title_en"])}</h2>
  <p class="lead dark">{len(E)} events whose organisers have published the {y} edition: venue, dates, free or ticketed, and the nearest MRT exit. No organiser photos, for copyright reasons.</p>
  {"".join(ev_block(k + 1, e, False) for k, e in enumerate(E))}
  <h3>Looked at, not listed</h3><ul class="src">{rejected}</ul>
  {faq_html(faq_en, "Questions")}
  {badge(False)}
  </section>
  <h2>更多 · More</h2><div class="cards">{card("/explore/itineraries/", "路线", "新加坡旅游路线图", "一日游、3 天 2 晚、带娃、下雨天。")}{card("/explore/mrt/", "地铁", "新加坡地铁怎么玩", "6 条线、每线 10 个站。")}{card("/holiday/", "Holidays", "Singapore public & school holidays", "GoSG Holiday: dates, countdown, long weekends.")}</div>
  {PAST_JS}"""
    events_ld = []
    for e in E:
        o = {"@type": "Event", "name": e["name_en"], "alternateName": e["name_zh"], "description": e["desc_en"], "startDate": e["start"], "endDate": e["end"],
             "eventStatus": "https://schema.org/EventScheduled", "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
             "location": {"@type": "Place", "name": e["venue_en"], "address": {"@type": "PostalAddress", "addressLocality": "Singapore", "addressCountry": "SG"},
                          "geo": {"@type": "GeoCoordinates", "latitude": e["lat"], "longitude": e["lng"]}},
             "isAccessibleForFree": e["price"] == "free", "url": e["source_url"], "image": og}
        if e.get("ticket_url") and e["price"] != "free":
            o["offers"] = {"@type": "Offer", "url": e["ticket_url"], "availability": "https://schema.org/InStock"}
        events_ld.append(o)
    ld = [{"@context": "https://schema.org", "@type": "ItemList", "name": ev["title_en"], "url": url, "numberOfItems": len(E),
           "itemListElement": [{"@type": "ListItem", "position": k + 1, "item": o} for k, o in enumerate(events_ld)]}, faq_ld(faq_zh + faq_en)]
    crumbs = [("GoSG Explore", "/explore/"), ("本月活动", "/explore/whats-on/")] + ([] if is_current else [(f"{y}-{m}", f"/explore/whats-on/{month}/")])
    page = shell(lang="zh-Hans", url=url, title=title, desc=desc, og=og, body=body, ld=ld, updated=ev["checked_on"], crumbs=crumbs)
    return page, folder_url


# ----------------------------------------------------------------------------------------------- MRT lines
def line_url(l):
    return f"{SITE}explore/mrt/{LINE_SLUG[l['id']]}/"


def station_block(l, s, zh, colours):
    codes = "".join(f'<span class="code" style="background:{colours.get(c[:2], "#666")}">{c}</span>' for c in s["codes"])
    tags = "".join(f'<span class="chip">{t}</span>' for t in (s["tags_zh"] if zh else [TAG_EN[t] for t in s["tags"]]))
    if s.get("best_exit"):
        src = s.get("best_exit_source") or ""
        official = src.startswith("http")
        lm = (" · " + "、".join(s["best_exit_landmarks"][:3])) if s["best_exit_landmarks"] and not zh else ""
        exit_txt = (f'推荐出口 {H(s["best_exit"])}' + ("（官方页面" + f'<a href="{H(src)}" rel="noopener">来源</a>）' if official else "（离第一个推荐地点最近的 LTA 出口）")) if zh else (
            f'Recommended exit: {H(s["best_exit"])}' + (f' (official page, <a href="{H(src)}" rel="noopener">source</a>)' if official else " (the LTA exit nearest the first pick)") + H(lm))
    else:
        exit_txt = "推荐地点不在步行范围，出口按目的地选" if zh else "Picks are not within walking distance; choose the exit for your onward transport"
    picks = []
    for p in s["picks"]:
        nm = p["name_zh"] if zh else clean_pick(p["name"])
        tag = p["tag_zh"] if zh else TAG_EN[p["tag"]]
        dist = (f'{H(p["exit"])} 出口 · 直线约 {p["metres"]} 米' if p["walkable"] else "离站较远，需转车") if zh else (
            f'Exit {H(p["exit"])} · ~{p["metres"]} m' if p["walkable"] else "not a walk; take a bus or shuttle")
        stamp = f' · <a href="/explore/">{"印章" if zh else "stamp"}</a>' if p.get("explore_venue_id") else ""
        picks.append(f'<li><div><span class="chip">{tag}</span>{H(nm)} <span class="links">{maps(p["name"], p["lat"], p["lng"], zh)}</span>{stamp}</div><span>{dist}</span></li>')
    return (f'<article class="st" id="{"zh-" if zh else ""}{s["code"].lower()}"><h3>{codes} {H(s["name_zh"] if zh else s["name_en"])} <small>{H(s["name_en"] if zh else s["name_zh"])}</small></h3>'
            f'<p class="tip">{H(s["tip_zh"] if zh else s["tip_en"])}</p><p>{tags}</p><p class="mrt">{exit_txt}</p><ul class="picks">{"".join(picks)}</ul></article>')


def line_faq(l, zh):
    S = l["stations"]
    name_zh = l["name_zh"].split("（")[0]
    top = [(s, s["picks"][0]) for s in S if s.get("best_exit") and s["picks"] and s["picks"][0]["walkable"]][:3]
    if zh:
        q = [(f'{name_zh}沿线有什么好玩的？', "；".join(f'{s["name_zh"]}（{s["code"]}）：{s["picks"][0]["name_zh"]}' for s in S) + "。"),
             *[(f'在{s["name_zh"]}站去{p["name_zh"]}走哪个出口？', f'{p["exit"]} 出口，直线约 {p["metres"]} 米（按 LTA 出口坐标算，不是步行路线）。') for s, p in top],
             ("首末班车和出口在哪里查？", "GoSG Bus 的地铁站页面有每个出口和首末班车时间，App 只在新加坡区 App Store 上架。"),
             ("距离是怎么算的？", f'从地点到最近的 LTA 出口的直线距离，超过 1 公里标为「离站较远」。数据日期 {l.get("built", "")}。')]
    else:
        q = [(f'What is there to do along the {l["name_en"]}?', "; ".join(f'{s["name_en"]} ({s["code"]}): {clean_pick(s["picks"][0]["name"])}' for s in S) + "."),
             *[(f'Which exit at {s["name_en"]} for {clean_pick(p["name"])}?', f'Exit {p["exit"]}, about {p["metres"]} m in a straight line from the LTA exit coordinates (not a walking route).') for s, p in top],
             ("Where do I check first and last train times?", "GoSG Bus has a page for every MRT station with its exits and first and last trains. It is on the Singapore App Store only."),
             ("How are the distances measured?", f'Straight line from the place to its nearest LTA exit; anything beyond 1 km is marked as not a walk. Data date {l.get("built", "")}.')]
    return q


def line_page(l, all_lines, built):
    url = line_url(l)
    n = LINE_NUM[l["id"]]
    key = f'mrt-{n}-{l["id"]}'
    og = SITE + poster(f"{key}-0", "jpg").lstrip("/")
    name_zh = l["name_zh"].split("（")[0]
    title = f'{l["name_en"]}: where to get off | {name_zh}怎么玩'
    desc = f'{len(l["stations"])} {l["name_en"]} stations with a recommended exit and 3–4 places near each (parks, hawker food, malls, museums), plus combos. {name_zh}沿线怎么玩。'
    colours = {x["id"]: x["colour"] for x in all_lines}
    colours.update({"CG": colours.get("EW", "#009645"), "CE": colours.get("CC", "#FA9E0D")})
    pages = [p for p in range(1, 4) if (POSTERS / f"{key}-{p}.webp").exists()]
    gallery = "".join(f'<a href="{poster(f"{key}-{p}", "jpg")}"><img src="{poster(f"{key}-{p}")}" width="540" height="720" alt="{H(l["name_en"])} station guide, page {p + 1} of {len(pages) + 1}" loading="lazy"></a>' for p in pages)
    faq_en, faq_zh = line_faq(l, False), line_faq(l, True)

    def combos(zh):
        return "".join(f'<div class="combo"><b>{H(c["title_zh"] if zh else c["title_en"])}</b> · {" → ".join(c["station_codes"])}<br>{H(c["desc_zh"] if zh else c["desc_en"])}</div>' for c in l["combos"])

    toc = "".join(f'<li><a href="#{s["code"].lower()}">{s["code"]} {H(s["name_en"])}</a></li>' for s in l["stations"]) + '<li><a href="#combos">Half-day combos</a></li><li><a href="#faq">Questions</a></li><li><a href="#zh">中文</a></li>'
    related = "".join(card(line_url(o), f'Line {LINE_NUM[o["id"]]}', o["name_en"], o["name_zh"], poster(f'mrt-{LINE_NUM[o["id"]]}-{o["id"]}-0')) for o in all_lines if o["id"] != l["id"])
    body = f"""  <p class="eyebrow">How to play the MRT · Line {n} of 6</p>
  <h1 class="ph1 lineh"><span class="bar2" style="background:{l["colour"]}"></span>{H(l["name_en"])}</h1>
  <p class="lead dark">{len(l["stations"])} stations picked for a day out: which exit to take, and 3–4 places within a walk of each. {H(name_zh)}沿线怎么玩，中文在下面。</p>
  <p class="meta">GoSG Explore × GoSG Bus · data {built} · <a href="#zh">中文</a></p>
  <figure class="poster"><img src="{poster(key + '-0')}" width="1080" height="1440" alt="{H(l['name_en'])} ({H(name_zh)}): {len(l['stations'])} stations with exits and tags"><figcaption>Posters drawn by code; long-press to save. Station codes and colours from GoSG Bus.</figcaption></figure>
  <div class="pgrid">{gallery}</div>
  <nav class="toc"><b>On this page</b><ol>{toc}</ol></nav>
  <h2 id="stations">Stations</h2>
  <p class="fine2">"Recommended exit" is the LTA exit nearest the first pick, unless an official page says otherwise. Distances are straight lines from the pick to its nearest exit.</p>
  {"".join(station_block(l, s, False, colours) for s in l["stations"])}
  <h2 id="combos">Half-day combos</h2>{combos(False)}
  {badge(False, bus=True)}
  {badge(False)}
  {faq_html(faq_en, "Questions")}
  <h2 id="sources">Sources</h2>
  <p class="src">{H(all_mrt_attr)} Data file: <a href="/explore/data/mrt-lines.json">mrt-lines.json</a>.</p>
  <section id="zh" class="lang" lang="zh-Hans">
  <p class="eyebrow">中文</p>
  <h2 style="margin-top:6px">新加坡地铁怎么玩 ④ {H(l["name_zh"])}</h2>
  <p class="lead dark">挑了 {len(l["stations"])} 个站：出哪个口、附近吃什么玩什么。推荐出口是离第一个推荐地点最近的 LTA 出口；距离是直线距离。</p>
  {"".join(station_block(l, s, True, colours) for s in l["stations"])}
  <h3>顺路组合 · 半天到一天</h3>{combos(True)}
  {faq_html(faq_zh, "常见问题")}
  {badge(True, bus=True)}
  </section>
  <h2>Other lines · 其他线路</h2><div class="cards">{related}</div>
  <div class="cards" style="margin-top:16px">{card("/explore/itineraries/", "Routes", "Singapore itineraries · 路线图", "1 day, 3D2N, Mandai with kids, rainy day.")}{card("/explore/whats-on/", "This month", "What's on in Singapore · 本月活动", "Organiser-confirmed events with dates and the nearest MRT.")}</div>"""
    body = body.replace("新加坡地铁怎么玩 ④", f"新加坡地铁怎么玩 {'①②③④⑤⑥'[n - 1]}")
    ld = [{"@context": "https://schema.org", "@type": "ItemList", "name": f'{l["name_en"]}: stations worth getting off at', "url": url, "numberOfItems": len(l["stations"]),
           "itemListElement": [{"@type": "ListItem", "position": k + 1, "item": {
               "@type": "TrainStation", "name": f'{s["name_en"]} MRT station', "alternateName": s["name_zh"], "identifier": s["codes"],
               "geo": {"@type": "GeoCoordinates", "latitude": s["lat"], "longitude": s["lng"]}, "address": {"@type": "PostalAddress", "addressCountry": "SG"},
               "description": (f'Exit {s["best_exit"]}: ' if s.get("best_exit") else "") + ", ".join(clean_pick(p["name"]) for p in s["picks"])}} for k, s in enumerate(l["stations"])]},
          faq_ld(faq_en + faq_zh)]
    return shell(lang="en-SG", url=url, title=title, desc=desc, og=og, body=body, ld=ld, updated=built,
                 crumbs=[("GoSG Explore", "/explore/"), ("MRT lines", "/explore/mrt/"), (l["name_en"], f"/explore/mrt/{LINE_SLUG[l['id']]}/")])


def mrt_index(m):
    url = SITE + "explore/mrt/"
    L = m["lines"]
    og = SITE + poster("mrt-1-EW-0", "jpg").lstrip("/")
    title = "Singapore MRT: where to get off, line by line | 新加坡地铁怎么玩"
    desc = "6 MRT lines, 9–10 stations each: the exit to take and 3–4 places near every station (parks, hawker food, malls, museums), plus combos. 新加坡地铁沿线怎么玩。"
    cards = "".join(card(line_url(l), f'Line {LINE_NUM[l["id"]]} · {len(l["stations"])} stations', l["name_en"], " · ".join(s["name_en"] for s in l["stations"][:5]) + " …", poster(f'mrt-{LINE_NUM[l["id"]]}-{l["id"]}-0')) for l in L)
    cards_zh = "".join(card(line_url(l), f'{len(l["stations"])} 站', l["name_zh"], "、".join(s["name_zh"] for s in l["stations"][:5]) + " …") for l in L)
    total = sum(len(l["stations"]) for l in L)
    faq_en = [("Which MRT line is best for sightseeing in Singapore?", "There isn't one line for everything. The Downtown Line links Chinatown, the Bayfront and Bugis; the Circle Line runs from the Esplanade to the Botanic Gardens and HarbourFront; the North East Line goes from HarbourFront (for Sentosa) through Chinatown, Clarke Quay and Little India. Each line page lists the stops."),
              ("Where do the recommended exits come from?", "They are the LTA exit nearest the first place we recommend at that station, from the LTA MRT Station Exit dataset on data.gov.sg. Two stations use an exit named on an official page instead (Bayfront Exit B, Gardens by the Bay Exit 1)."),
              ("How do I see first and last trains?", "GoSG Bus has every MRT station's exits and first and last trains, free. Singapore App Store only.")]
    faq_zh = [("新加坡哪条地铁线最适合观光？", "没有哪一条包办全部。滨海市区线串起牛车水、海湾舫和武吉士；环线从滨海中心到植物园和港湾；东北线从港湾（去圣淘沙）经牛车水、克拉码头到小印度。每条线的页面列了站点。"),
              ("推荐出口怎么来的？", "离该站第一个推荐地点最近的 LTA 出口（data.gov.sg 的 MRT Station Exit 数据）。海湾舫 B 出口和滨海湾花园 1 出口按官方页面。")]
    body = f"""  <p class="eyebrow">How to play the MRT</p>
  <h1 class="ph1">Singapore MRT: where to get off</h1>
  <p class="lead dark">{len(L)} lines, {total} stations: the exit to take and 3–4 places within a walk of each, from our own open-data sets. English first, 中文在后。</p>
  <p class="meta">GoSG Explore × GoSG Bus · data {m["built"]}</p>
  <div class="cards">{cards}</div>
  {badge(False, bus=True)}
  {faq_html(faq_en, "Questions")}
  <p class="src">{H(m["attribution"])}</p>
  <section id="zh" class="lang" lang="zh-Hans"><p class="eyebrow">中文</p><h2 style="margin-top:6px">新加坡地铁怎么玩</h2>
  <p class="lead dark">{len(L)} 条线、{total} 个站：出哪个口、附近吃什么玩什么，全部从 LTA 出口数据和开放数据算出来。</p>
  <div class="cards">{cards_zh}</div>{faq_html(faq_zh, "常见问题")}{badge(True, bus=True)}</section>
  <h2>More · 更多</h2><div class="cards">{card("/explore/itineraries/", "Routes", "Singapore itineraries · 路线图", "1 day, 3D2N, Mandai with kids, rainy day.")}{card("/explore/whats-on/", "This month", "What's on in Singapore · 本月活动", "Organiser-confirmed events with dates and the nearest MRT.")}{card("/bus/", "App", "GoSG Bus", "Live bus arrivals, MRT exits, first and last trains.")}</div>"""
    ld = [{"@context": "https://schema.org", "@type": "ItemList", "name": "Singapore MRT lines: where to get off", "url": url, "numberOfItems": len(L),
           "itemListElement": [{"@type": "ListItem", "position": k + 1, "url": line_url(l), "name": l["name_en"]} for k, l in enumerate(L)]}, faq_ld(faq_en + faq_zh)]
    return shell(lang="en-SG", url=url, title=title, desc=desc, og=og, body=body, ld=ld, updated=m["built"],
                 crumbs=[("GoSG Explore", "/explore/"), ("MRT lines", "/explore/mrt/")])


# ----------------------------------------------------------------------------------------------- sync + build
def compress(src, dst_webp, dst_jpg, limit=300 * 1024):
    from PIL import Image
    im = Image.open(src).convert("RGB")
    for q in (82, 76, 70, 64, 58):
        im.save(dst_webp, "WEBP", quality=q, method=6)
        if dst_webp.stat().st_size <= limit:
            break
    j = im
    for q in (84, 78, 72, 66, 60):
        j.save(dst_jpg, "JPEG", quality=q, optimize=True, progressive=True)
        if dst_jpg.stat().st_size <= limit:
            break
        if q == 66:
            j = im.resize((900, 1200), Image.LANCZOS)
    assert dst_webp.stat().st_size <= limit and dst_jpg.stat().st_size <= limit, src
    return dst_webp.stat().st_size // 1024, dst_jpg.stat().st_size // 1024


def sync():
    DATA.mkdir(parents=True, exist_ok=True)
    POSTERS.mkdir(parents=True, exist_ok=True)
    for name in ("itineraries.json", "mrt-lines.json"):
        shutil.copyfile(SRC / name, DATA / name)
        print("copied", name)
    months = sorted(SRC.glob("events-*.json"))
    for p in months:
        shutil.copyfile(p, DATA / p.name)
        print("copied", p.name)
    shutil.copyfile(months[-1], DATA / "events.json")
    print("events.json =", months[-1].name)
    pngs = sorted(SRC.glob("posters/*.png")) + sorted(SRC.glob("posters/mrt/*.png"))
    for p in pngs:
        w, j = compress(p, POSTERS / (p.stem + ".webp"), POSTERS / (p.stem + ".jpg"))
        print(f"{p.stem}: webp {w} KB, jpg {j} KB")


all_itins_attr = all_mrt_attr = ""


def build():
    global all_itins_attr, all_mrt_attr
    it, m = load("itineraries.json"), load("mrt-lines.json")
    all_itins_attr, all_mrt_attr = it.get("attribution", ""), m.get("attribution", "")
    write("explore/content.css", CSS.strip() + "\n")
    for i in it["itineraries"]:
        write(f"explore/itineraries/{i['id']}/index.html", itin_page(i, it["itineraries"]))
    write("explore/itineraries/index.html", itin_index(it))
    months = sorted(p.stem.replace("events-", "") for p in DATA.glob("events-*.json"))
    current = months[-1]
    for mo in months:
        ev = load(f"events-{mo}.json")
        page, _ = events_page(ev, months, current)
        write(f"explore/whats-on/{mo}/index.html", page)  # the current month's folder canonicalises to /explore/whats-on/
        if mo == current:
            write("explore/whats-on/index.html", page)
    for l in m["lines"]:
        write(f"explore/mrt/{LINE_SLUG[l['id']]}/index.html", line_page(l, m["lines"], m["built"]))
    write("explore/mrt/index.html", mrt_index(m))
    urls = [f"{SITE}explore/itineraries/"] + [itin_url(i) for i in it["itineraries"]] + [f"{SITE}explore/whats-on/"] + \
           [f"{SITE}explore/whats-on/{mo}/" for mo in months if mo != current] + [f"{SITE}explore/mrt/"] + [line_url(l) for l in m["lines"]]
    (ROOT / "explore" / "data" / "urls.txt").write_text("\n".join(urls) + "\n")
    print(len(urls), "URLs →", "explore/data/urls.txt")


if __name__ == "__main__":
    if sys.argv[1:] == ["sync"]:
        sync()
    else:
        build()
    import subprocess; subprocess.run([sys.executable, __file__.rsplit("/", 1)[0] + "/adsense.py"], check=False)  # AdSense in every page
