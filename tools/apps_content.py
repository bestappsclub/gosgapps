# Copy for the per-app landing pages built by tools/apppages.py.
# Source of truth for claims: each app's App Store description (iTunes lookup) and its code in ExploreMeApp.
# Price, rating, version and languages are NOT written here; apppages.py reads them live from the App Store.

LEGAL = "https://bestappsclub.github.io/application/"


def theme(brand, bg="#ffffff", soft=None, ink="#16181d", muted="#5b6170", line=None, shadow="rgba(20,20,40,.14)"):
    return dict(brand=brand, bg=bg, soft=soft or bg, ink=ink, muted=muted, line=line or "#e4e6ec", shadow=shadow)


# Pages that already exist (hand-made); used for "related apps" cards.
EXISTING = {
    "bus": dict(name="GoSG Bus", kicker="Singapore · Transport", blurb="Live arrival times for every bus stop in Singapore, from LTA data. Free, no ads."),
    "explore": dict(name="GoSG Explore", kicker="Singapore · Days out", blurb="Stamps at 37 places from the Zoo to Pulau Ubin, and snap-to-identify for animals and plants."),
    "holiday": dict(name="GoSG Holiday", kicker="Singapore · Calendar", blurb="Singapore public and MOE school holidays, long weekends and a countdown."),
    "psle": dict(name="PSLE Guide", kicker="Singapore · Education", blurb="Where a PSLE score falls among the 2026 cut-off points of every secondary school. Free web tool."),
    "oldground": dict(name="Oldground", kicker="Travel · Audio guide", blurb="Drop a pin anywhere and hear the history that happened right there."),
    "lookoo": dict(name="Lookoo", kicker="Kids · Languages", blurb="Kids point the camera at things and hear their names in 7 languages."),
    "neighbour": dict(name="GoSG Neighbour", kicker="Singapore · Your town", blurb="Today in your HDB town: weather, PSI, hawker closures and MRT status, from official data."),
    "pocketgb": dict(name="PocketGB", kicker="Utilities · Storage", blurb="Free iPhone storage cleaner for similar photos, screenshots and big videos."),
}

# Newsfold, Prank ScareBox and MovieBox are deliberately not listed on gosgapps.com (user decision 2026-12-03).
ORDER = ["wannianli", "punch", "videoflow", "mezo", "passportphoto", "upword", "map",
         "spotlens", "notebuddy", "tapewell", "phonics", "24math"]

APPS = {}

# ---------------------------------------------------------------- 万年历
APPS["wannianli"] = dict(
    slug="wannianli", id=6759616158, store=None, lang="zh", name="万年历", legal="wangnianli", has_terms=True,
    category="UtilitiesApplication", kicker="日历 · 农历", blurb="农历阳历对照、黄历宜忌、节气节日、家人农历生日提醒和天气。免费。",
    theme=theme("#a3161a", bg="#fffaf3", soft="#fbefe3", ink="#2a1512", muted="#6f5a52", line="#efdccb", shadow="rgba(120,20,10,.16)"),
    title="万年历 – 农历黄历日历、节气与农历生日提醒 iPhone App",
    desc="免费万年历 App：农历阳历对照、黄历宜忌、二十四节气、中国与新加坡假期、家人农历生日提醒、天气和小组件。无广告、无需注册。",
    eyebrow="万年历 · 农历 · 黄历 · Calendar &amp; Lunar",
    h1="万年历：农历、黄历<br><em>和家人的生日，一眼看全。</em>",
    lead="阳历和农历对照的月历，标好节假日和二十四节气；家人的农历生日每年自动换算成公历并提前提醒，还有天气、倒数日和节日介绍。",
    cta_note="免费 · 无广告 · iPhone、iPad、Apple Watch",
    chips=["免费", "无广告", "无需注册", "iCloud 同步"],
    summary="<b>万年历（App Store 名称 Calendar &amp; Lunar · 万年历）</b>是 Best Apps Club 开发的免费 iPhone / iPad 日历 App，适合同时过公历和农历的家庭：农历阳历对照、黄历宜忌、节气、中国大陆和新加坡等地的公众假期、家人农历生日提醒和天气。无广告，无需账号。",
    hero=["s1.jpg", "s2.jpg"], hero_alt=["万年历月历：公历与农历对照，标注节假日和节气", "家人农历生日自动换算成今年的公历日期"],
    ops=["一个 App 里", "农历 ⇄ 公历", "黄历宜忌", "二十四节气", "15 个传统节日", "天气"],
    features_eyebrow="功能", features_h2="两本日历，一个 App",
    rows=[
        ("月历", "公历、农历、节假日，同一格里看。", "每一天都同时显示公历和农历日期，标出公众假期和二十四节气。假期可选中国大陆、新加坡等地，也可以跟随系统日历。自带农历⇄公历换算和生肖查询。", "s1.jpg", "万年历月历视图：公历、农历、节假日和节气"),
        ("家人生日", "妈妈的农历生日，再也不会忘。", "输入农历生日，每年自动换算成当年的公历日期。爸妈、爷爷奶奶、孩子的生日排在首页，可提前 1–7 天提醒。", "s2.jpg", "即将到来的家人农历生日列表"),
        ("祝福语", "一键写好生日和节日祝福。", "用 iPhone 上的 Apple Intelligence 写一段温暖的祝福，点一下就能发出去。在手机上生成，不上传。", "s4.jpg", "AI 为家人生日写的祝福卡"),
        ("天气", "出门前看一眼。", "当前天气、逐小时和 10 天预报、穿衣和带伞建议。还能同时关注老家的天气。数据来源可选 Apple 天气或 Open-Meteo。", "s3.jpg", "万年历天气页：逐小时和 10 天预报"),
        ("传统节日", "春节到重阳，节日的来历和习俗。", "15 个传统节日：春节、清明、端午、七夕、中秋、重阳等，有故事、习俗、吃什么和祝福语。节前提醒，人在海外也不会错过。", "s5.jpg", "中秋节介绍：来历、习俗和美食"),
        ("每日详情", "黄历宜忌，作为文化参考。", "每天的干支、宜忌等黄历内容，按传统历法由日期推算得出，仅作文化参考，不是个人预测或算命。", "s7.jpg", "某一天的详情：农历、干支、宜忌"),
    ],
    cards_h2="还有更多",
    cards=[
        ("⏳", "倒数日和纪念日", "纪念日、回家、考试倒数，也支持每年的农历日期。"),
        ("📔", "一句话日记", "任意一天写几行日记，连上 Apple 提醒事项看待办。"),
        ("🌙", "日出日落和月相", "日出日落、黄金时刻、月出月落、月相和今晚能看到的行星。"),
        ("📱", "小组件和手表", "农历、倒数和天气小组件，锁屏、待机显示和 Apple Watch 表盘。"),
        ("☁️", "iCloud 同步", "生日、倒数日和日记通过你自己的 iCloud 在 iPhone 和 iPad 间同步。"),
        ("🗣️", "Siri 和控制中心", "用 Siri 或控制中心快捷方式直接打开。"),
    ],
    extra_html="""<section id="en"><div class="wrap narrow" lang="en">
  <p class="eyebrow">In English</p><h2>Calendar &amp; Lunar · 万年历 for iPhone</h2>
  <p class="lead dark">A free calendar for families who live by two calendars. Every day shows both the Gregorian and the Chinese lunar date, with public holidays (mainland China, Singapore and more) and the 24 solar terms. Add a parent's lunar birthday once and the app works out this year's date and reminds you 1–7 days ahead. Also: weather with an hourly and 10-day forecast, countdowns, a one-line diary, 15 Chinese festivals explained, sunrise, sunset and moon phase, widgets, Apple Watch complications and iCloud sync. The daily almanac (干支, 宜忌) is calculated from the date and shown as cultural reference, not fortune telling. No ads, no account; the app is in English and Chinese.</p>
</div></section>
""",
    privacy=("生日和日记只在你的设备和 iCloud 里。", "不需要注册账号，没有广告。家人生日、倒数日和日记保存在你的设备上，并通过你自己的 iCloud 同步；我们看不到。祝福语由 iPhone 上的 Apple Intelligence 生成，不上传。"),
    facts=[("节假日", "中国大陆、新加坡等地的公众假期，或跟随系统日历"), ("天气来源", "Apple 天气或 Open-Meteo（可选）"), ("隐私", "无需账号；数据在设备和你的 iCloud 中")],
    faq=[
        ("有没有免费、无广告的万年历 App？", "有。万年历（Calendar &amp; Lunar · 万年历）在 App Store 免费下载，没有广告，也不需要注册账号。"),
        ("怎么在 iPhone 上设置农历生日提醒？", "在万年历里添加家人的生日并选“农历”，App 会每年自动换算成当年的公历日期，并在生日前 1–7 天提醒你。"),
        ("万年历能看黄历宜忌吗？", "能。每天的干支、宜忌等黄历内容按传统历法由日期推算，作为文化参考显示，不是个人预测或算命。"),
        ("有新加坡的公众假期吗？", "有。假期可以选中国大陆、新加坡等地，也可以跟随系统日历。新加坡用户也可以看看我们的 <a href=\"../holiday/\">GoSG Holiday</a>，专门列出新加坡公众假期和学校假期。"),
        ("支持 iPad 和 Apple Watch 吗？", "支持 iPhone 和 iPad（iOS 17 或更高），Apple Watch 上有表盘复杂功能，另有锁屏和待机显示小组件。"),
        ("数据会上传吗？", "不会上传到我们这里。生日、倒数日和日记保存在你的设备上，并通过你自己的 iCloud 同步。"),
        ("有英文界面吗？", "有，App 支持中文和英文。"),
    ],
    facts_en=None,
    related=["holiday", "notebuddy", "upword"],
    extra_cards=[("/wannianli/huangli/", "黄历", "每日黄历宜忌", "按日期查看干支、宜忌，作为传统文化参考。"),
                 ("/wannianli/jieqi/", "节气", "二十四节气", "每个节气的日期、含义和习俗。"),
                 ("/wannianli/2027/", "2027", "2027年万年历", "丁未羊年，春节2月6日；放假安排、节气和每月吉日。")],
    final="下载万年历，农历和公历一起过。",
    footer="免费的农历万年历：农历阳历对照、黄历、节气、家人农历生日提醒和天气。",
    devices_zh="iPhone 和 iPad", og_title="万年历\n农历 · 黄历 · 生日提醒", og_sub="Calendar & Lunar for iPhone\n免费 · 无广告 · 无需注册",
    cta_note_en=None,
)
APPS["wannianli"]["cta_note"] = "免费 · 无广告 · iPhone、iPad、Apple Watch"

