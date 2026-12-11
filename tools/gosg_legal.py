#!/usr/bin/env python3
"""Support / privacy / terms pages for GoSG apps under gosgapps.com/<app>/ (GoSG brand system, 2026-12-03).

Writes only pages that the GoSG family was missing: map/{privacy,support,terms}.html,
neighbour/{privacy,support,terms}.html, holiday/terms.html and gosgrun/{privacy,support,terms}.html (GoSG Run, 2026-12-03;
its web folder is /gosgrun/ because /run/ is the browser 3D run-replay tool). Bus and Explore already have all three;
Holiday's privacy and support pages are hand-written and left alone.
The old URLs on bestappsclub.github.io/application/<old>/ stay up (separate repo) so live builds keep working.
Run twice: output must not change.
"""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EULA = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
MAIL = '<a href="mailto:bestappsclub@gmail.com">bestappsclub@gmail.com</a>'
GUIDE = "https://stoopside-api.bestappsclub.workers.dev/guidelines.html"

# Accent per app = the app's text-safe accent token from shared/gosg-ui (light, dark).
APPS = {
    "map": dict(name="GoSG Map", store="GoSG Map: HDB Block Finder", icon="img/icon.jpg", accent=("#006B9E", "#4FB3E8"),
                bg=("#F3F8FB", "#0E1418"), platforms="iPhone and iPad"),
    "neighbour": dict(name="GoSG Neighbour", store="GoSG Neighbour: HDB Town Today", icon="img/icon.jpg",
                      accent=("#B35410", "#FA9E54"), bg=("#FFF9F1", "#12110F"), platforms="iPhone"),
    "gosgrun": dict(name="GoSG Run", store="GoSG Run: IPPT & SG Routes", icon="img/icon.jpg", accent=("#15803D", "#3DDC7A"),
                    bg=("#F3FAF5", "#0C1510"), platforms="iPhone and iPad"),
    "holiday": dict(name="GoSG Holiday", store="GoSG Holiday", icon="img/icon.jpg", accent=("#C8202B", "#FF7A7F"),
                    bg=("#FBF7F2", "#121110"), platforms="iPhone, iPad and Android"),
    "guide": dict(name="GoSG Guide", store="GoSG Guide: Singapore Travel", icon="img/icon.jpg", accent=("#C2410C", "#FB923C"),
                  bg=("#FFF8F3", "#14100D"), platforms="iPhone"),
}

KIND = {"privacy": "Privacy Policy", "support": "Support", "terms": "Terms of Use"}


