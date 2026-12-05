"""Magazine-style homepage body for gosgapps.com (Dec 2026 redesign, modelled on app-news sites such as appgefahren.de):
a lead story, a feed of guides and news from our own pages, an "Recommended apps" chart in the side rail and a directory of every app.
Called from tools/home.py; edit STORIES here when a new guide or page goes live (newest first)."""
import os, re, subprocess
from datetime import datetime
from html import escape
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# (tag, title, blurb, url, image, date) — newest first; the first one is the lead story.
STORIES = [
    ("Then and now", "63 famous places, then and now",
     "666 dated old photos of the Tower of London, the Eiffel Tower, Times Square and 60 more, beside the story of each place.",
     "oldground/places/", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/Tower_Bridge_III._%28open%29_London_England.jpg/960px-Tower_Bridge_III._%28open%29_London_England.jpg", "5 Dec 2026"),
    ("What's on", "What's on in Singapore this December",
     "15 events for December 2026: Christmas light-ups, markets, countdown shows and school-holiday days out.",
     "explore/whats-on/", "explore/img/posters/events-2026-12-0-cover.jpg", "1 Dec 2026"),
    ("Web tool", "Osiris: the whole world live on one globe",
     "Flights, ships, earthquakes, wildfires, satellites and public traffic cameras in one view. Free, open source, no sign-up.",
     "https://osiris-bestappsclub.vercel.app/", "osiris/icon.jpg", "5 Dec 2026"),
    ("Web tool", "Worldpeek: land on a random street anywhere",
     "Press Go for a 360° street view from 150+ cities, then guess where you are.",
     "worldpeek/", "worldpeek/icon.jpg", "4 Dec 2026"),
    ("Itineraries", "Singapore in 1 day, 3D2N, with kids or in the rain",
     "Ready-made routes with MRT stops, opening hours and what to skip.",
     "explore/itineraries/", "explore/img/posters/itinerary-first-time-3d2n.jpg", "30 Nov 2026"),
    ("MRT", "Where to get off, line by line",
     "Every MRT line with the stations worth stopping at and the exit to use.",
     "explore/mrt/", "explore/img/posters/mrt-1-EW-0.jpg", "29 Nov 2026"),
    ("Holidays", "Singapore long weekends in 2027",
     "Every long weekend next year and the leave days that stretch them.",
     "holiday/long-weekends-2027.html", "holiday/img/icon.jpg", "28 Nov 2026"),
    ("School", "PSLE cut-off points for every secondary school",
     "Enter your child's four ALs and see which schools are safe, likely or a reach, nearest first.",
     "psle/", "psle/og.png", "27 Nov 2026"),
    ("HDB", "Today in your HDB town",
     "Weather, PSI, hawker closures, dengue clusters and MRT status for all 27 towns, from official data.",
     "neighbour/#towns", "neighbour/img/og-card.jpg", "26 Nov 2026"),
    ("Bus", "Live bus arrival times for any stop",
     "Type a stop number and see the next buses, straight from LTA. No app needed.",
     "bus/bus-times.html", "bus/img/og-card.jpg", "26 Nov 2026"),
    ("Days out", "Free places and rainy-day ideas for families",
     "Pulau Ubin, Zoo or Night Safari, free days out and indoor plans for wet weekends.",
     "explore/guides/", "explore/img/og-card.jpg", "25 Nov 2026"),
    ("Running", "Turn a GPX run into a 3D city flyover",
     "Drop in a run from your watch and get a video of your route over the city.",
     "run/", "run/og.jpg", "24 Nov 2026"),
]

CSS = """
:root{--bg:#f4f6f5;--card:#fff;--ink:#121a16;--sub:#5b6760;--line:#e2e8e4;--green:#16a34a;--deep:#0b5d2b;--tag:#e8f6ed}
@media (prefers-color-scheme:dark){:root{--bg:#0b120e;--card:#141d18;--ink:#eef5f0;--sub:#9db0a4;--line:#223128;--green:#3ddc7a;--deep:#9ef0bd;--tag:#173323}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
a{color:inherit}
.top{background:#0f7a39;color:#fff;position:sticky;top:0;z-index:5}
.top .in{max-width:1160px;margin:0 auto;padding:0 16px;display:flex;align-items:center;gap:18px;height:58px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;font-weight:800;font-size:19px;letter-spacing:-.3px}
.brand img{width:34px;height:34px;border-radius:9px}
.brand small{font-weight:600;opacity:.75;font-size:13px}
.nav{display:flex;gap:4px;margin-left:auto;overflow-x:auto;scrollbar-width:none}
.nav a{color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:7px 11px;border-radius:999px;white-space:nowrap}
.nav a:hover{background:rgba(255,255,255,.16)}
.page{max-width:1160px;margin:0 auto;padding:18px 16px 0;display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:24px}
.tag{display:inline-block;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--deep);background:var(--tag);padding:3px 8px;border-radius:6px}
.date{font-size:13px;color:var(--sub);margin-left:8px}
.lead{display:block;position:relative;border-radius:20px;overflow:hidden;text-decoration:none;background:#0b2a17;aspect-ratio:1200/630}
.lead img{width:100%;height:100%;object-fit:cover;display:block;opacity:.88}
.lead .cap{position:absolute;left:0;right:0;bottom:0;padding:60px 24px 22px;background:linear-gradient(transparent,rgba(0,0,0,.82));color:#fff}
.lead .tag{background:#16a34a;color:#fff}
.lead h1{margin:8px 0 6px;font-size:32px;line-height:1.12;letter-spacing:-.5px}
.lead p{margin:0;opacity:.92;max-width:640px}
.sec{display:flex;align-items:baseline;justify-content:space-between;margin:28px 0 12px;border-bottom:3px solid var(--green);padding-bottom:6px}
.sec h2{margin:0;font-size:20px;letter-spacing:-.2px}
.sec a{font-size:14px;font-weight:600;color:var(--green);text-decoration:none}
.feed{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.story{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;text-decoration:none}
.story .ph{aspect-ratio:16/9;background:var(--tag);overflow:hidden;display:flex;align-items:center;justify-content:center}
.story .ph img{width:100%;height:100%;object-fit:cover;object-position:top}
.story .ph img.ic{width:96px;height:96px;border-radius:22px;object-fit:cover;box-shadow:0 6px 20px rgba(0,0,0,.15)}
.story .tx{padding:14px 16px 16px}
.story h3{margin:8px 0 6px;font-size:18px;line-height:1.25;letter-spacing:-.2px}
.story p{margin:0;color:var(--sub);font-size:15px}
.story:hover h3{text-decoration:underline}
aside .box{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin-bottom:18px}
aside h2{margin:0 0 10px;font-size:17px}
.chart{list-style:none;margin:0;padding:0;counter-reset:n}
.chart li{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line);counter-increment:n}
.chart li:first-child{border-top:0}
.chart li::before{content:counter(n);width:18px;font-weight:800;color:var(--sub);font-size:14px;text-align:center}
.chart img{width:44px;height:44px;border-radius:11px;flex:none}
.chart .nm{flex:1;min-width:0}
.chart .nm a{font-weight:700;text-decoration:none;font-size:15px}
.chart .nm span{display:block;font-size:13px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pill{font-size:13px;font-weight:700;text-decoration:none;padding:5px 12px;border-radius:999px;background:var(--tag);color:var(--deep);white-space:nowrap}
.about p{margin:0 0 8px;color:var(--sub);font-size:15px}
.dir{max-width:1160px;margin:0 auto;padding:0 16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.tile{display:flex;gap:12px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px}
.tile img{width:56px;height:56px;border-radius:13px;flex:none}
.tile .nm{flex:1;min-width:0}
.tile b a{text-decoration:none}
.tile span{display:block;font-size:13px;color:var(--sub);line-height:1.35}
.tile .links{font-size:12px;margin-top:3px}
.tile .links a{color:var(--sub)}
footer{max-width:1160px;margin:30px auto 0;padding:22px 16px 40px;color:var(--sub);font-size:14px;border-top:1px solid var(--line)}
@media (max-width:900px){.page{grid-template-columns:1fr}.lead h1{font-size:25px}.lead{aspect-ratio:4/3}}
@media (max-width:560px){.feed{grid-template-columns:1fr}.brand small{display:none}.lead h1{font-size:22px}.lead .cap{padding:40px 16px 16px}}
"""


def _img(src, alt, cls=""):
    c = f' class="{cls}"' if cls else ""
    return f'<img src="{src}" alt="{escape(alt)}"{c} loading="lazy">'


def story(s, lead=False):
    tag, title, blurb, url, img, date = s
    icon = img.endswith("icon.jpg")
    if lead:
        return (f'<a class="lead" href="{url}">{_img(img, title)}<div class="cap"><span class="tag">{tag}</span>'
                f'<span class="date" style="color:#dfe">{date}</span><h1>{escape(title)}</h1><p>{escape(blurb)}</p></div></a>')
    return (f'<a class="story" href="{url}"><div class="ph">{_img(img, title, "ic" if icon else "")}</div>'
            f'<div class="tx"><span class="tag">{tag}</span><span class="date">{date}</span><h3>{escape(title)}</h3>'
            f'<p>{escape(blurb)}</p></div></a>')


def chart_row(t):
    return (f'<li>{_img(t["icon"], t["name"] + " icon")}<div class="nm"><a href="{t["page"]}">{t["name"]}</a>'
            f'<span>{t["kicker"]}</span></div><a class="pill" href="{t["store"]}">{t.get("cta", "Get")}</a></li>')


def tile(t):
    extra = "".join(f' · <a href="{h}">{n}</a>' for n, h in t.get("links", []))
    return (f'<div class="tile">{_img(t["icon"], t["name"] + " icon")}<div class="nm"><b><a href="{t["page"]}">{t["name"]}</a></b>'
            f'<span>{t["line"]}</span><div class="links"><a href="{t["store"]}">{t.get("cta", "App Store")}</a>{extra}</div></div></div>')


def dated():
    """Stories with the date their page last changed in git (external URLs use their icon folder), newest first."""
    out = []
    for tag, title, blurb, url, img, _ in STORIES:
        path = url if not url.startswith("http") else img.split("/")[0]
        path = "oldground/places" if url.startswith("oldground/places") else path
        path = re.sub(r"#.*", "", path).rstrip("/") or "."
        ts = subprocess.run(["git", "log", "-1", "--format=%ct", "--", path], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        t = int(ts) if ts else 0
        out.append((t, (tag, title, blurb, url, img, datetime.fromtimestamp(t).strftime("%-d %b %Y") if t else "")))
    out.sort(key=lambda x: -x[0])  # stable: list order breaks ties
    return [s for _, s in out]


def body(groups, chart):
    """groups: [(id, heading, [tile dicts])]; chart: [tile dicts] for the side rail."""
    st = dated()
    lead, rest = st[0], st[1:]
    nav = "".join(f'<a href="#{gid}">{h}</a>' for gid, h, _ in groups)
    dirs = "".join(f'<div class="sec" id="{gid}"><h2>{h}</h2></div><div class="grid">{"".join(tile(t) for t in ts)}</div>'
                   for gid, h, ts in groups)
    return f"""<header class="top"><div class="in"><a class="brand" href="/"><img src="img/gosgapps-180.png" alt="">gosgapps.com <small>Singapore &amp; iPhone apps</small></a>
<nav class="nav"><a href="#latest">Latest</a>{nav}</nav></div></header>
<div class="page">
<main>
{story(lead, lead=True)}
<div class="sec" id="latest"><h2>Latest guides &amp; news</h2><a href="explore/guides/">All guides →</a></div>
<div class="feed">
{chr(10).join(story(s) for s in rest)}
</div>
</main>
<aside>
<div class="box"><h2>Recommended apps</h2><ol class="chart">{"".join(chart_row(t) for t in chart)}</ol></div>
<div class="box about"><h2>About gosgapps.com</h2><p>Apps and free guides for living in and visiting Singapore, plus everyday iPhone apps, made by Best Apps Club, an independent developer in Singapore.</p><p>No accounts, fair prices, and your data stays on your phone. Ideas or questions: <a href="mailto:bestappsclub@gmail.com">bestappsclub@gmail.com</a>.</p></div>
</aside>
</div>
<section class="dir">
{dirs}
</section>
<footer>gosgapps.com · Made in Singapore by Best Apps Club · <a href="mailto:bestappsclub@gmail.com">bestappsclub@gmail.com</a> · <a href="privacy/">Website privacy policy</a> · <a href="llms.txt">llms.txt</a></footer>
"""