# ---------------------------------------------------------------- Video Flow
APPS["videoflow"] = dict(
    slug="videoflow", id=6759566214, store=None, name="Video Flow", legal="shortVideoLite", has_terms=True,
    category="EntertainmentApplication", kicker="Entertainment · Video", blurb="A calm, private browser for video sites: ad and tracker shields, Picture in Picture, background audio.",
    theme=theme("#6a4cf0", bg="#ffffff", soft="#f1eeff", ink="#17142b", muted="#5d5a73", line="#e6e1fb", shadow="rgba(80,50,200,.16)"),
    title="Video Flow – Private video browser, PiP & background play",
    desc="Private browser for your video sites: ad and tracker shields, Picture in Picture, background audio, AirPlay and a sleep timer. Free for iPhone.",
    eyebrow="Video player &amp; browser for iPhone",
    h1="Your video sites.<br><em>Without the clutter.</em>",
    lead="Your favourite video sites on one clean start page. Shields block ads and trackers on video pages, and the page gets out of the way when you watch.",
    cta_note="Free · iPhone &amp; iPad · No account",
    chips=["Ad &amp; tracker shields", "Picture in Picture", "Background audio", "20 languages"],
    summary="<b>Video Flow</b> is a free iPhone and iPad browser for the video websites you already use, made by Best Apps Club. It blocks ads and trackers on video pages and adds Picture in Picture, background audio, AirPlay, a sleep timer and tabs that remember your place. No account; history stays on your phone. A small ad on the start page can be removed with an optional subscription.",
    hero=["s1.jpg", "s2.jpg"], hero_alt=["Video Flow start page with favourite video sites", "Watching a video in Video Flow"],
    ops=["Watch your way", "Shields", "PiP", "Background audio", "AirPlay", "Sleep timer"],
    features_eyebrow="Features", features_h2="Everything for watching, nothing extra",
    rows=[
        ("Start page", "Your sites, one tap away.", "The video sites you use sit on one clean start page. Continue Watching and Watch Later are right there too.", "s1.jpg", "Video Flow start page with favourite sites and Continue Watching"),
        ("Shields", "Fewer ads. No trackers.", "Shields block ads and trackers on video pages, so the video loads faster and nothing follows you around.", "s2.jpg", "A video page with Shields on"),
        ("Quick menu", "Speed, sleep timer, AirPlay.", "Change playback speed, start a sleep timer with a Live Activity on the Lock Screen, or send the video to your Apple TV with AirPlay.", "s3.jpg", "Video Flow quick menu with speed, sleep timer and AirPlay"),
        ("Tabs", "Up to 15 tabs that remember your place.", "Open a video in a new tab and come back later: every tab keeps your spot in the video.", "s4.jpg", "Video Flow tab overview"),
        ("Dark mode", "Easy on the eyes at night.", "A dark start page and player for late-night watching, plus Home Screen widgets for what you were watching.", "s5.jpg", "Video Flow in dark mode"),
    ],
    cards=[
        ("🎧", "Background audio", "Keep listening to talks and music with the screen off."),
        ("🪟", "Picture in Picture", "Keep the video floating while you use other apps."),
        ("🔔", "Follow channels", "Get a heads-up when channels you follow post something new."),
        ("✨", "AI summaries", "Short summaries on iPhones with Apple Intelligence."),
    ],
    privacy=("Your history stays on your iPhone.", "No account needed. Your history, Watch Later and Continue Watching lists are stored on your iPhone, not on our servers. Shields block trackers on the video pages you open."),
    price_note="a small ad on the start page; optional Remove Ads subscription",
    facts=[("Privacy", "No account; history and lists stay on the device")],
    faq=[
        ("How do I play videos in the background on iPhone?", "In Video Flow, start a video and lock the screen or switch apps: background audio keeps playing. You can also use Picture in Picture to keep the video on screen."),
        ("Does Video Flow block ads?", "Its Shields block ads and trackers on video pages. Video Flow itself shows one small ad on its own start page, which an optional Remove Ads subscription hides."),
        ("Is Video Flow free?", "Yes. It's free on the App Store. The optional subscription only removes the start-page ad."),
        ("Can I cast to my TV?", "Yes, with AirPlay to an Apple TV or an AirPlay-compatible TV."),
        ("Do I need an account?", "No. There is no sign-up, and your history and lists stay on your iPhone."),
        ("Which languages does it support?", "English plus 19 more, including Arabic, Chinese, Hindi, Indonesian, Japanese, Spanish, Thai and Vietnamese."),
    ],
    related=["mezo", "tapewell", "pocketgb"],
    final="Watch more. See less clutter.",
    footer="A calm, private browser for the video sites you already use. Video Flow is not affiliated with any video site.",
    og_title="Video Flow\nWatch without the clutter", og_sub="Shields · Picture in Picture · Background audio\nFree for iPhone and iPad",
)

# ---------------------------------------------------------------- Mezo
APPS["mezo"] = dict(
    slug="mezo", id=6760995450, store=None, name="Mezo", legal="Measura", has_terms=True,
    category="UtilitiesApplication", kicker="Utilities · Measuring", blurb="35 measuring tools: AR tape measure, ruler, bubble level, paint and tile calculator.",
    theme=theme("#1f9d5a", bg="#ffffff", soft="#eaf7ef", ink="#121a16", muted="#55625b", line="#dbeee2", shadow="rgba(15,70,40,.16)"),
    title="Mezo – Tape measure, ruler, level & paint calculator",
    desc="35 measuring tools in one iPhone app: AR tape measure, ruler, bubble level, compass, sound meter and a paint, tile and wallpaper calculator.",
    eyebrow="Tape measure, level &amp; paint calculator",
    h1="35 measuring tools.<br><em>One tap each.</em>",
    lead="Tape measure, ruler, bubble level, compass, and a paint and tile calculator for the next DIY job. Or just ask: “Is my shelf straight?”",
    cta_note="iPhone &amp; iPad · One price · No subscription",
    chips=["AR tape measure", "Bubble level", "Paint &amp; tile calculator", "18 languages"],
    summary="<b>Mezo: Tape Measure &amp; Ruler</b> is a paid iPhone and iPad app by Best Apps Club with 35 measuring tools: AR tape measure and room area, on-screen ruler, bubble level, compass, height of trees and buildings, sound and light meters, and a paint, tile and wallpaper calculator. One price on the App Store; readings stay on the phone. Measurements are approximate.",
    hero=["s1.jpg", "s2.jpg"], hero_alt=["Ask Mezo: type a measuring question", "Mezo tool grid with 35 measuring tools"],
    ops=["In one app", "Tape measure", "Ruler", "Level", "Compass", "Paint calculator"],
    features_eyebrow="Features", features_h2="The toolbox in your pocket",
    rows=[
        ("Ask Mezo", "Ask, and it picks the tool.", "Type “Is my shelf straight?” and on-device AI opens the right tool and shows the steps (iPhones with Apple Intelligence).", "s1.jpg", "Ask Mezo answering a question with the right tool"),
        ("35 tools", "Every measuring tool, one tap away.", "AR tape measure and room area, ruler, protractor, bubble level, angle meter, clinometer, compass, speedometer, barometer, decibel and lux meters, and more.", "s2.jpg", "Grid of Mezo measuring tools"),
        ("Paint &amp; tile calculator", "How much paint? How many tiles?", "Enter the wall or floor size and Mezo works out the paint, tiles or wallpaper rolls you need before you go to the shop.", "s3.jpg", "Paint calculator for a room"),
        ("Ring sizer", "True-to-scale tools on the screen.", "Ring sizer, ruler, protractor and screw gauge drawn true to scale on your iPhone's screen.", "s4.jpg", "Ring sizer on the screen"),
        ("Bubble level", "Hang it straight.", "Bubble level, angle meter, plumb bob and clinometer for shelves, frames and slopes.", "s5.jpg", "Bubble level tool"),
    ],
    cards=[
        ("📏", "AR tape measure", "Point the camera and tap two points; measure a room's area."),
        ("🌳", "Height meter", "Height of trees and buildings from where you stand."),
        ("🔊", "Sound meter", "Noise in decibels, plus lux and vibration meters."),
        ("📷", "Hidden camera finder", "Check a room for camera lenses."),
        ("🧾", "History and CSV", "Save readings, search them, export a CSV."),
        ("⚡", "Widgets and Siri", "Open any tool from widgets, Control Center or Siri."),
    ],
    privacy=("Your readings stay on your iPhone.", "Mezo saves readings to a history on your phone. No account. Ask Mezo runs on-device with Apple Intelligence."),
    price_note="one-time price, no subscription",
    facts=[("Accuracy", "Approximate; not for professional or safety-critical work")],
    faq=[
        ("What is a good tape measure app for iPhone?", "Mezo includes an AR tape measure (point the camera and tap two points), room area, an on-screen ruler and 30+ other tools in one app. Results are approximate, so use a real tape for anything critical."),
        ("How do I work out how much paint I need for a room?", "Open Mezo's paint calculator, enter the wall sizes and it estimates how much paint you need. The same tool does tiles and wallpaper."),
        ("Can my iPhone be a bubble level?", "Yes. Mezo's bubble level, angle meter and clinometer use the phone's motion sensors to show if a shelf or frame is level."),
        ("Does Mezo have a subscription?", "No. It's a one-price app on the App Store."),
        ("Is Mezo accurate?", "Measurements are approximate and depend on the sensors and lighting. Don't use Mezo for professional or safety-critical work."),
        ("Which languages?", "English plus 17 more, including Arabic, Chinese, Japanese, Korean, Malay and Spanish."),
    ],
    related=["spotlens", "passportphoto", "pocketgb"],
    final="Measure it before you buy it.",
    footer="35 measuring tools in one app. Measurements are approximate.",
    og_title="Mezo\n35 measuring tools", og_sub="Tape measure · Level · Paint & tile calculator\nFor iPhone and iPad",
)