def page(slug, kind, updated, body, desc):
    a = APPS[slug]
    title = f"{KIND[kind]} – {a['name']}"
    (al, ad), (bl, bd) = a["accent"], a["bg"]
    links = " · ".join(f'<a href="{k}.html">{v}</a>' for k, v in [("support", "Support"), ("privacy", "Privacy"), ("terms", "Terms")])
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="https://gosgapps.com/{slug}/{kind}.html">
<link rel="icon" href="{a['icon']}"><meta name="robots" content="index,follow">
<style>
:root{{--bg:{bl};--text:#1d1b19;--sub:#5f6368;--brand:{al}}}
@media (prefers-color-scheme:dark){{:root{{--bg:{bd};--text:#f3efe9;--sub:#a8a29a;--brand:{ad}}}}}
body{{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}}
main{{max-width:720px;margin:0 auto;padding:40px 16px 60px}}a{{color:var(--brand)}}h1{{font-size:32px;margin:0 0 6px}}h2{{font-size:21px;margin:30px 0 8px}}
.muted{{color:var(--sub);font-size:15px}}
header{{display:flex;align-items:center;gap:10px;margin-bottom:28px}}header img{{width:36px;height:36px;border-radius:9px}}header a{{text-decoration:none;color:var(--text);font-weight:700}}
</style>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-153BDPCC9N"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag('js',new Date());gtag('config','G-153BDPCC9N',{{allow_google_signals:false,allow_ad_personalization_signals:false}});</script>
</head>
<body><main>
<header><img src="{a['icon']}" alt=""><a href="./">{a['name']}</a></header>
<h1>{KIND[kind]}</h1>
<p class="muted">{a['store']} · {a['platforms']} · Last updated {updated}</p>
{body.strip()}
<p class="muted" style="margin-top:40px"><a href="./">{a['name']}</a> · {links} · <a href="/">All GoSG apps</a> · © 2026 Best Apps Club</p>
</main></body></html>
"""


PAGES = {}

# ------------------------------------------------------------------ GoSG Map (formerly Lorong)
PAGES[("map", "privacy")] = ("11 December 2026", "Privacy policy for GoSG Map: HDB Block Finder (formerly Lorong). Your location stays on your iPhone; no account, no tracking, no ads.", f"""
<p>GoSG Map: HDB Block Finder (formerly Lorong) is made by Best Apps Club. It finds HDB blocks, car parks and places to go in Singapore, and works as an offline map for Singapore and the rest of the world. In short: <b>search and routing run on your iPhone, and your location never leaves it.</b> There is no account, no tracking and no ads. The app sends only anonymous crash, performance and feature-usage diagnostics, described below.</p>
<p>GoSG Map is an independent app. It is not affiliated with, endorsed by or connected to HDB or any government agency.</p>
<h2>Location</h2>
<p>If you allow it, GoSG Map reads your location to show the blue dot, start routes from where you are and guide you turn by turn. During navigation it can keep reading your location in the background so voice directions continue with the screen off; iOS shows the location indicator while it does. Your location is used only on the device, at that moment. It is not stored in a history, not uploaded and not shared.</p>
<h2>Apple Health and replay videos</h2>
<p>"Replay in 3D" can show a walk, run, ride or hike as a 3D flyover. If you tap <b>Connect Apple Health</b>, iOS asks whether GoSG Map may <b>read</b> your workouts and workout routes. GoSG Map only reads them, and only while the Replay screen is open: it lists your walks, runs, rides and hikes (type, date, distance, duration) and, when you pick one, reads its GPS route to draw it. GoSG Map never writes to Apple Health.</p>
<p>Your Health data is processed only on your iPhone. It is not stored by GoSG Map, not uploaded, not shared, and not used for advertising or analytics. You can turn access off at any time in Settings › Health › Data Access &amp; Devices › GoSG Map. The same applies to GPX files you import: the file is read on your iPhone and not kept.</p>
<p>The 3D map in the replay and in videos comes from Apple Maps, so iOS downloads map imagery for the area being shown, as with any Apple map. Your route itself is not sent. Videos you make are created on your iPhone and saved only where you choose: your Photos library (iOS asks for add-only permission; GoSG Map can't see your other photos) or the app you share them to.</p>
<p>The feature-usage analytics described below record only that the Replay screen or a video export was used (for example "replay_open" or "replay_export_done", with the workout type and video shape). They never include Health data, routes, distances, times or locations.</p>
<h2>Information we collect</h2>
<p>We do not collect any personal information. Saved places, delivery runs, settings and your own block notes (for example lift lobby or letter-box notes and drop-off pins) are stored only on your device and are deleted when you delete the app. They leave the device only if you choose to share them.</p>
<p>HDB block, car park, school and place data from data.gov.sg is included in the app, together with Singapore and a world overview map, and works fully offline. The app goes online only for these things:</p>
<ul>
<li><b>Live car park availability:</b> the island-wide HDB car park availability list from data.gov.sg, when you open a block or car park (at most once a minute). The request is the same for everyone and contains no location and no personal data.</li>
<li><b>Weather:</b> the island-wide NEA 2-hour forecast from data.gov.sg, for the rainy-day idea card. It contains no location and no personal data.</li>
<li><b>Maps and search:</b> when you download an offline area or load map areas you have not downloaded (tiles from OpenFreeMap, built from OpenStreetMap data), show Satellite or Hybrid imagery or Apple Look Around, or use the optional online search and directions from Apple Maps. These requests contain the map area being viewed or the text you searched, never your account or identity.</li>
</ul>
<p>We do not run any server of our own for GoSG Map. Apart from the anonymous diagnostics and feature-usage counts described below, nothing you do in the app is sent to us.</p>
<h2>Crash and performance diagnostics</h2>
<p>Starting with its next app update (after 3 December 2026), GoSG Map uses New Relic to receive crash reports and performance data (for example app launch time, network request timing and errors, device model and iOS version). This data is not linked to your identity, is not used for tracking or advertising, and is used only to find and fix problems in the app.</p>
<h2>Feature usage analytics</h2>
<p>Starting with its next app update, GoSG Map also sends New Relic anonymous counts of which features are used (for example that a search was made, a block card was opened, navigation was started or the Plus screen was shown). These events never include search text, locations, addresses, notes or any other personal data. They are not linked to your identity and are not used for tracking or advertising; we use them only to see which features help people and what to improve.</p>
<p>From version 1.8, the same anonymous feature-usage events are also sent to Mixpanel, with a random install ID created by the app (not your Apple ID, name, phone number or advertising identifier), the app version, iOS version, device model, your phone's language and region settings, and the app language. Mixpanel works out an approximate city and country from the connection's IP address; the IP address itself is not stored. We use this only to understand, for example, how many people use the app in Chinese or Malay, so we know which translations to improve. It is not used for tracking or advertising and is not combined with data from other companies. Deleting the app removes the install ID.</p>
<h2>Purchases</h2>
<p>GoSG Map Plus is an optional subscription handled by Apple. We do not receive your payment details; the app only asks StoreKit whether Plus is active.</p>
<h2>Exporting</h2>
<p>GPX export creates a file on your device and hands it to the iOS share sheet. Nothing is sent unless you choose where it goes.</p>
<h2>Map data</h2>
<p>Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, available under the Open Database License; map rendering by Protomaps and MapLibre. Block, car park, weather and place information from HDB, LTA, NEA, NParks, NHB, STB, NLB, PA, SportSG, MOE and MOH, accessed from data.gov.sg and made available under the terms of the <a href="https://data.gov.sg/open-data-licence">Singapore Open Data Licence version 1.0</a>.</p>
<h2>This website</h2>
<p>This website (not the app) uses Google Analytics to count visits, with advertising features and Google signals turned off.</p>
<h2>Changes and contact</h2>
<p>If this policy changes, the new version will be posted here with a new date. Questions: {MAIL}.</p>
<p class="muted">The previous address of this policy, bestappsclub.github.io/application/lorong/privacy.html, still works.</p>
""")

PAGES[("map", "support")] = ("3 December 2026", "Help for GoSG Map: HDB Block Finder: postal code search, car parks, delivery runs, offline maps, GoSG Map Plus and contact.", f"""
<p>Need help or have an idea? Email {MAIL} and we'll get back to you. In the app, the questions below are also under Settings.</p>
<h2>How do I find a block?</h2>
<p>Type the 6-digit postal code (for example 560406) or the block and street, like “Blk 406 AMK Ave 10”. Short forms such as AMK, CCK and TPY work. The map flies to the block and opens its card.</p>
<h2>Do I need internet?</h2>
<p>No for the block finder, search and directions: Singapore is built into the app. Live car park lots, the weather card, Satellite imagery and Look Around need internet.</p>
<h2>Why are there no lift lobbies or letter boxes?</h2>
<p>They aren't in any public data, so the app never guesses. Add your own notes on a block; they stay on your phone unless you share them.</p>
<h2>What does GoSG Map Plus add?</h2>
<p>Delivery runs over 6 stops, unlimited downloaded areas and saved places, and GPX export. The block finder, search and navigation stay free. Prices are shown in the app from the App Store. Restore a purchase under Settings → GoSG Map Plus → Restore. Manage or cancel in the iPhone Settings app → your name → Subscriptions.</p>
<h2>What happened to Lorong?</h2>
<p>It's the same app, renamed GoSG Map in version 1.3 when the HDB block finder was added. Offline maps of Singapore and 60+ cities are still there.</p>
<h2>Is it an official HDB app?</h2>
<p>No. GoSG Map is independent and not affiliated with HDB or any government agency. Data: data.gov.sg (Singapore Open Data Licence v1.0) and © OpenStreetMap contributors.</p>
""")

PAGES[("map", "terms")] = ("3 December 2026", "Terms of use for GoSG Map: HDB Block Finder, including the optional GoSG Map Plus subscription.", f"""
<p>GoSG Map is made by Best Apps Club. By using the app you agree to Apple's standard <a href="{EULA}">Licensed Application End User License Agreement</a> and to these terms.</p>
<h2>GoSG Map Plus</h2>
<p>GoSG Map Plus is an optional auto-renewing subscription, monthly or yearly. The price for your country is shown in the app before you buy. Payment is charged to your Apple Account when you confirm. It renews automatically unless you turn off auto-renew at least 24 hours before the end of the current period. If a free trial is offered and you're eligible, the app says so before you start; any unused part of a trial ends when you buy. Manage or cancel in Settings → your name → Subscriptions. Refunds are handled by Apple.</p>
<h2>Using the map</h2>
<p>Directions, car park lots, remaining lease, resale prices and school distances are estimates from open data and may be out of date or wrong. Always follow road signs, traffic rules and official sources (HDB, MOE, OneMap) for decisions that matter. Don't handle your phone while driving.</p>
<h2>No warranty</h2>
<p>The app is provided “as is”. We do our best to keep it accurate and working, but we cannot guarantee it will be free of errors or always available.</p>
<h2>Contact</h2>
<p>Questions? Email {MAIL}.</p>
""")

# ------------------------------------------------------------------ GoSG Neighbour (formerly Stoopside)
PAGES[("neighbour", "privacy")] = ("3 December 2026 (app version 1.2)", "Privacy policy for GoSG Neighbour: anonymous HDB town app. No name, phone or email; what is stored, location checks, alerts and deleting your account.", f"""
<p>GoSG Neighbour (called Stoopside before November 2026) is an anonymous neighbourhood app for Singapore's HDB towns, made by Best Apps Club. You don't give us a name, phone number or email address, and there are no ads and no tracking. From its next update, the app also sends anonymous crash and performance diagnostics, described below.</p>
<h2>Your account</h2>
<p>The app creates a random account ID and secret on your iPhone and keeps them in the Keychain. Our server stores the ID, a hash of the secret, your birth year (to keep under-13s out and under-16s out of the marketplace), your accepted community guidelines and which towns and circles you joined.</p>
<h2>Sign in with Apple (optional)</h2>
<p>You can save your account with Apple so a new phone gets it back. We ask Apple for no name and no email. Our server verifies Apple's sign-in token and stores only a one-way keyed hash of your Apple user ID, linked to your account. Signing in on a new phone issues a new secret and signs the old phone out. You can skip this; the app works without it.</p>
<h2>What you post</h2>
<p>Posts, comments, photos you attach, polls, listings, votes, thanks and reports are stored on our server (Cloudflare D1 and R2) so neighbours can see them. They appear under a random alias, never your name. Phone numbers and NRIC numbers in posts are masked automatically.</p>
<h2>Recommended services</h2>
<p>If you recommend a tradesperson (for example a plumber or tutor), we store your recommendation, ratings and note, and the business name, category and phone number you enter. The phone number is shown only to members of that town. Anyone can tap “This is my number” to report or hide a number that is theirs.</p>
<h2>Location</h2>
<p>To find your nearest town, the app compares your location with town centres on your iPhone; it is not sent. To verify you live in a town, the app sends your current location once per check-in. The server only compares it with the town's area and keeps the date of the check, never the location itself.</p>
<h2>Notifications</h2>
<p>If you turn on alerts, we store your device's push token with your home town and the alert choices you made (MRT lines, hawker centres, dengue, replies, quiet hours), only to send those alerts through Apple Push Notification service. Turning alerts off or deleting your account removes them.</p>
<h2>Public data</h2>
<p>The daily town brief uses public data from NEA (via data.gov.sg), LTA DataMall and news headlines from publishers' public feeds. Fetching it sends nothing about you to those sources.</p>
<h2>Crash and performance diagnostics</h2>
<p>Starting with its next app update (after 3 December 2026), GoSG Neighbour uses New Relic to receive crash reports and performance data (for example app launch time, network request timing and errors, device model and iOS version). This data is not linked to your identity, is not used for tracking or advertising, and is used only to find and fix problems in the app.</p>
<h2>Safety and moderation</h2>
<p>We use reports, automatic filters for harmful terms, blocking and a manual review queue (reports are reviewed within 24 hours). Content that breaks the <a href="{GUIDE}">community guidelines</a> is removed, and accounts can be suspended. We may disclose information when Singapore law requires it.</p>
<h2>Deleting your data</h2>
<p>Me → Delete account permanently deletes your account, everything you posted, your photos, your push tokens and the Apple sign-in link.</p>
<h2>Children</h2>
<p>GoSG Neighbour is for ages 13 and up. Under-13s can't create an account.</p>
<h2>This website</h2>
<p>This website (not the app) uses Google Analytics to count visits, with advertising features and Google signals turned off. Neighbour posts are never published on this website.</p>
<h2>Changes and contact</h2>
<p>If this policy changes, the new version will be posted here with a new date. Questions or reports: {MAIL}.</p>
<p class="muted">The previous address of this policy, bestappsclub.github.io/application/stoopside/privacy.html, still works.</p>
""")

PAGES[("neighbour", "support")] = ("3 December 2026", "Help for GoSG Neighbour: joining your HDB town, verifying you live there, reporting and blocking, alerts and contact.", f"""
<p>Need help or have an idea? Email {MAIL} and we'll get back to you.</p>
<h2>How it works</h2>
<p>Pick your HDB town to see “Today in &lt;your town&gt;”: weather, PSI, MRT status, hawker closures and dengue clusters from official data. Everyone can read; you can join up to two towns under Me → My communities.</p>
<h2>How do I post in my town?</h2>
<p>Verify you live there: check in from home on 3 different days, or redeem an invite code from a verified neighbour. Only the date of each check is kept, never your location.</p>
<h2>How do I report or block someone?</h2>
<p>Tap ••• or long-press any post or comment, then Report or Block. Reports are reviewed within 24 hours. For urgent safety matters, contact the police.</p>
<h2>Why can't I sell in the marketplace?</h2>
<p>The marketplace is for ages 16 and up.</p>
<h2>How do I delete my account?</h2>
<p>Me → Delete account. It removes your account, posts, photos and alert settings permanently.</p>
<h2>What happened to Stoopside?</h2>
<p>It's the same app, renamed GoSG Neighbour in November 2026.</p>
""")

PAGES[("neighbour", "terms")] = ("3 December 2026", "Terms of use for GoSG Neighbour: ages 13+, community guidelines, zero tolerance for abuse.", f"""
<p>GoSG Neighbour is free, with no in-app purchases and no ads. You must be 13 or older. By using the app you agree to Apple's standard <a href="{EULA}">Licensed Application End User License Agreement</a> and to these terms.</p>
<h2>Using GoSG Neighbour</h2>
<p>Follow the <a href="{GUIDE}">community guidelines</a>. There is zero tolerance for objectionable content or abusive users: we remove content and suspend accounts that break the rules, and act on reports within 24 hours. You are responsible for what you post. Deals between neighbours in the marketplace, and work done by recommended services, are between you and them.</p>
<h2>Official data</h2>
<p>The town brief shows public data from NEA, LTA, MOM and MOE with its source and age. It can be late or wrong; for decisions that matter, check the official source. GoSG Neighbour is not affiliated with HDB or any government agency.</p>
<h2>No warranty</h2>
<p>The app is provided “as is”. We do our best to keep it working well, but we cannot guarantee it will be free of errors.</p>
<h2>Contact</h2>
<p>Questions? Email {MAIL}.</p>
""")

# ------------------------------------------------------------------ GoSG Holiday (terms only)
PAGES[("holiday", "terms")] = ("3 December 2026", "Terms of use for GoSG Holiday: Singapore public and school holidays. Free, no account.", f"""
<p>GoSG Holiday is free, with no in-app purchases, no ads and no account. By using the app you agree to Apple's standard <a href="{EULA}">Licensed Application End User License Agreement</a> (on Android, Google Play's terms) and to these terms.</p>
<h2>Holiday dates</h2>
<p>Public holidays come from the Ministry of Manpower and school holidays from the Ministry of Education, as published when the app was updated. Leave tips and long weekends are worked out from those dates. Dates can change; check <a href="https://www.mom.gov.sg/employment-practices/public-holidays">MOM</a> and <a href="https://www.moe.gov.sg/calendar">MOE</a> before you book. GoSG Holiday is not affiliated with any government agency.</p>
<h2>No warranty</h2>
<p>The app is provided “as is”. We do our best to keep it accurate, but we cannot guarantee it will be free of errors.</p>
<h2>Contact</h2>
<p>Questions? Email {MAIL}.</p>
""")

# ------------------------------------------------------------------ GoSG Run (new app, 2026-12-03)
PAGES[("gosgrun", "privacy")] = ("3 December 2026 (app version 1.0)", "Privacy policy for GoSG Run: IPPT & SG Routes. Runs stay on your iPhone; no account, no ads, no tracking.", f"""
<p>GoSG Run: IPPT &amp; SG Routes is a free running app for Singapore made by Best Apps Club. In short: <b>your runs and your location stay on your iPhone.</b> There is no account, no ads and no tracking. The app sends only anonymous crash, performance and feature-usage diagnostics, described below.</p>
<p>GoSG Run is an independent app. It is not affiliated with, endorsed by or connected to MINDEF, SAF, NParks, NEA or any government agency.</p>
<h2>Location</h2>
<p>If you allow it, GoSG Run reads your location while you record a run or walk, to measure distance, pace and your route. While a run you started is in progress it keeps reading your location in the background, so recording continues with the screen off; iOS shows the location indicator. It also reads your location once when you make a "loop from my block" or check lightning and heat near you. Your location and routes are stored only on your device. They are never uploaded to us.</p>
<h2>Apple Health</h2>
<p>Only when you tap "Save to Apple Health" (or turn on automatic saving), GoSG Run writes the run or walk, its distance and its route to Apple Health. Only when you tap "Import runs from Apple Health", it reads your running and walking workouts and routes from the last 90 days to show them in your history. Health data stays on your device and in Apple Health; it is never sent to us or anyone else and is never used for advertising.</p>
<h2>Information we collect</h2>
<p>We do not collect any personal information. Your runs, IPPT numbers, settings and training plan are stored only on your device and are deleted when you delete the app. They leave the device only if you choose to share a route card or video.</p>
<p>The app goes online only for these things:</p>
<ul>
<li><b>Weather and safety:</b> the island-wide NEA lightning, heat stress (WBGT), 2-hour forecast, PSI and air temperature data from data.gov.sg. The request is the same for everyone and contains no location and no personal data; matching to the reading nearest you happens on your iPhone.</li>
<li><b>Maps and loops:</b> Apple Maps (MapKit) map tiles and, when you make a loop, Apple walking directions between points near you. These requests go to Apple under Apple's privacy policy, not to us.</li>
</ul>
<p>Park connector routes, park facilities and the IPPT score tables are built into the app and work offline.</p>
<h2>Crash, performance and feature-usage diagnostics</h2>
<p>GoSG Run uses New Relic to receive crash reports and performance data (for example app launch time, network request timing and errors, device model and iOS version), and anonymous counts of which features are used (for example that a run was started, a route was opened or the IPPT calculator was used). These events never include locations, routes, IPPT numbers, health data or any other personal data. They are not linked to your identity, are not used for tracking or advertising, and are used only to fix problems and see which features help people.</p>
<h2>Children</h2>
<p>GoSG Run is not directed at children under 13.</p>
<h2>Changes and contact</h2>
<p>If this policy changes, we will update this page and the date above. Questions? Email {MAIL}.</p>
""")

PAGES[("gosgrun", "support")] = ("3 December 2026", "Help for GoSG Run: IPPT calculator, 2.4 km pacing, park connector routes, lightning alerts, Apple Health and contact.", f"""
<h2>How is my IPPT score worked out?</h2>
<p>With the official push-up, sit-up and 2.4 km score tables published by CMPB / MINDEF for all 14 age groups (checked 3 December 2026). Awards follow MINDEF's published thresholds: Gold 85+ (Commando / Diver / Guards 90+), Silver 75+, Pass with Incentive 61+, Pass 51+, with at least 1 point at every station. Your official result is the one recorded at your test.</p>
<h2>How does 2.4 km pacing work?</h2>
<p>Set a target time and start the run. GoSG Run measures distance with GPS and speaks every 400 m (one track lap): your time and how many seconds you are ahead or behind. It stops by itself at 2.4 km. GPS can be a few percent off, especially near tall blocks; on a track, trust the laps.</p>
<h2>Where do the routes come from?</h2>
<p>Park Connector Network loops and park routes from NParks via data.gov.sg; the Round Island Route and Coast-to-Coast Trail sections from OpenStreetMap. Toilets, drinking fountains and shelters are from the NParks Park Facilities dataset. "Loop from my block" uses Apple Maps walking directions. Always check the way is open and safe.</p>
<h2>Lightning and heat</h2>
<p>The Today card uses NEA's real-time lightning, WBGT heat stress, 2-hour forecast and PSI. During a run the app checks for lightning every few minutes and warns you if it is reported within 10 km. It is a helper, not a warning system: if you hear thunder or see lightning, get under cover.</p>
<h2>Apple Health</h2>
<p>Tap "Save to Apple Health" on a finished run, or turn on automatic saving in Settings. To import older runs, open Runs and tap "Import runs from Apple Health". You can change permissions in the Health app › Sharing › Apps › GoSG Run.</p>
<h2>Is it free?</h2>
<p>Yes. GoSG Run is free, with no ads and no account.</p>
<h2>Contact</h2>
<p>Email {MAIL}. We usually reply within a few days.</p>
""")

PAGES[("gosgrun", "terms")] = ("3 December 2026", "Terms of use for GoSG Run: IPPT & SG Routes. Free, no account; general fitness guidance, not medical advice.", f"""
<p>GoSG Run is free, with no in-app purchases, no ads and no account. By using the app you agree to Apple's standard <a href="{EULA}">Licensed Application End User License Agreement</a> and to these terms.</p>
<h2>Health and safety</h2>
<p>Training plans, pacing and tips are general guidance for healthy adults, not medical advice. Check with a doctor before starting a new exercise programme, especially if you have a health condition. Stop if you feel pain, dizziness or chest discomfort. Avoid running in lightning, high heat or haze; the app's safety card can be late or wrong.</p>
<h2>Routes and data</h2>
<p>Routes, park facilities, weather and IPPT tables come from NParks, NEA and CMPB / MINDEF open data and OpenStreetMap, as published when the app was updated. They can be out of date or wrong. Follow signs, traffic rules and park rules, and use your own judgement. GoSG Run is not affiliated with any government agency; your official IPPT result is the one recorded at your test.</p>
<h2>No warranty</h2>
<p>The app is provided "as is". We do our best to keep it accurate, but we cannot guarantee it will be free of errors.</p>
<h2>Contact</h2>
<p>Questions? Email {MAIL}.</p>
""")


PAGES[("guide", "privacy")] = ("11 December 2026 (app version 1.0)", "Privacy policy for GoSG Guide: Singapore Travel. Your location stays on your iPhone; no account, no ads, no tracking.", f"""
<p>GoSG Guide: Singapore Travel is a free travel guide for Singapore made by Best Apps Club. In short: <b>your location stays on your iPhone.</b> There is no account, no ads, no tracking and no in-app purchase. The app sends only anonymous crash and performance diagnostics, described below.</p>
<p>GoSG Guide is an independent app. It is not affiliated with, endorsed by or connected to the Singapore Tourism Board, the National Heritage Board, LTA, NEA or any government agency.</p>
<h2>Location</h2>
<p>If you allow it, GoSG Guide reads your location to find the nearest toilet, to show how far a place is, and, while an audio walk is open, to play each stop when you reach it. Your location is used only on your device. It is never uploaded to us or stored by us.</p>
<h2>Information we collect</h2>
<p>We do not collect any personal information. Which walk stops you have heard and your map settings are stored only on your device and are deleted when you delete the app.</p>
<p>Toilets, MRT exits, photo spots, street stories, sights, hawker centres and walk scripts are built into the app and work offline. The app goes online only for Apple Maps (MapKit) map tiles and, when you tap "Walk there", Apple Maps directions. These requests go to Apple under Apple's privacy policy, not to us. Audio narration uses your iPhone's own voices, on the device.</p>
<h2>Crash and performance diagnostics</h2>
<p>GoSG Guide uses New Relic to receive crash reports and performance data (for example app launch time, errors, device model and iOS version). These reports never include your location or any other personal data. They are not linked to your identity, are not used for tracking or advertising, and are used only to fix problems.</p>
<h2>Children</h2>
<p>GoSG Guide is not directed at children under 13.</p>
<h2>Changes and contact</h2>
<p>If this policy changes, we will update this page and the date above. Questions? Email {MAIL}.</p>
""")

PAGES[("guide", "support")] = ("11 December 2026", "Help for GoSG Guide: nearest free toilet, which MRT exit, photo spots, street stories and free audio walks in Chinatown and Kampong Glam.", f"""
<p>GoSG Guide puts what a visitor needs on one map of Singapore: toilets (free or paid), the right MRT exit for each sight, photo spots with where to stand, and the stories behind the streets. Two free audio walks, Chinatown and Kampong Glam, play each stop when you get there. Everything is free, in English and 简体中文.</p>
<h2>Common questions</h2>
<p><b>How do I find a toilet?</b> Tap "Nearest toilet" on the map. Malls and MRT stations are free; hawker centre toilets often charge 10–20 cents, so keep some coins.</p>
<p><b>The walk did not start by itself.</b> Allow location for GoSG Guide in Settings and keep the walk screen open. Each stop plays when you are within about 35 metres; you can also tap the play button anywhere.</p>
<p><b>No sound?</b> Check the volume and that earphones are connected. Narration uses your iPhone's voices; for a nicer voice, download an "Enhanced" English or Chinese voice in Settings → Accessibility → Spoken Content → Voices.</p>
<p><b>A toilet or place is wrong or closed.</b> Email us the name and what changed. Toilets come from OpenStreetMap and Singapore open data, which volunteers and agencies keep updating.</p>
<h2>Contact</h2>
<p>Email {MAIL}. We read every message.</p>
""")

PAGES[("guide", "terms")] = ("11 December 2026", "Terms of use for GoSG Guide: Singapore Travel. Free, no account.", f"""
<p>GoSG Guide is free, with no in-app purchases, no ads and no account. By using the app you agree to Apple's standard <a href="{EULA}">Licensed Application End User License Agreement</a> and to these terms.</p>
<h2>Places and data</h2>
<p>Toilets, MRT exits, sights, hawker centres and historic sites come from Singapore open data (data.gov.sg, Singapore Open Data Licence) and OpenStreetMap (ODbL). Photos are from Wikimedia Commons under their free licences, credited in the app. Data can be out of date or wrong: opening hours change and places close. Follow signs, traffic rules and the rules of places of worship, and use your own judgement.</p>
<h2>No warranty</h2>
<p>The app is provided "as is". We do our best to keep it accurate, but we cannot guarantee it will be free of errors.</p>
<h2>Contact</h2>
<p>Questions? Email {MAIL}.</p>
""")


def main():
    for (slug, kind), (updated, desc, body) in PAGES.items():
        p = os.path.join(ROOT, slug, f"{kind}.html")
        html = page(slug, kind, updated, body, desc)
        old = open(p).read() if os.path.exists(p) else None
        if old != html:
            open(p, "w").write(html)
            print("wrote", os.path.relpath(p, ROOT))


if __name__ == "__main__":
    main()
    import subprocess, sys as _s; subprocess.run([_s.executable, __file__.rsplit("/", 1)[0] + "/adsense.py"], check=False)  # AdSense in every page