# ---------------------------------------------------------------- PassportPic
APPS["passportphoto"] = dict(
    slug="passportphoto", id=6758621503, store=None, name="PassportPic", legal="PassportPicIDMaker", has_terms=True,
    category="PhotographyApplication", kicker="Utilities · Photos", blurb="Passport and IC photos on iPhone: background removal, size checks, 4x6 print sheets.",
    theme=theme("#4b2bc0", bg="#ffffff", soft="#efecfb", ink="#17142b", muted="#5a5772", line="#e2ddf6", shadow="rgba(60,30,160,.16)"),
    title="PassportPic – Passport & IC photo maker for iPhone (SG, US)",
    desc="Passport, IC and visa photos on iPhone: on-device background removal, Singapore 35x45 mm, US 2x2 inch and more, plus 4x6 print sheets.",
    eyebrow="Passport &amp; ID photo maker",
    h1="Passport photos,<br><em>made at home.</em>",
    lead="Take a photo, remove the background on your phone, check it against the official size, and print a 4x6 sheet. No studio, no upload.",
    cta_note="Free · iPhone &amp; iPad · No account",
    chips=["Singapore IC &amp; passport", "US 2x2", "On-device", "No ads"],
    summary="<b>PassportPic (Passport Photo ID IC Maker)</b> is a free iPhone and iPad app by Best Apps Club for passport, IC and visa photos. It removes the background on the phone, sizes the photo to the country standard (Singapore passport and IC 35x45 mm, US 2x2 inch, China, India, ICAO and more), checks head size and background, and makes 4x6 inch print sheets. Photos are never uploaded.",
    hero=["s1.jpg", "s3.jpg"], hero_alt=["PassportPic camera screen with Singapore Passport selected", "Choosing a photo standard: Singapore Passport, Singapore IC, China, India and more"],
    ops=["Photo standards", "Singapore passport", "Singapore IC", "US 2x2", "China", "India", "ICAO"],
    features_eyebrow="How it works", features_h2="Snap, check, print",
    rows=[
        ("Capture", "Take it or pick one.", "Use the in-app camera with positioning guidance, or choose a photo from your library.", "s1.jpg", "PassportPic camera screen"),
        ("Standards", "The right size for your document.", "Singapore passport and IC (35x45 mm), US passport (2x2 inch), China, India, ICAO and many more, searchable by country.", "s3.jpg", "List of passport photo standards by country"),
        ("Compliance check", "Know before you print.", "Automatic checks for head-size ratio, background colour, resolution and dimensions, with instant feedback.", "s2.jpg", "Photo standards with sizes and background colours"),
        ("Print sheet", "Many photos on one 4x6.", "Generate a 4x6 inch print sheet with several photos for less at the photo kiosk, or save it to Photos.", "s4.jpg", "More photo standards for the Americas, Oceania and Middle East"),
    ],
    cards=[
        ("✂️", "AI background removal", "On-device; white, blue or a custom colour."),
        ("🪪", "IC and work permit", "National ID, driver's licence and work-permit photos."),
        ("🖨️", "4x6 print sheets", "Several photos per sheet to save money."),
        ("🔒", "100% private", "All processing on your phone. No photos uploaded."),
    ],
    privacy=("Your face never leaves your phone.", "All processing happens on your iPhone. No photos are uploaded to any server, no account, no ads and no tracking."),
    facts=[("Sizes", "Singapore passport and IC 35x45 mm, US 2x2 inch (51x51 mm), China, India, ICAO and more"), ("Official rules", "Check your authority's current rules, e.g. <a href=\"https://www.ica.gov.sg/photo-guidelines\">ICA photo guidelines</a> in Singapore")],
    faq=[
        ("How do I take a passport photo with my iPhone?", "In PassportPic pick your document (for example Singapore passport), take a photo against a plain wall in good light, let the app remove the background and check the size, then save or print a 4x6 sheet."),
        ("What size is a Singapore passport or IC photo?", "35 mm wide by 45 mm high, with a white background. Always check ICA's current photo guidelines before you submit."),
        ("What size is a US passport photo?", "2 by 2 inches (51x51 mm). PassportPic has a US passport preset."),
        ("Is PassportPic free?", "Yes, it's free on the App Store, with no ads."),
        ("Are my photos uploaded?", "No. Background removal and checks run on your iPhone; nothing is uploaded."),
        ("Can I print the photos?", "Yes. Make a 4x6 inch print sheet and print it at a photo kiosk or at home."),
    ],
    related=["mezo", "spotlens", "pocketgb"],
    final="Skip the photo studio.",
    footer="Passport, IC and visa photos made on your iPhone. Always check your authority's current photo rules.",
    og_title="PassportPic\nPassport & IC photos", og_sub="Singapore 35x45 · US 2x2 · 4x6 print sheet\nFree for iPhone",
)

# ---------------------------------------------------------------- Upword
APPS["upword"] = dict(
    slug="upword", id=6840517418, store=None, name="Upword", legal="upword", has_terms=False,
    category="ReferenceApplication", kicker="Books · Bible", blurb="The whole Bible, one verse per screen. Free, with offline audio and search.",
    theme=theme("#c9552c", bg="#fffaf6", soft="#fbeee6", ink="#2a1a12", muted="#6e5a4f", line="#f0dfd3", shadow="rgba(120,50,20,.16)"),
    title="Upword – Bible app, verse by verse (KJV, WEB, Chinese Union)",
    desc="The Bible one verse per screen: swipe, save, share as an image, listen offline. KJV, WEB, Chinese Union and more. Free, no ads.",
    eyebrow="A Bible app, one verse at a time",
    h1="Swap scrolling<br><em>for Scripture.</em>",
    lead="The Bible, one verse per screen. Swipe up for the next verse, double-tap to save, share any verse as an image.",
    cta_note="Free · iPhone &amp; iPad · No account",
    chips=["The whole Bible", "Offline audio", "6 translations", "No ads"],
    summary="<b>Upword: Bible Verse by Verse</b> is a free iPhone and iPad Bible app by Best Apps Club that shows Scripture one verse per screen, with daily verses, a study page, offline audio and offline search. Translations: KJV, World English Bible, Chinese Union Version (Simplified and Traditional), Reina-Valera 1909 and Martin 1744. The whole Bible is free; an optional Pro adds unlimited AI study.",
    hero=["s1.jpg", "s2.jpg"], hero_alt=["Upword verse feed: one Bible verse per screen", "Upword study page with surrounding verses and a second translation"],
    ops=["Translations", "KJV", "WEB", "Chinese Union", "Reina-Valera 1909", "Martin 1744"],
    features_eyebrow="Features", features_h2="Read it like a feed. Keep it like a Bible.",
    rows=[
        ("Verse feed", "One verse. Then the next.", "The whole Bible, verse by verse, colour-coded by section. Swipe up for the next verse, double-tap to save.", "s1.jpg", "Upword verse feed"),
        ("Study", "The context, one tap away.", "The verses around it, a second translation, related verses and key words.", "s2.jpg", "Upword study page"),
        ("Ask about this verse", "Questions answered beside the text.", "Apple's on-device AI answers questions about the verse you're reading (iOS 26 with Apple Intelligence).", "s3.jpg", "Ask about a verse with on-device AI"),
        ("Discover", "Well-loved verses, shuffled daily.", "A fresh mix of well-known verses every day, plus a daily verse and a reading streak.", "s4.jpg", "Upword Discover tab"),
        ("Chinese", "和合本，简体和繁體。", "The Chinese Union Version in Simplified and Traditional characters, with a second translation side by side.", "s5.jpg", "Upword with the Chinese Union Version"),
    ],
    cards=[
        ("🎧", "Listen offline", "A natural reading voice that works offline once downloaded."),
        ("🔎", "Offline search", "By word, phrase or reference."),
        ("🖼️", "Share as an image", "Any verse as a share card."),
        ("📝", "Notes and streaks", "Daily verse, reading streak and notes."),
    ],
    privacy=("Nothing uploaded.", "No account and no ads. Your saves and notes stay on your iPhone. AI answers come from Apple's on-device model."),
    price_note="optional Upword Pro (yearly with a 7-day free trial, or monthly) for unlimited AI study",
    facts=[("Translations", "KJV, World English Bible, Chinese Union Version (Simplified and Traditional), Reina-Valera 1909, Martin 1744")],
    faq=[
        ("Is there a free Bible app without ads?", "Upword is free with no ads, and the whole Bible is free. An optional Pro subscription only adds unlimited AI study and extra share-card styles."),
        ("Can I read the Bible one verse at a time?", "Yes, that's how Upword works: one verse per screen, swipe up for the next."),
        ("Which Bible translations does Upword have?", "KJV, World English Bible, Chinese Union Version (Simplified and Traditional), Reina-Valera 1909 (Spanish) and Martin 1744 (French)."),
        ("Can I listen to the Bible offline?", "Yes. Download the natural reading voice once and it works offline; every system voice works too."),
        ("Does it need an account?", "No. Saves and notes stay on your iPhone."),
    ],
    related=["notebuddy", "tapewell", "wannianli"],
    final="A few minutes of Scripture, every day.",
    footer="The Bible, verse by verse. Free, no ads, no account.",
    og_title="Upword\nThe Bible, verse by verse", og_sub="KJV · WEB · 和合本 · Offline audio\nFree for iPhone",
)

# ---------------------------------------------------------------- GoSG Map (formerly Lorong)
# Page at /map/; /lorong/ is a redirect page because App Store Connect's marketing URL still points there.
# The example block card uses real values from the app's bundled open data (sg-blocks.json, built 2026-12-02).
_MAP_CARD = """<figure class="mock" aria-label="Example block card for Blk 406 Ang Mo Kio Ave 10">
<p class="mq"><span>⌕</span> 560406</p>
<p class="mt">Blk 406 Ang Mo Kio Ave 10</p>
<p class="ms">Singapore 560406 · built 1978 · 12 storeys · 220 flats</p>
<dl>
<dt>Lease</dt><dd>Ends 2078 (lease from 1979)</dd>
<dt>Car park</dt><dd>A39 surface, 100 m · live free lots when online</dd>
<dt>MRT</dt><dd>Ang Mo Kio exit A, 930 m</dd>
<dt>Primary schools ≤ 1 km</dt><dd>Townsville, Teck Ghee</dd>
<dt>1–2 km</dt><dd>Jing Shan, CHIJ Our Lady of Good Counsel, Catholic High and 5 more</dd>
</dl>
<figcaption>Example from the app's bundled data.gov.sg open data (December 2026). School distances are straight-line from the block.</figcaption>
</figure>"""
_MAP_SHARE = """<figure class="mock share" aria-label="Example drop-off message shared from GoSG Map">
<p class="mt">Message to your rider or driver</p>
<pre>Blk 406 Ang Mo Kio Avenue 10, Singapore 560406
Car park: A39 (surface), 100 m from the block
Nearest MRT: Ang Mo Kio exit A, 930 m
Drop-off pin: https://maps.apple.com/?ll=…
Google Maps: https://www.google.com/maps/search/?api=1&amp;query=…
Shared from GoSG Map</pre>
<figcaption>Your own notes (lift lobby, letter boxes) are added only if you choose to.</figcaption>
</figure>"""
_DGS = '<a href="https://data.gov.sg/">data.gov.sg</a>'
_SODL = '<a href="https://data.gov.sg/open-data-licence">Singapore Open Data Licence v1.0</a>'
APPS["map"] = dict(
    slug="map", id=6840488990, store="sg", ct_base="gosg-map-page", name="GoSG Map", legal="lorong", legal_url="https://gosgapps.com/map/", has_terms=True,
    alternate=["GoSG Map: HDB Block Finder", "Lorong: Offline Maps & GPS"], min_version="1.3",
    category="NavigationApplication", kicker="Singapore · HDB blocks", blurb="Find any HDB block by Blk number or postal code: car parks with live lots, lease, resale prices and schools nearby.",
    theme=theme("#2f7a1b", bg="#ffffff", soft="#eef6ea", ink="#122012", muted="#55654f", line="#dbe8d5", shadow="rgba(30,70,20,.14)"),
    title="GoSG Map – Find any HDB block by postal code in Singapore",
    desc="Type a Blk number or postal code and land on the right HDB block: car parks with live lots, remaining lease, resale prices, schools within 1 km. Free.",
    eyebrow="GoSG Map · HDB Block Finder",
    h1="Find the right HDB block,<br><em>not the one next to it.</em>",
    lead="Type “Blk 406 AMK Ave 10” or just 560406. The map flies to that block, with every block number labelled across the estate, the car park that serves it, its live free lots and the nearest MRT exit.",
    cta_note="Free · iPhone &amp; iPad · No account",
    chips=["Every HDB block", "Postal code search", "Live car park lots", "Drop-off pin"],
    summary="<b>GoSG Map: HDB Block Finder</b> (formerly Lorong) is a free iPhone and iPad app by Best Apps Club that finds any HDB block in Singapore by block number and street or by its 6-digit postal code. Each block card shows the year built, remaining lease, recent registered resale prices, the HDB car parks that serve it with live free lots, the nearest bus stop and MRT exit, and primary schools within 1 km and 2 km. Data from data.gov.sg and OpenStreetMap; works offline. It is an independent app, not affiliated with HDB or any government agency.",
    hero=["s6.jpg", "s4.jpg"], hero_alt=["GoSG Map: the map of Singapore built into the app", "Searching the map in GoSG Map"],
    ops=["For", "Delivery riders", "Grab &amp; taxi drivers", "Visitors", "New residents", "Flat hunters"],
    features_eyebrow="Features", features_h2="The last 100 metres of an HDB estate, sorted",
    rows=[
        ("Search", "Type the block, or just the postal code.", "“Blk 123 Tampines St 11”, “123A rivervale”, “#05-12 blk 406 amk ave 10” or 560406 all work, including short forms like AMK, CCK and TPY. Zoom into any estate and every block number is printed on the map, in 3D.", "s4.jpg", "Search in GoSG Map"),
        ("Block card", "Everything about the block, on one card.", "Address and postal code (tap to copy), year built, storeys and flats, remaining lease, recent registered resale prices, primary schools within 1 km and 1–2 km, and essentials nearby: hawker centre, supermarket, CHAS clinic, polyclinic and park, with walking minutes. Online, Look Around shows the street.", {"html": _MAP_CARD}, "Example block card"),
        ("Parking &amp; drop-off", "Where to stop, and a pin to send.", "See the HDB car parks that serve the block (multi-storey or surface, free parking, night parking, height limit) with live free lots. Then share the address, car park and a pin that opens in Apple Maps or Google Maps, or stand at the right gate and pin the exact drop-off spot.", {"html": _MAP_SHARE}, "Example drop-off message"),
        ("Delivery run", "Several drops? Get the best order.", "Add blocks or postal codes and tap Best order: the visiting order is worked out on your phone in a moment, then walk or drive stop to stop with voice guidance. Free for up to 6 stops.", "s5.jpg", "Turn-by-turn guidance between stops"),
        ("Still a full offline map", "Works in Airplane Mode.", "Singapore is built in: blocks, search, walking and driving directions all work with no signal, in basements and lift lobbies. Download other cities before a trip abroad.", "s1.jpg", "Downloading cities for offline use"),
    ],
    cards_h2="And places to go",
    cards=[
        ("🌳", "Parks and playgrounds", "Parks, nature playgardens and playgrounds from NParks and OpenStreetMap."),
        ("🌧️", "Rain-aware ideas", "An idea card checks NEA's 2-hour forecast: rain nearby means indoor picks."),
        ("🍜", "Hawker centres", "Plus libraries, community clubs, sports centres and heritage sites."),
        ("📝", "Your own notes", "Lift lobby and letter-box notes, kept only on your phone."),
    ],
    privacy=("Your notes and location stay on your phone.", "No account, no ads, no tracking. Block data is built into the app; only live car park lots, the weather and Look Around use the internet, and none of them send your location to us. Notes are shared only when you tap Share."),
    price_note="free, including the block finder; optional GoSG Map Plus subscription for delivery runs over 6 stops, unlimited downloaded areas and saved places, and GPX export",
    facts=[
        ("Coverage", "13,221 HDB blocks with official positions and postal codes, 2,276 HDB car parks, 613 MRT/LRT exits, 177 primary schools"),
        ("Data sources", f"HDB, LTA, MOE, MOH, NEA, NParks, NHB, STB, NLB, PA and SportSG datasets from {_DGS}, under the {_SODL}; map data © <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a> contributors (ODbL)"),
        ("Not affiliated", "An independent app; not affiliated with HDB or any government agency"),
        ("Limits", "Lift lobbies and letter boxes aren't in any public data, so they're never drawn. P1 distances are straight-line estimates; resale prices are a monthly snapshot"),
        ("Formerly", "Lorong: Offline Maps &amp; GPS (same app, renamed in version 1.3)"),
    ],
    faq=[
        ("How do I find an HDB block by postal code?", "Every HDB block has its own 6-digit postal code. In GoSG Map, type it (for example 560406) and the map flies to that block and shows its number, address, car parks and nearest MRT exit. You can also type the block and street, like “Blk 406 AMK Ave 10”."),
        ("How do I check the remaining lease of my HDB block?", "Open the block in GoSG Map: the card shows the month the lease ends and the years left, worked out from the remaining lease recorded in HDB's registered resale transactions on data.gov.sg. It's shown for the 9,700+ blocks with a resale since 2017. For your own flat, the official figure is in your HDB account on the HDB website."),
        ("Which primary schools are within 1 km of my block?", "The block card lists primary schools within 1 km and 1–2 km, measured in a straight line from the block. MOE's P1 registration uses SLA's measurement from the home address to the school boundary, so GoSG Map flags any school within about 100 m of the 1 km or 2 km line; check those on OneMap before you register."),
        ("Where do I park when visiting an HDB block?", "GoSG Map shows the HDB car parks that serve the block, nearest first, with type, free parking hours, night parking, height limit and live free lots from data.gov.sg when you're online."),
        ("How do I tell a Grab driver or delivery rider where to drop off?", "Open your block and tap Share: it sends the address, the nearest car park and MRT exit, and a pin that opens in Apple Maps or Google Maps. Stand at the right gate first to pin the exact spot."),
        ("Does GoSG Map show lift lobbies and letter boxes?", "No. Lift lobby and letter-box positions aren't in any public data, so the app never guesses. You can add your own notes; they stay on your phone unless you choose to share them."),
        ("Recent HDB resale prices for a block: where can I see them?", "On the block card: the median price by flat type over the last 24 months, a monthly trend for the street and the latest registered sales, from HDB resale data on data.gov.sg. If the block has fewer than 3 sales, the street is used instead."),
        ("Is GoSG Map an official HDB app?", "No. It's an independent app by Best Apps Club, not affiliated with HDB or any government agency. It uses government open data under the Singapore Open Data Licence, with attribution in the app."),
        ("Is GoSG Map free? Does it work offline?", "Yes, the block finder is free and works offline: blocks, search and directions are built in. Live car park lots, the weather and Look Around need internet. GoSG Map Plus is an optional subscription for delivery runs over 6 stops, unlimited downloaded areas and saved places, and GPX export."),
        ("What happened to Lorong?", "It's the same app, renamed GoSG Map in version 1.3 when the HDB block finder was added. Offline maps of Singapore and 60+ cities are still there."),
    ],
    related=["bus", "neighbour", "explore", "psle"],
    extra_cards=[("/map/b/", "Web · every HDB block", "Look up any HDB block", "A page for each of 13,221 blocks: lease, resale prices, car parks, MRT and schools."),
                 ("/run/", "Web · free tool", "3D replay of your run", "Drop a GPX from Strava, Garmin or Apple Watch and get a city flyover video to share.")],
    extra_html=('<section id="lookup"><div class="wrap narrow"><p class="eyebrow">On the web</p><h2>Look up any HDB block</h2>'
                '<p class="lead dark">Every HDB block has a page on this site: year built, remaining lease, recent resale prices, the car parks that serve it with live free lots, the nearest MRT exit and bus stop, and primary schools within 1 km and 2 km. '
                'Try <a href="/map/b/560406/">Blk 406 Ang Mo Kio Ave 10</a>, or <a href="/map/b/">browse all blocks by town and street</a>.</p>'
                '<p class="lead dark">Also free on the web: <a href="/run/">turn a run, walk or ride (GPX, TCX or FIT) into a 3D city flyover video</a>. Your file stays in your browser.</p></div></section>'),
    final="Find the block. Send the pin.",
    footer="Find any HDB block in Singapore by Blk number or postal code. Not affiliated with HDB or any government agency.",
    credit="Contains information from data.gov.sg under the Singapore Open Data Licence v1.0 · Map data © OpenStreetMap contributors",
    css=(".mock{background:var(--surface);border:1px solid var(--line);border-radius:22px;box-shadow:var(--shadow);padding:18px 18px 14px;max-width:340px;width:100%;justify-self:center;font-size:14px}"
         ".row.flip .mock{order:-1}.mock .mq{background:var(--surface2);border-radius:12px;padding:8px 12px;color:var(--muted);margin-bottom:12px}"
         ".mock .mq span{margin-right:6px}.mock .mt{font-weight:700;font-size:17px;color:var(--text)}.mock .ms{color:var(--muted);margin:2px 0 10px;font-size:13px}"
         ".mock dl{border-top:1px solid var(--line);padding-top:6px}.mock dt{font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em;margin-top:8px}.mock dd{color:var(--muted)}"
         ".mock pre{white-space:pre-wrap;word-break:break-word;font:13px/1.5 ui-monospace,Menlo,monospace;background:var(--surface2);border-radius:12px;padding:12px;margin-top:10px;color:var(--text)}"
         ".mock figcaption{font-size:12px;color:var(--muted);margin-top:10px}.row .mock p{font-size:inherit;max-width:none}.row:has(.mock){grid-template-columns:1fr 320px}.row.flip:has(.mock){grid-template-columns:320px 1fr}"
         "@media (max-width:880px){.row .mock{order:0!important}}"),
    og_title="GoSG Map\nHDB Block Finder", og_sub="Blk number or postal code · car parks\nlease · schools · Free for iPhone",
)

# ---------------------------------------------------------------- Spotlens
APPS["spotlens"] = dict(
    slug="spotlens", id=6833516514, store=None, name="Spotlens", legal="spotlens", has_terms=True,
    category="UtilitiesApplication", kicker="Utilities · Identify", blurb="Identify plants, insects, mushrooms, coins and more from one photo.",
    theme=theme("#1f7a55", bg="#ffffff", soft="#e9f4ef", ink="#10201a", muted="#526158", line="#d8eae1", shadow="rgba(15,70,45,.16)"),
    title="Spotlens – Identify plants, insects, coins & more by photo",
    desc="Identify plants, insects, mushrooms, coins and antiques from one photo: box what you mean, get names, facts and care tips. 3 free scans a day.",
    eyebrow="Identify anything with a photo",
    h1="Point. Box.<br><em>Know what it is.</em>",
    lead="Snap a photo, drag the box around the thing you mean, and Spotlens tells you what it is, like a friendly field guide.",
    cta_note="Free · 3 scans a day · iPhone · iOS 26",
    chips=["Plants &amp; insects", "Mushrooms", "Coins &amp; cards", "No account"],
    summary="<b>Spotlens: Identify Anything</b> is an iPhone app by Best Apps Club that identifies plants, flowers, trees, insects, animals, mushrooms, coins, trading cards, antiques and everyday objects from one photo, with names, an honest confidence level, key facts, care and safety notes. 3 free scans a day with no account; Spotlens Pro removes the daily limit.",
    hero=["s1.jpg", "s2.jpg"], hero_alt=["Boxing a flower in a photo to identify it", "Spotlens result with name, confidence and key facts"],
    ops=["Identifies", "Plants", "Insects", "Animals", "Mushrooms", "Coins", "Antiques"],
    features_eyebrow="How it works", features_h2="Answers you can use",
    rows=[
        ("Box it", "Only what's in the box.", "Drag the box around just the thing you want identified. Spotlens finds the subject for you, so busy photos still get the right answer.", "s1.jpg", "Framing a subject with the box"),
        ("Result", "Names, facts and an honest confidence.", "Common and scientific names, key facts (origin, size, habitat, era), plant care, safety notes, look-alikes and rough value ranges for coins and cards.", "s2.jpg", "Identification result"),
        ("Scanning", "Not sure? It says so.", "When the photo isn't clear enough, Spotlens says so and suggests a better shot.", "s3.jpg", "Spotlens analysing a photo"),
        ("History", "Every find, saved on your iPhone.", "Search, filter by type and star the finds you want to keep. Share a card with friends.", "s5.jpg", "Spotlens history of finds"),
    ],
    cards=[
        ("🌿", "Plant care", "Light, water, soil and temperature."),
        ("⚠️", "Safety notes", "For plants, insects and animals."),
        ("🪙", "Rough values", "Coins, cards and antiques; a guide, not an appraisal."),
        ("💬", "Follow-up questions", "“Is it toxic to cats?” Ask about any find."),
    ],
    privacy=("Nothing leaves your phone until you tap Identify.", "Only the boxed part of the photo is sent for identification, after you agree, and it isn't stored. No account, no ads, no tracking. Your history stays on your device."),
    price_note="3 free scans a day; optional Spotlens Pro (yearly with a 3-day trial, or weekly)",
    facts=[("Important", "AI identifications can be wrong. Never eat a wild plant, mushroom or berry based on an app.")],
    faq=[
        ("What app can identify a plant or insect from a photo?", "Spotlens identifies plants, flowers, trees, insects, animals and mushrooms (and coins, cards and antiques) from one photo. Box the part you mean and it returns names, a confidence level and key facts."),
        ("Is Spotlens free?", "You get 3 free scans every day with no account. Spotlens Pro removes the daily limit (fair use) and allows more follow-up questions."),
        ("Can I trust it to tell me if a mushroom is safe to eat?", "No. Identifications are made by AI and can be wrong. Never eat a wild plant, mushroom or berry based on an app."),
        ("Is my photo stored?", "Only the boxed part is sent, only after you tap Identify and agree, and it isn't stored. Your history stays on your iPhone."),
        ("Which iPhones does it run on?", "iPhones on iOS 26 or later."),
    ],
    related=["explore", "lookoo", "mezo"],
    final="Curious? Point your camera.",
    footer="Identify anything from one photo. AI identifications can be wrong.",
    og_title="Spotlens\nIdentify anything", og_sub="Plants · Insects · Mushrooms · Coins\nFree to try on iPhone",
)

# ---------------------------------------------------------------- NoteBuddy
APPS["notebuddy"] = dict(
    slug="notebuddy", id=6759379770, store=None, name="NoteBuddy", legal="VoiceNotes", has_terms=True,
    category="ProductivityApplication", kicker="Productivity · Voice notes", blurb="Talk, and get a transcript, summary and to-dos. Free, unlimited on-device notes.",
    theme=theme("#2e53bf", bg="#ffffff", soft="#ebf0fb", ink="#121a2e", muted="#555f75", line="#dbe3f5", shadow="rgba(30,60,160,.15)"),
    title="NoteBuddy – Voice to text notes, AI summary & meeting notes",
    desc="Turn speech into notes on iPhone: on-device transcription, summary, to-dos and tags. Free and unlimited for notes made on your iPhone.",
    eyebrow="Voice to text notes",
    h1="Just talk.<br><em>Get clear notes.</em>",
    lead="Tap record and talk. Get a transcript, a summary, to-dos and tags in seconds, for meetings, lectures, doctor visits and ideas.",
    cta_note="Free · iPhone &amp; Apple Watch · No account",
    chips=["On-device transcription", "Summaries &amp; to-dos", "Many languages", "Apple Watch"],
    summary="<b>NoteBuddy: Voice to Text Notes</b> is an iPhone app by Best Apps Club that turns speech into organised notes: transcription runs on the iPhone, then you get a summary, action items and tags. Notes made on your iPhone are free and unlimited with no time limit; NoteBuddy Pro adds 3 hours of cloud AI notes a day plus photo and link notes. No account needed.",
    hero=["s1.jpg", "s2.jpg"], hero_alt=["Recording a voice note", "Notes list with summaries"],
    ops=["Shapes notes for", "Meetings", "Lectures", "Doctor visits", "Interviews", "Calls"],
    features_eyebrow="Features", features_h2="From voice to notes you can use",
    rows=[
        ("Record", "Transcribed on your iPhone.", "Speak English, Chinese, Japanese, Korean, Spanish, French, German, Malay and more; the language is detected automatically. Record a quick note from your Apple Watch too.", "s1.jpg", "NoteBuddy recording screen"),
        ("Notes", "Summary, to-dos and tags.", "NoteBuddy pulls out action items and tags, and you can search across titles, transcripts, summaries and to-dos.", "s2.jpg", "NoteBuddy notes list"),
        ("Lectures", "A summary shaped for the moment.", "It recognises meetings, lectures, doctor visits, interviews, phone calls and brainstorms, and shapes the summary to match.", "s3.jpg", "A lecture note with a structured summary"),
        ("Meetings", "Minutes, emails, bullet points.", "Rewrite a note as an email, a message, meeting minutes, bullet points, a journal entry or a social post, or translate it.", "s5.jpg", "A meeting note with action items"),
    ],
    cards=[
        ("💬", "Ask AI", "Ask questions about any note."),
        ("📷", "Photo to note (Pro)", "Turn text in a photo into a note."),
        ("🔗", "Link summaries (Pro)", "Paste a link, get the key points."),
        ("🔑", "Your own AI key", "Add your own provider key and skip the daily limit."),
        ("⌚", "Apple Watch", "Record a quick note from your wrist."),
        ("📋", "Markdown", "Copy any note as Markdown."),
    ],
    privacy=("Transcription happens on your iPhone.", "No account needed. Recording and transcription run on your iPhone. AI features use a cloud AI service, or Apple Intelligence on supported devices when you're offline."),
    price_note="free and unlimited for notes made on your iPhone; optional NoteBuddy Pro (monthly or yearly)",
    facts=[("Transcription", "On the iPhone, automatic language detection")],
    faq=[
        ("What is the best free voice to text notes app for iPhone?", "NoteBuddy is one option: notes made on your iPhone are free and unlimited, with a full transcript and summary and no time limit. Compare it with Apple's built-in Voice Memos transcription to see which fits."),
        ("Can NoteBuddy summarise a meeting or lecture?", "Yes. It recognises meetings, lectures, interviews and calls, writes a summary to match, and pulls out action items."),
        ("Does it work in Chinese or Malay?", "Yes. It detects English, Chinese, Japanese, Korean, Spanish, French, German, Malay and more automatically."),
        ("Is my recording uploaded?", "Transcription runs on your iPhone. AI features such as rewrite and Ask AI use a cloud AI service, or Apple Intelligence on supported devices."),
        ("What does Pro add?", "3 hours of AI notes per day, photo-to-note and link summaries. Monthly or yearly; you can also bring your own AI key instead."),
    ],
    related=["tapewell", "upword", "pocketgb"],
    final="Say it once. Keep it organised.",
    footer="Voice to text notes with summaries and to-dos. Transcription runs on your iPhone.",
    og_title="NoteBuddy\nJust talk, get notes", og_sub="Transcript · Summary · To-dos\nFree for iPhone",
)

# ---------------------------------------------------------------- Tapewell
APPS["tapewell"] = dict(
    slug="tapewell", id=6840544282, store=None, name="Tapewell", legal="tapewell", has_terms=False,
    category="UtilitiesApplication", kicker="Utilities · Recorder", blurb="A voice recorder that never loses a recording. Free, unlimited, no ads.",
    theme=theme("#b23a48", bg="#ffffff", soft="#f8ecee", ink="#1f1418", muted="#625459", line="#efdde0", shadow="rgba(90,20,40,.16)"),
    title="Tapewell – Voice recorder that never loses a recording",
    desc="Free iPhone voice recorder: unlimited recordings, background recording, bookmarks, trim and crash-safe audio that survives a dead battery.",
    eyebrow="Voice recorder for iPhone",
    h1="Tap record.<br><em>Nothing gets lost.</em>",
    lead="It records at once, keeps going when the screen locks, pauses for calls and picks up after. Even a crash or a dead battery leaves you a playable recording.",
    cta_note="Free · iPhone &amp; iPad · No account",
    chips=["Unlimited &amp; free", "Crash-safe", "Bookmarks", "No ads"],
    summary="<b>Tapewell: Voice Recorder</b> is a free iPhone and iPad voice recorder by Best Apps Club. Recording is unlimited and crash-safe: audio is written as you record, so a crash, dead battery or force-quit still leaves a playable file. Free includes background recording, bookmarks, trim, search and M4A sharing; Tapewell Pro adds on-device transcripts, volume boost and WAV export. No ads, no account, no network requests.",
    hero=["s1.jpg", "s5.jpg"], hero_alt=["Tapewell recording screen", "A recording marked Recovered after the app was closed"],
    ops=["Free, with no limits", "Background", "Bookmarks", "Trim", "Search", "Files app"],
    features_eyebrow="Features", features_h2="Built around one promise",
    rows=[
        ("Record", "Starts the moment you tap.", "Records at once, keeps going with the screen locked, pauses for phone calls and resumes after. Three quality settings.", "s1.jpg", "Tapewell recording with a live waveform"),
        ("Library", "Find it later.", "Rename, favourite, add notes, and search titles, notes and transcripts. Recordings live in the Files app, never locked inside Tapewell.", "s2.jpg", "List of recordings"),
        ("Playback", "Scrub, skip, bookmark.", "Waveform scrubbing, skip 15 seconds, playback speed, and bookmarks while you record and while you listen.", "s3.jpg", "Recording detail with waveform and bookmarks"),
        ("Trim", "Keep the part that matters.", "Trim into a new copy, so the original is always safe.", "s4.jpg", "Trimming a recording"),
        ("Recovered", "Even after a crash.", "Audio is written to your device as you record. After a crash, a dead battery or a force-quit, the recording is there, marked “Recovered”.", "s5.jpg", "A recovered recording"),
    ],
    cards=[
        ("📝", "Transcripts (Pro)", "Made on your device, in many languages."),
        ("🔊", "Volume boost (Pro)", "Lift quiet recordings without clipping."),
        ("🎚️", "WAV export (Pro)", "And skip silences on playback."),
        ("🗑️", "Recently Deleted", "Recordings are kept for 30 days."),
    ],
    privacy=("No account, no ads, no tracking.", "The app makes no network requests of its own. Audio and transcripts stay on your device."),
    price_note="free with no limits; optional Tapewell Pro yearly (7-day free trial) or lifetime",
    facts=[("Formats", "M4A; WAV export with Pro")],
    faq=[
        ("What is a reliable voice recorder app for iPhone?", "Tapewell is built so recordings aren't lost: audio is written as you record, so even a crash or dead battery leaves a playable file. It also keeps recording with the screen locked and resumes after calls."),
        ("Is Tapewell free?", "Yes: unlimited recordings of any length, background recording, bookmarks, trim and sharing are free. Pro adds transcripts, volume boost, WAV export and silence skipping."),
        ("Can it record with the screen off?", "Yes, it keeps recording when the screen locks, with lock-screen controls."),
        ("Can I transcribe recordings?", "Yes, with Tapewell Pro. Transcripts are made on your device in many languages."),
        ("Where are my recordings stored?", "On your device, in the Files app, so you can move them anywhere."),
    ],
    related=["notebuddy", "pocketgb", "mezo"],
    final="Record it once. Keep it for good.",
    footer="A voice recorder that never loses a recording. No ads, no account.",
    og_title="Tapewell\nNothing gets lost", og_sub="Unlimited · Crash-safe · No ads\nFree voice recorder for iPhone",
)

# ---------------------------------------------------------------- Phonics Explorer
APPS["phonics"] = dict(
    slug="phonics", id=6758260197, store=None, name="Phonics Explorer", legal="phonicsexplorer", has_terms=True,
    category="EducationalApplication", kicker="Kids · Reading", blurb="From letter sounds to first sentences, 5 minutes a day. Ages 4 to 7.",
    theme=theme("#2f6b4a", bg="#fffcf5", soft="#f5efdf", ink="#1b241d", muted="#5c6358", line="#ece3cd", shadow="rgba(60,60,20,.15)"),
    title="42 Phonics Sounds in Order: Chart & App | Phonics Explorer",
    desc="The 42 letter sounds in teaching order, with words, tricky words and stories for each group, plus an app that teaches them in 5 minutes a day.",
    eyebrow="Phonics for K1, K2 and P1",
    h1="Letter sounds to first sentence,<br><em>5 minutes a day.</em>",
    lead="Phonics Explorer follows the Jolly Phonics order used in many Singapore and Malaysia kindergartens: 42 sounds in 7 groups, from s a t i p n to qu ou oi ue er ar. <a href=\"#sounds\">See the sound chart</a>.",
    cta_note="Free to start · iPhone &amp; iPad · No ads",
    chips=["42 sounds", "21 decodable stories", "Works offline", "No subscription"],
    summary="<b>Phonics Explorer: Learn to Read</b> is an iPhone and iPad phonics app by Best Apps Club for ages 4 to 7 (preschool, kindergarten and first grade; K1 to P1 in Singapore). Each day it builds a 5-minute lesson from the child's progress: one new sound, review, word building and one sentence, plus 21 decodable stories with read-along. Groups 1 and 2 are free forever; a one-time Full Unlock opens groups 3 to 7. No ads, no account.",
    hero=["s1.jpg", "s4.jpg"], hero_alt=["Reading map with the 7 phonics groups", "A decodable story with read-along highlighting"],
    ops=["Jolly Phonics order", "s a t i p n", "c k e h r m d", "…", "qu ou oi ue er ar"],
    features_eyebrow="Today's 5 minutes", features_h2="A short lesson, built from your child's progress",
    rows=[
        ("Reading map", "Seven areas, one at a time.", "The 7 sound groups are areas on a map. Master one and the next opens. Grown-ups can open every area for a child who already knows the early sounds.", "s1.jpg", "The phonics reading map"),
        ("New sound", "One new sound a day.", "With its action word and letter tracing. Spaced repetition brings shaky sounds back sooner.", "s2.jpg", "Learning a new letter sound"),
        ("Build words", "Sound tiles, then blend.", "Build 3 words from sound tiles, then hear them blended.", "s3.jpg", "Building a word from sound tiles"),
        ("Stories", "21 decodable stories.", "Every word can be sounded out with the groups learned so far, or is a tricky word taught in that group. Words light up as a natural voice reads, and in “My turn” your child reads aloud and the words tick green.", "s4.jpg", "A decodable story with read-along"),
        ("Weekly report", "What to practise next week.", "Sounds mastered, sounds often wrong, and next week's focus.", "s6.jpg", "Weekly report for parents"),
    ],
    cards=[
        ("🎉", "First sentence card", "Share with family when your child reads their first sentence."),
        ("🔊", "Real phoneme sounds", "Recorded sounds and a natural voice, all offline."),
        ("🃏", "Sound cards and quiz", "Plus tricky words, word builder and tracing."),
        ("🔒", "Parental gate", "Purchases and links sit behind a parental gate."),
    ],
    privacy=("Listening runs on the device.", "In “My turn”, speech is checked on the iPhone; nothing is recorded or sent anywhere. No ads, no account."),
    price_note="groups 1–2 free forever; one-time Full Unlock with Family Sharing, no subscription",
    facts=[("Method", "Synthetic phonics in Jolly Phonics order, 42 sounds in 7 groups"), ("Age", "4 to 7: preschool, kindergarten and first grade (K1, K2 and P1 in Singapore; Reception and Year 1 in the UK)"), ("Affiliation", "Not affiliated with Jolly Learning, the publisher of Jolly Phonics")],
    extra_html="""<section id="sounds"><div class="wrap">
  <p class="eyebrow">Sound chart</p><h2>The 42 phonics sounds, in teaching order</h2>
  <p class="lead dark">Teach s, a, t, i, p, n first. With those six sounds a child can already read sat, pin and tap. Then add one group at a time and only give words made from sounds already taught.</p>
  <div style="overflow-x:auto"><table style="border-collapse:collapse;min-width:720px;width:100%;font-size:15px;text-align:left" class="sounds">
  <thead><tr><th>Group</th><th>Sounds</th><th>Words they can now read</th><th>Tricky words to learn by sight</th><th>Stories in the app</th></tr></thead><tbody><tr><th scope="row">1</th><td><b>s, a, t, i, p, n</b></td><td>sat, pin, tap</td><td>I, the</td><td>Pip Naps · Spin, Pan, Spin · Tap It, Pat</td></tr><tr><th scope="row">2</th><td><b>c k, e, h, r, m, d</b></td><td>red, hen, kick</td><td>he, she, me, we, be</td><td>The Red Hat · Ten Hens · Kit and the Rat</td></tr><tr><th scope="row">3</th><td><b>g, o, u, l, f, b</b></td><td>bus, dog, frog</td><td>was, to, do, are</td><td>The Big Bus · Bob the Dog · Meg and the Frog</td></tr><tr><th scope="row">4</th><td><b>ai, j, oa, ie, ee, or</b></td><td>rain, boat, tree</td><td>all, you, your, come, some, said, here, there, they</td><td>Rain Is Here · A Goat on a Boat · A Pie for Gran</td></tr><tr><th scope="row">5</th><td><b>z, w, ng, v, oo (two sounds: book, moon)</b></td><td>ring, van, zoo</td><td>go, no, so, my, one, by, only, old, like, have, live, give</td><td>A Trip to the Zoo · The Lost Ring · Swim, Swim!</td></tr><tr><th scope="row">6</th><td><b>y, x, ch, sh, th (two sounds: this, thin)</b></td><td>fish, chips, box</td><td>little, down, what, when, why, where, which, who, again</td><td>Fish and Chips · The Ship in the Fog · A Box for Chen</td></tr><tr><th scope="row">7</th><td><b>qu, ou, oi, ue, er, ar</b></td><td>quack, coin, car</td><td>could, should, would, their, people, Mr, Mrs, looked, called, asked</td><td>Quack in the Park · A Coin in the Soil · The Blue Car</td></tr></tbody></table></div>
  <p class="updated">This is the order taught in Jolly Phonics. Tricky words and stories are the ones Phonics Explorer uses in each group.</p>
</div><style>.sounds th,.sounds td{padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}</style></section>
""",
    faq=[
        ("In what order should I teach letter sounds?", "Start with s, a, t, i, p, n, because they make many short words such as sat, pin and tap. Then teach c k, e, h, r, m, d; g, o, u, l, f, b; ai, j, oa, ie, ee, or; z, w, ng, v, oo; y, x, ch, sh, th; and qu, ou, oi, ue, er, ar. That is the Jolly Phonics order, 42 sounds in 7 groups. The <a href=\"#sounds\">sound chart</a> lists words for each group."),
        ("My child guesses words instead of reading them. What helps?", "Practise saying each sound and blending them: p-e-t, pet. Use short books where every word is made from sounds your child already knows (decodable stories), so there is nothing to guess from a picture. A few minutes every day works better than one long session a week."),
        ("Should I teach letter names or letter sounds first?", "For reading, letter sounds are what a child blends: /s/ /a/ /t/ makes sat, while the names ess, ay, tee do not. Phonics programmes usually teach sounds first and names alongside or after."),
        ("What age is Phonics Explorer for?", "Ages 4 to 7: preschool, kindergarten and first grade in the US, K1 to P1 in Singapore, Reception and Year 1 in the UK."),
        ("What is a good phonics app for kindergarten kids in Singapore?", "Phonics Explorer follows the Jolly Phonics order used in many Singapore and Malaysia kindergartens, with a 5-minute daily lesson, word building and decodable stories for K1 to P1."),
        ("How much does Phonics Explorer cost?", "Groups 1 and 2 (12 sounds, 6 stories) are free forever. One Full Unlock opens groups 3 to 7; it's a one-time purchase with Family Sharing, not a subscription."),
        ("What are decodable stories?", "Stories where every word can be sounded out using only the sounds learned so far, plus a few tricky words taught in that group. Phonics Explorer has 21, three per group, checked by a script."),
        ("Is my child's voice recorded?", "No. In My turn, listening runs on the device; nothing is recorded or sent."),
        ("Does it work offline?", "Yes. The phoneme sounds and the reading voice are built in."),
    ],
    related=["lookoo", "24math", "psle"],
    final="Five minutes today. Reading tomorrow.",
    footer="Phonics in Jolly Phonics order for K1, K2 and P1. No ads, no account.",
    og_title="Phonics Explorer\nLearn to read, 5 min a day", og_sub="42 sounds · 21 decodable stories\nFor K1, K2 and P1 · iPhone and iPad",
)

# ---------------------------------------------------------------- 24 Math
APPS["24math"] = dict(
    slug="24math", id=6758396505, store=None, name="24 Math Master", legal="24mathmaster", has_terms=True,
    category="GameApplication", kicker="Games · Maths", blurb="The 24 card game: make 24 from 4 numbers. 500+ puzzles, works offline.",
    theme=theme("#e85d12", bg="#ffffff", soft="#fff1e6", ink="#24160c", muted="#6b5a4c", line="#f6e0cf", shadow="rgba(140,60,10,.16)"),
    title="24 Math Master – The 24 game: make 24 from 4 numbers",
    desc="Play the classic 24 math game: use + − × ÷ to make 24 from 4 numbers. 500+ puzzles, 5 levels, timed mode and hints. Free, works offline.",
    eyebrow="The classic 24 game",
    h1="Four numbers.<br><em>Make 24.</em>",
    lead="Use +, −, × and ÷ to combine all four numbers into exactly 24. Simple to learn, hard to master, and great mental-maths practice.",
    cta_note="Free · iPhone &amp; iPad · Works offline",
    chips=["500+ puzzles", "5 levels", "Hints", "Offline"],
    summary="<b>24 Math Master</b> is a free iPhone and iPad version of the classic 24 game by Best Apps Club: combine four numbers with +, −, × and ÷ to make exactly 24, using each number once. 500+ handcrafted puzzles across 5 levels, Practice, Timed and Challenge modes, hints and undo. Works offline, no account. For ages 6 and up.",
    hero=["s3.jpg", "s1.jpg"], hero_alt=["A 24 puzzle: 8, 3, 1 and 9 with operator buttons", "Choose a level from Beginner to Expert"],
    ops=["How to play", "4 numbers", "+ − × ÷", "Use each once", "= 24"],
    features_eyebrow="How it plays", features_h2="Mental maths, as a game",
    rows=[
        ("Puzzle", "Tap, combine, make 24.", "Pick two numbers and an operator to combine them. Keep going until one number is left. Undo any move, or ask for a hint.", "s3.jpg", "A 24 Math Master puzzle"),
        ("5 levels", "From Beginner to Expert.", "Beginner is perfect for kids learning arithmetic; Expert is for true maths masters.", "s1.jpg", "Level selection"),
        ("Challenge", "Unlock puzzle after puzzle.", "Consecutive puzzles that get harder as you go, with progress tracking and statistics.", "s2.jpg", "Expert level puzzle grid"),
        ("You got 24!", "Score points, keep going.", "Solve it and collect points; then on to the next puzzle.", "s4.jpg", "Puzzle solved screen"),
    ],
    cards=[
        ("🧘", "Practice", "No timer; learn at your own pace."),
        ("⏱️", "Timed", "Race against the clock."),
        ("🏆", "Challenge", "Consecutive puzzles, rising difficulty."),
        ("📶", "Offline", "Works anywhere, no account."),
    ],
    privacy=("No account needed.", "24 Math Master works completely offline. Read how data is handled in the privacy policy linked below."),
    facts=[("Example", "8, 3, 8, 1 → (8 ÷ 8 + 1) × 3 × 8 = 24"), ("Age", "6 and up; good for maths competition practice")],
    faq=[
        ("How do you play the 24 game?", "You get four numbers. Use +, −, × and ÷ to combine all four, each exactly once, so the result is 24. For example 8, 3, 8, 1 → (8 ÷ 8 + 1) × 3 × 8 = 24."),
        ("Is there a 24 game app for kids?", "Yes. 24 Math Master starts at a Beginner level for children learning arithmetic and goes up to Expert. It works offline with no account."),
        ("Is 24 Math Master free?", "Yes, it's free on the App Store."),
        ("Is every 24 puzzle solvable?", "The 500+ puzzles in the app are handcrafted so each one can make 24; use a hint if you're stuck."),
        ("Does the 24 game help with maths?", "It practises mental arithmetic, order of operations and logical thinking, and is often used in classrooms and maths competitions."),
    ],
    related=["phonics", "psle", "lookoo"],
    final="Can you make 24?",
    footer="The classic 24 maths puzzle for iPhone and iPad.",
    og_title="24 Math Master\nFour numbers. Make 24.", og_sub="500+ puzzles · 5 levels · Offline\nFree for iPhone and iPad",
)

for _a in APPS.values():
    _a.setdefault("cta_note", "")

# ---------------------------------------------------------------- Punch
APPS["punch"] = dict(
    slug="punch", id=6842811992, store=None, name="Punch: Cute Sticker Maker", legal="peelie", has_terms=False,
    category="PhotographyApplication", kicker="Photo · Stickers", blurb="Turn the photos that make you smile into stickers in one tap: pets, friends, family. Cut-out happens on your iPhone.",
    theme=theme("#ff5a7a", bg="#ffffff", soft="#fff0f3", ink="#2a1520", muted="#6b5560", line="#fbe0e7", shadow="rgba(220,60,100,.16)"),
    title="Punch – Turn your photos into cute stickers for iMessage & WhatsApp",
    desc="Turn photos of your pets, friends and family into stickers in one tap. The cut-out happens on your iPhone. Send them in iMessage, WhatsApp or Telegram.",
    eyebrow="Sticker maker for iPhone",
    h1="The photos that make you smile.<br><em>Now as stickers.</em>",
    lead="Your dog's silliest face, your bestie mid-laugh, your baby's first grin. Pick a photo, and Punch lifts them out and draws the white sticker outline for you.",
    cta_note="One-time purchase · No ads · No account · No watermark",
    chips=["One-tap cut-out", "iMessage &amp; WhatsApp", "Add words", "10 languages"],
    summary="<b>Punch: Cute Sticker Maker</b> is an iPhone app by Best Apps Club that turns photos into stickers. Pick or take a photo and it lifts the person, pet or object out of it on your iPhone (nothing is uploaded), adds a white sticker outline, and lets you add words, a shadow or a colour background. Stickers appear in the iMessage sticker drawer, go to WhatsApp as a pack, or share as 512 px PNG for Telegram. One-time purchase; no ads, no account, no watermark.",
    hero=["s1.jpg", "s2.jpg"], hero_alt=["A friend's photo turned into a sticker in Punch", "Your own sticker pack in Punch"],
    ops=["One tap", "Outline", "Words", "iMessage", "WhatsApp", "Telegram"],
    features_eyebrow="How it works", features_h2="From photo to sticker in seconds",
    rows=[
        ("Cut-out", "One tap, and they pop out.", "Pick a photo or take one. Punch lifts the person, pet or object out of the background right on your iPhone and draws a white sticker outline round it.", "s1.jpg", "A photo turned into a sticker with a white outline"),
        ("Your pack", "Your own sticker pack.", "Every sticker you make lands in your collection, ready to send again whenever the moment comes.", "s2.jpg", "A grid of the user's own stickers"),
        ("Words", "Make the group chat laugh.", "Add a caption, a shadow or a colour background, so the sticker says exactly what you mean.", "s3.jpg", "Adding words to a sticker"),
        ("Send", "Send it anywhere.", "Your stickers appear in the iMessage sticker drawer, become a WhatsApp pack with a tap, or share as PNG for Telegram and other apps.", "s4.jpg", "Sending a sticker in a chat"),
        ("Friends", "Be the funny one in the chat.", "Stickers of the people and pets your friends know get the best reactions.", "s5.jpg", "Friends laughing at a sticker"),
    ],
    cards=[
        ("🔒", "Nothing uploaded", "The cut-out uses Apple's on-device subject lifting."),
        ("💬", "iMessage drawer", "New stickers show up there automatically."),
        ("🟢", "WhatsApp pack", "Your newest stickers become one pack with a tap."),
        ("🌏", "10 languages", "English, 中文, Español, Português, Français, Deutsch, 日本語, 한국어, العربية, Bahasa Indonesia."),
    ],
    privacy=("Your photos stay on your iPhone.", "The cut-out runs on your iPhone with Apple's subject lifting, so your photos are never uploaded. No account, no ads, no tracking."),
    price_note="a one-time purchase; no subscription, no ads",
    facts=[("Privacy", "Photos are processed on the device; nothing is uploaded")],
    faq=[
        ("How do I make a sticker from a photo on iPhone?", "Open Punch, pick or take a photo, and tap. It lifts the subject out, adds a white outline, and saves the sticker to your pack."),
        ("Can I use the stickers in WhatsApp?", "Yes. Tap Add to WhatsApp and your newest stickers become one sticker pack."),
        ("Do the stickers work in iMessage?", "Yes. They appear in the iMessage sticker drawer automatically."),
        ("Are my photos uploaded?", "No. The cut-out runs on your iPhone with Apple's on-device subject lifting."),
        ("Is there a watermark or subscription?", "No. Punch is a one-time purchase with no subscription, no ads and no watermark."),
    ],
    related=["spotlens", "mezo", "lookoo"],
    final="Turn a smile into a sticker.",
    footer="Punch turns your own photos into stickers on your iPhone.",
    og_title="Punch\nYour photos, as stickers", og_sub="One-tap cut-out · iMessage · WhatsApp\nFor iPhone",
)
