#!/usr/bin/env python3
"""Oldground "then and now" pages: /oldground/places/<slug>.html for famous places.

Each page: the place's story (Wikipedia summary, CC BY-SA), the dated old photographs taken
within 1 km (Wikimedia Commons, each with its own author and licence) and a link to the app,
where you can stand there today in Look Around and line an old photo up with your camera.

    python3 tools/oldground_places.py          # fetch what's missing (cached) and write pages
    python3 tools/oldground_places.py --refresh

Cache: tools/oldground_places_cache.json. Places with fewer than 3 old photos are skipped.
"""
import html, json, math, re, sys, time, urllib.parse, urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "oldground" / "places"
CACHE = Path(__file__).with_name("oldground_places_cache.json")
UA = {"User-Agent": "Oldground/2.4 (https://gosgapps.com/oldground)"}
APP = "https://apps.apple.com/app/id6760963039"
APP_COPY = Path.home() / "dev/ExploreMeApp/historyApp/CodexHistory/Resources/oldground_places.json"
BASE = "https://gosgapps.com/oldground/places/"

# Singapore comes first. Its old photos are rarely geotagged on Commons, so they are found by name:
# Wikipedia title → words the photo titles use (checked 2026-12-05: each finds 3–27 dated old photos).
SG_SEARCH = {
    "Collyer Quay": "Collyer Quay", "Cavenagh Bridge": "Cavenagh Bridge", "Boat Quay": "Boat Quay",
    "Fort Canning Park": "Fort Canning", "Victoria Theatre and Concert Hall": "Victoria Memorial Hall",
    "Tanjong Pagar": "Tanjong Pagar", "Padang, Singapore": "Padang", "Singapore River": "Singapore River",
    "Thian Hock Keng": "Thian Hock Keng", "Esplanade Park": "Esplanade", "Elgin Bridge": "Elgin Bridge",
    "Sri Mariamman Temple, Singapore": "Sri Mariamman", "St Andrew's Cathedral, Singapore": "St Andrew's Cathedral",
    "Raffles Place": "Raffles Place", "Clifford Pier": "Clifford Pier", "Orchard Road": "Orchard Road",
    "Change Alley": "Change Alley", "Raffles Hotel": "Raffles Hotel",
    "Chinatown, Singapore": "Chinatown", "Sultan Mosque": "Sultan Mosque", "Telok Ayer Street": "Telok Ayer",
    "Fullerton Building": "Fullerton Building", "Armenian Church, Singapore": "Armenian Church",
    "Capitol Theatre, Singapore": "Capitol Theatre", "Singapore Botanic Gardens": "Botanic Gardens",
    "Keppel Harbour": "Keppel Harbour", "Old Supreme Court Building, Singapore": "Supreme Court",
    "City Hall, Singapore": "Municipal Building", "Bugis Street": "Bugis Street", "North Bridge Road": "North Bridge Road",
    "South Bridge Road": "South Bridge Road", "Johor–Singapore Causeway": "Causeway",
}

# (city, Wikipedia title)
PLACES = [("Singapore", t) for t in SG_SEARCH] + [
    ("London", "Tower of London"), ("London", "Tower Bridge"), ("London", "St Paul's Cathedral"),
    ("London", "Palace of Westminster"), ("London", "Westminster Abbey"), ("London", "Trafalgar Square"),
    ("London", "Piccadilly Circus"), ("London", "London Bridge"), ("London", "Buckingham Palace"),
    ("London", "Covent Garden"), ("London", "British Museum"), ("London", "Royal Exchange, London"),
    ("London", "Fleet Street"), ("London", "Oxford Street"), ("London", "Greenwich"),
    ("Edinburgh", "Edinburgh Castle"), ("Edinburgh", "Royal Mile"), ("Edinburgh", "Princes Street"),
    ("Dublin", "O'Connell Street"), ("Dublin", "Trinity College Dublin"),
    ("Paris", "Eiffel Tower"), ("Paris", "Notre-Dame de Paris"), ("Paris", "Arc de Triomphe"),
    ("Paris", "Louvre"), ("Paris", "Sacré-Cœur, Paris"), ("Paris", "Place de la Concorde"),
    ("Paris", "Pont Neuf"), ("Paris", "Champs-Élysées"), ("Paris", "Moulin Rouge"),
    ("Rome", "Colosseum"), ("Rome", "Pantheon, Rome"), ("Rome", "Trevi Fountain"),
    ("Rome", "St. Peter's Basilica"), ("Rome", "Roman Forum"), ("Rome", "Spanish Steps"), ("Rome", "Piazza Navona"),
    ("Venice", "St Mark's Basilica"), ("Venice", "Rialto Bridge"),
    ("Florence", "Ponte Vecchio"), ("Florence", "Florence Cathedral"),
    ("Barcelona", "Sagrada Família"), ("Barcelona", "La Rambla"), ("Madrid", "Puerta del Sol"),
    ("Amsterdam", "Dam Square"), ("Amsterdam", "Rijksmuseum"),
    ("Berlin", "Brandenburg Gate"), ("Berlin", "Reichstag building"), ("Berlin", "Unter den Linden"),
    ("Vienna", "St. Stephen's Cathedral, Vienna"), ("Vienna", "Vienna State Opera"),
    ("Prague", "Charles Bridge"), ("Prague", "Old Town Square"),
    ("Budapest", "Hungarian Parliament Building"), ("Budapest", "Széchenyi Chain Bridge"),
    ("Istanbul", "Hagia Sophia"), ("Istanbul", "Galata Tower"),
    ("Athens", "Parthenon"), ("Moscow", "Red Square"), ("Moscow", "Saint Basil's Cathedral"),
    ("Saint Petersburg", "Winter Palace"), ("Stockholm", "Gamla stan"), ("Copenhagen", "Nyhavn"),
    ("New York", "Brooklyn Bridge"), ("New York", "Times Square"), ("New York", "Flatiron Building"),
    ("New York", "Grand Central Terminal"), ("New York", "Statue of Liberty"), ("New York", "Empire State Building"),
    ("New York", "Wall Street"), ("New York", "Fifth Avenue"), ("New York", "Central Park"),
    ("Washington", "United States Capitol"), ("Washington", "Washington Monument"),
    ("Boston", "Faneuil Hall"), ("Chicago", "Chicago Water Tower"),
    ("San Francisco", "Golden Gate Bridge"), ("San Francisco", "Ferry Building"),
    ("Toronto", "Old City Hall (Toronto)"), ("Montreal", "Notre-Dame Basilica (Montreal)"),
    ("Hong Kong", "Victoria Harbour"), ("Shanghai", "The Bund"),
    ("Tokyo", "Nihonbashi Bridge"), ("Tokyo", "Ginza"), ("Tokyo", "Sensō-ji"),
    ("Sydney", "Sydney Harbour Bridge"), ("Melbourne", "Flinders Street railway station"),
    ("Cairo", "Great Pyramid of Giza"),
]

# Added 2026-12-05 for the countries Oldground sells best in: English-speaking, Europe's history capitals, HK/Taiwan, Japan.
PLACES += [
    ("London", "Big Ben"), ("London", "Somerset House"), ("London", "Regent Street"), ("London", "Strand, London"),
    ("London", "Leicester Square"), ("London", "Bank of England"), ("London", "Hyde Park, London"), ("London", "Monument to the Great Fire of London"),
    ("Oxford", "Radcliffe Camera"), ("Oxford", "Christ Church, Oxford"), ("Cambridge", "King's College Chapel, Cambridge"),
    ("Bath", "Roman Baths (Bath)"), ("Bath", "Royal Crescent"), ("York", "York Minster"), ("York", "The Shambles"),
    ("Edinburgh", "Holyrood Palace"), ("Edinburgh", "Scott Monument"), ("Glasgow", "George Square"),
    ("Liverpool", "Royal Liver Building"), ("Manchester", "Manchester Town Hall"), ("Canterbury", "Canterbury Cathedral"),
    ("Windsor", "Windsor Castle"), ("Wiltshire", "Stonehenge"),
    ("Dublin", "Ha'penny Bridge"), ("Dublin", "Dublin Castle"), ("Dublin", "Christ Church Cathedral, Dublin"),
    ("Dublin", "Grafton Street"), ("Dublin", "Custom House, Dublin"), ("Galway", "Eyre Square"), ("Cork", "St. Patrick's Street"),
    ("New York", "St. Patrick's Cathedral (Manhattan)"), ("New York", "Woolworth Building"), ("New York", "Ellis Island"),
    ("New York", "Stephen A. Schwarzman Building"), ("Washington", "White House"), ("Washington", "Lincoln Memorial"),
    ("Philadelphia", "Independence Hall"), ("Boston", "Massachusetts State House"), ("Boston", "Old North Church"),
    ("Chicago", "Navy Pier"), ("Chicago", "Wrigley Building"), ("San Francisco", "Lombard Street (San Francisco)"),
    ("San Francisco", "Union Square, San Francisco"), ("New Orleans", "Jackson Square (New Orleans)"), ("New Orleans", "French Quarter"),
    ("Los Angeles", "Hollywood Boulevard"), ("Seattle", "Pike Place Market"),
    ("Toronto", "Union Station (Toronto)"), ("Toronto", "St. Lawrence Market"), ("Montreal", "Old Montreal"),
    ("Quebec City", "Château Frontenac"), ("Quebec City", "Old Quebec"), ("Ottawa", "Parliament Hill"),
    ("Vancouver", "Gastown"), ("Vancouver", "Stanley Park"), ("Halifax", "Halifax Citadel"),
    ("Sydney", "Sydney Opera House"), ("Sydney", "The Rocks, New South Wales"), ("Sydney", "Queen Victoria Building"),
    ("Melbourne", "Royal Exhibition Building"), ("Melbourne", "Bourke Street"), ("Brisbane", "Brisbane City Hall"),
    ("Adelaide", "Rundle Mall"), ("Hobart", "Salamanca Place"), ("Perth", "Fremantle Prison"), ("Canberra", "Old Parliament House, Canberra"),
    ("Rome", "Castel Sant'Angelo"), ("Rome", "Piazza del Popolo"), ("Venice", "Doge's Palace"), ("Venice", "Grand Canal (Venice)"),
    ("Florence", "Palazzo Vecchio"), ("Florence", "Piazza della Signoria"), ("Milan", "Milan Cathedral"),
    ("Milan", "Galleria Vittorio Emanuele II"), ("Naples", "Castel Nuovo"), ("Pisa", "Leaning Tower of Pisa"),
    ("Pompeii", "Pompeii"), ("Verona", "Verona Arena"),
    ("Paris", "Les Invalides"), ("Paris", "Palais Garnier"), ("Paris", "Panthéon"), ("Paris", "Sainte-Chapelle"),
    ("Versailles", "Palace of Versailles"), ("Normandy", "Mont-Saint-Michel"), ("Lyon", "Basilica of Notre-Dame de Fourvière"),
    ("Marseille", "Old Port of Marseille"), ("Nice", "Promenade des Anglais"), ("Strasbourg", "Strasbourg Cathedral"),
    ("Carcassonne", "Cité de Carcassonne"), ("Reims", "Reims Cathedral"), ("Rouen", "Rouen Cathedral"),
    ("Berlin", "Berlin Cathedral"), ("Berlin", "Alexanderplatz"), ("Berlin", "Checkpoint Charlie"),
    ("Munich", "Marienplatz"), ("Munich", "Nymphenburg Palace"), ("Cologne", "Cologne Cathedral"), ("Hamburg", "Hamburg Rathaus"),
    ("Dresden", "Frauenkirche, Dresden"), ("Dresden", "Zwinger"), ("Bavaria", "Neuschwanstein Castle"),
    ("Heidelberg", "Heidelberg Castle"), ("Nuremberg", "Nuremberg Castle"),
    ("Madrid", "Plaza Mayor, Madrid"), ("Madrid", "Royal Palace of Madrid"), ("Madrid", "Gran Vía"),
    ("Barcelona", "Casa Batlló"), ("Barcelona", "Barcelona Cathedral"), ("Seville", "Seville Cathedral"),
    ("Seville", "Plaza de España (Seville)"), ("Granada", "Alhambra"), ("Córdoba", "Mosque–Cathedral of Córdoba"), ("Toledo", "Alcázar of Toledo"),
    ("Amsterdam", "Royal Palace of Amsterdam"), ("Amsterdam", "Westerkerk"), ("Amsterdam", "Amsterdam Centraal station"),
    ("The Hague", "Binnenhof"), ("Utrecht", "Dom Tower of Utrecht"), ("Kinderdijk", "Kinderdijk"),
    ("Zurich", "Grossmünster"), ("Zurich", "Bahnhofstrasse"), ("Lucerne", "Chapel Bridge"), ("Bern", "Zytglogge"),
    ("Geneva", "Jet d'Eau"), ("Montreux", "Chillon Castle"), ("Basel", "Basel Minster"),
    ("Hong Kong", "Victoria Peak"), ("Hong Kong", "Star Ferry"), ("Hong Kong", "Statue Square"), ("Hong Kong", "Peak Tram"),
    ("Hong Kong", "Clock Tower, Hong Kong"), ("Hong Kong", "Queen's Road"),
    ("Taipei", "Presidential Office Building, Taipei"), ("Taipei", "Longshan Temple (Taipei)"), ("Taipei", "Dihua Street"),
    ("Taipei", "Tamsui District"), ("Tainan", "Fort Zeelandia"), ("Tainan", "Chihkan Tower"), ("Taiwan", "Jiufen"),
    ("Tokyo", "Tokyo Station"), ("Tokyo", "Tokyo Imperial Palace"), ("Tokyo", "Asakusa"), ("Tokyo", "Ueno Park"),
    ("Kyoto", "Kiyomizu-dera"), ("Kyoto", "Kinkaku-ji"), ("Kyoto", "Gion"), ("Kyoto", "Fushimi Inari-taisha"), ("Kyoto", "Yasaka Shrine"),
    ("Nara", "Tōdai-ji"), ("Nara", "Kasuga-taisha"), ("Osaka", "Osaka Castle"), ("Osaka", "Dōtonbori"),
    ("Kamakura", "Kōtoku-in"), ("Nikkō", "Nikkō Tōshō-gū"), ("Himeji", "Himeji Castle"), ("Hiroshima", "Hiroshima Peace Memorial"),
]

# Added 2026-12-05 (2): more for the App Store's best-paying markets (US, Japan, UK, Australia, Canada, Germany,
# Switzerland, the Nordics, South Korea).
PLACES += [
    ("New York", "Rockefeller Center"), ("New York", "Chrysler Building"), ("New York", "Broadway (Manhattan)"),
    ("New York", "Coney Island"), ("New York", "Metropolitan Museum of Art"), ("New York", "Washington Square Park"),
    ("New York", "Battery Park"), ("New York", "Herald Square"), ("New York", "Union Square, Manhattan"), ("New York", "Chinatown, Manhattan"),
    ("Washington", "Library of Congress"), ("Washington", "Smithsonian Institution Building"), ("Washington", "Georgetown (Washington, D.C.)"),
    ("Philadelphia", "Liberty Bell"), ("Philadelphia", "Philadelphia City Hall"), ("Philadelphia", "Elfreth's Alley"),
    ("Boston", "Boston Common"), ("Boston", "Quincy Market"), ("Boston", "Old State House (Boston)"), ("Boston", "Beacon Hill, Boston"),
    ("Chicago", "Michigan Avenue (Chicago)"), ("Chicago", "Chicago Board of Trade Building"), ("Chicago", "Union Station (Chicago)"),
    ("San Francisco", "Market Street (San Francisco)"), ("San Francisco", "Chinatown, San Francisco"), ("San Francisco", "Alcatraz Island"),
    ("San Francisco", "Fisherman's Wharf, San Francisco"), ("San Francisco", "Palace of Fine Arts"),
    ("Los Angeles", "Olvera Street"), ("Los Angeles", "Los Angeles City Hall"), ("Los Angeles", "Santa Monica Pier"), ("Los Angeles", "Hollywood Sign"),
    ("New Orleans", "St. Louis Cathedral (New Orleans)"), ("New Orleans", "Bourbon Street"), ("New Orleans", "Canal Street (New Orleans)"),
    ("Charleston", "Rainbow Row"), ("Savannah", "Forsyth Park"), ("St. Augustine", "Castillo de San Marcos"),
    ("San Antonio", "Alamo Mission in San Antonio"), ("San Antonio", "San Antonio River Walk"),
    ("Seattle", "Pioneer Square, Seattle"), ("Seattle", "Space Needle"), ("Portland", "Pioneer Courthouse"),
    ("Denver", "Colorado State Capitol"), ("Salt Lake City", "Salt Lake Temple"), ("Las Vegas", "Fremont Street"),
    ("Detroit", "Woodward Avenue"), ("Pittsburgh", "Point State Park"), ("Baltimore", "Inner Harbor"), ("St. Louis", "Gateway Arch"),
    ("Honolulu", "Iolani Palace"), ("Honolulu", "Waikiki"), ("Gettysburg", "Gettysburg National Military Park"),
    ("Williamsburg", "Colonial Williamsburg"), ("Mount Vernon", "Mount Vernon"), ("Niagara Falls", "Niagara Falls"),
    ("Tokyo", "Nihonbashi"), ("Tokyo", "Akasaka Palace"), ("Tokyo", "Yasukuni Shrine"), ("Tokyo", "Meiji Shrine"),
    ("Tokyo", "Shinbashi"), ("Tokyo", "Ryōgoku Kokugikan"), ("Tokyo", "Kanda Myōjin"), ("Tokyo", "Shiba Park"),
    ("Yokohama", "Yokohama Chinatown"), ("Yokohama", "Yamate"), ("Kyoto", "Nijō Castle"), ("Kyoto", "Kyoto Imperial Palace"),
    ("Kyoto", "Ginkaku-ji"), ("Kyoto", "Higashi Hongan-ji"), ("Kyoto", "Nishi Hongan-ji"), ("Kyoto", "Sanjūsangen-dō"),
    ("Kyoto", "Heian Shrine"), ("Kyoto", "Arashiyama"), ("Kyoto", "Chion-in"), ("Kobe", "Kobe"), ("Nagasaki", "Dejima"),
    ("Nagasaki", "Glover Garden"), ("Nagasaki", "Ōura Church"), ("Miyajima", "Itsukushima Shrine"), ("Hakone", "Hakone"),
    ("Mount Fuji", "Mount Fuji"), ("Nagoya", "Nagoya Castle"), ("Matsumoto", "Matsumoto Castle"), ("Sendai", "Matsushima"),
    ("Hakodate", "Goryōkaku"), ("Sapporo", "Sapporo Clock Tower"), ("Ise", "Ise Grand Shrine"), ("Kanazawa", "Kenroku-en"),
    ("London", "Kensington Palace"), ("London", "Royal Albert Hall"), ("London", "Natural History Museum, London"),
    ("London", "Southwark Cathedral"), ("London", "Mansion House, London"), ("London", "Cheapside"), ("London", "Whitehall"),
    ("London", "Horse Guards Parade"), ("London", "Liverpool Street station"), ("London", "King's Cross railway station"),
    ("London", "Hampton Court Palace"), ("London", "Kew Gardens"), ("Brighton", "Royal Pavilion"), ("Brighton", "Brighton Palace Pier"),
    ("Chester", "Chester Rows"), ("Durham", "Durham Cathedral"), ("Salisbury", "Salisbury Cathedral"), ("Stratford-upon-Avon", "Shakespeare's Birthplace"),
    ("Cardiff", "Cardiff Castle"), ("Belfast", "Belfast City Hall"), ("Edinburgh", "St Giles' Cathedral"), ("Glasgow", "Glasgow Cathedral"),
    ("Sydney", "Circular Quay"), ("Sydney", "Bondi Beach"), ("Sydney", "Martin Place"), ("Sydney", "Central railway station, Sydney"),
    ("Melbourne", "Princes Bridge"), ("Melbourne", "St Paul's Cathedral, Melbourne"), ("Melbourne", "Collins Street, Melbourne"),
    ("Brisbane", "Story Bridge"), ("Adelaide", "North Terrace, Adelaide"), ("Perth", "Kings Park, Western Australia"),
    ("Hobart", "Port Arthur, Tasmania"), ("Ballarat", "Sovereign Hill"),
    ("Toronto", "Casa Loma"), ("Toronto", "Yonge Street"), ("Toronto", "Royal York Hotel"), ("Montreal", "Mount Royal"),
    ("Montreal", "Place Jacques-Cartier"), ("Quebec City", "Place Royale (Quebec City)"), ("Ottawa", "Rideau Canal"),
    ("Vancouver", "Canada Place"), ("Victoria", "Parliament Buildings (British Columbia)"), ("Banff", "Banff Springs Hotel"),
    ("Winnipeg", "Portage and Main"), ("Calgary", "Stephen Avenue"),
    ("Berlin", "Gendarmenmarkt"), ("Berlin", "Museum Island"), ("Berlin", "Potsdamer Platz"), ("Berlin", "Kaiser Wilhelm Memorial Church"),
    ("Potsdam", "Sanssouci"), ("Munich", "Frauenkirche, Munich"), ("Munich", "Hofbräuhaus am Platzl"), ("Hamburg", "Speicherstadt"),
    ("Frankfurt", "Römer"), ("Leipzig", "St. Thomas Church, Leipzig"), ("Bremen", "Bremen Market Square"), ("Aachen", "Aachen Cathedral"),
    ("Rothenburg", "Rothenburg ob der Tauber"), ("Lübeck", "Holstentor"), ("Trier", "Porta Nigra"), ("Weimar", "Weimar"),
    ("Zurich", "Fraumünster"), ("Lucerne", "Lion Monument"), ("Geneva", "St. Pierre Cathedral"), ("Lausanne", "Lausanne Cathedral"),
    ("Zermatt", "Matterhorn"), ("Interlaken", "Interlaken"), ("Bern", "Federal Palace of Switzerland"), ("St. Moritz", "St. Moritz"),
    ("Oslo", "Royal Palace, Oslo"), ("Oslo", "Karl Johans gate"), ("Bergen", "Bryggen"), ("Stockholm", "Stockholm Palace"),
    ("Stockholm", "Stortorget, Stockholm"), ("Copenhagen", "Amalienborg"), ("Copenhagen", "Tivoli Gardens"), ("Copenhagen", "Strøget"),
    ("Helsinki", "Helsinki Cathedral"), ("Helsinki", "Senate Square, Helsinki"), ("Reykjavík", "Reykjavík"),
    ("Seoul", "Gyeongbokgung"), ("Seoul", "Namdaemun"), ("Seoul", "Changdeokgung"), ("Seoul", "Deoksugung"), ("Busan", "Busan"),
    ("Hong Kong", "Central, Hong Kong"), ("Hong Kong", "Des Voeux Road"), ("Hong Kong", "Kowloon Walled City"), ("Hong Kong", "Repulse Bay"),
    ("Taipei", "Taipei Guest House"), ("Taipei", "National Taiwan Museum"), ("Taipei", "Ximending"), ("Taiwan", "Sun Moon Lake"),
]

# Added 2026-12-05 (3): Europe's gaps (Belgium, Portugal, Poland, Austria, Czechia, Hungary, Greece) and more Spain,
# Netherlands and the Nordics.
PLACES += [
    ("Brussels", "Grand-Place"), ("Brussels", "Manneken Pis"), ("Brussels", "Atomium"), ("Brussels", "Royal Palace of Brussels"),
    ("Bruges", "Belfry of Bruges"), ("Bruges", "Markt (Bruges)"), ("Ghent", "Gravensteen"), ("Antwerp", "Cathedral of Our Lady (Antwerp)"),
    ("Antwerp", "Antwerpen-Centraal railway station"),
    ("Lisbon", "Belém Tower"), ("Lisbon", "Jerónimos Monastery"), ("Lisbon", "Praça do Comércio"), ("Lisbon", "Rossio"),
    ("Lisbon", "Santa Justa Lift"), ("Lisbon", "Alfama"), ("Porto", "Dom Luís I Bridge"), ("Porto", "Ribeira (Porto)"),
    ("Porto", "Clérigos Church"), ("Sintra", "Pena Palace"),
    ("Kraków", "Main Square, Kraków"), ("Kraków", "Wawel Castle"), ("Kraków", "St. Mary's Basilica, Kraków"),
    ("Warsaw", "Old Town Market Place, Warsaw"), ("Warsaw", "Royal Castle, Warsaw"), ("Gdańsk", "Long Market, Gdańsk"),
    ("Vienna", "Schönbrunn Palace"), ("Vienna", "Hofburg"), ("Vienna", "Belvedere, Vienna"), ("Vienna", "Ringstraße"),
    ("Vienna", "Prater"), ("Salzburg", "Hohensalzburg Fortress"), ("Salzburg", "Getreidegasse"), ("Hallstatt", "Hallstatt"),
    ("Innsbruck", "Golden Roof"),
    ("Prague", "Prague Castle"), ("Prague", "Wenceslas Square"), ("Prague", "Prague astronomical clock"), ("Prague", "St. Vitus Cathedral"),
    ("Český Krumlov", "Český Krumlov Castle"),
    ("Budapest", "Buda Castle"), ("Budapest", "Fisherman's Bastion"), ("Budapest", "Heroes' Square (Budapest)"), ("Budapest", "Andrássy Avenue"),
    ("Athens", "Acropolis of Athens"), ("Athens", "Syntagma Square"), ("Athens", "Monastiraki"), ("Athens", "Temple of Olympian Zeus, Athens"),
    ("Delphi", "Delphi"), ("Santorini", "Santorini"), ("Thessaloniki", "White Tower of Thessaloniki"),
    ("Madrid", "Puerta de Alcalá"), ("Madrid", "Plaza de Cibeles"), ("Madrid", "Prado Museum"), ("Barcelona", "Park Güell"),
    ("Barcelona", "Montjuïc"), ("Valencia", "Valencia Cathedral"), ("Bilbao", "Bilbao"), ("San Sebastián", "La Concha"),
    ("Salamanca", "Plaza Mayor, Salamanca"), ("Segovia", "Aqueduct of Segovia"), ("Santiago de Compostela", "Santiago de Compostela Cathedral"),
    ("Amsterdam", "Magere Brug"), ("Amsterdam", "Oude Kerk, Amsterdam"), ("Amsterdam", "Munttoren"), ("Rotterdam", "Delfshaven"),
    ("Delft", "Nieuwe Kerk, Delft"), ("Haarlem", "Grote Markt, Haarlem"), ("Maastricht", "Vrijthof"),
    ("Stockholm", "Riddarholmen"), ("Stockholm", "Drottningholm Palace"), ("Gothenburg", "Gothenburg"),
    ("Copenhagen", "Christiansborg Palace"), ("Copenhagen", "Rosenborg Castle"), ("Helsingør", "Kronborg"),
    ("Oslo", "Akershus Fortress"), ("Trondheim", "Nidaros Cathedral"), ("Helsinki", "Suomenlinna"), ("Turku", "Turku Castle"),
    ("Luxembourg", "Luxembourg City"), ("Monaco", "Monte Carlo Casino"), ("Malta", "Valletta"),
]

# Countries in the order the index shows them (Oldground's best markets first).
COUNTRY = {}
for c, cities in [
    ("Singapore", "Singapore"),
    ("United Kingdom", "London Edinburgh Oxford Cambridge Bath York Glasgow Liverpool Manchester Canterbury Windsor Wiltshire Brighton Chester Durham Salisbury Stratford-upon-Avon Cardiff Belfast"),
    ("United States", "New York|Washington|Boston|Chicago|San Francisco|Philadelphia|New Orleans|Los Angeles|Seattle|Charleston|Savannah|St. Augustine|San Antonio|Portland|Denver|Salt Lake City|Las Vegas|Detroit|Pittsburgh|Baltimore|St. Louis|Honolulu|Gettysburg|Williamsburg|Mount Vernon|Niagara Falls"),
    ("Canada", "Toronto|Montreal|Quebec City|Ottawa|Vancouver|Halifax|Victoria|Banff|Winnipeg|Calgary"),
    ("Australia", "Sydney Melbourne Brisbane Adelaide Hobart Perth Canberra Ballarat"),
    ("Ireland", "Dublin Galway Cork"),
    ("Italy", "Rome Venice Florence Milan Naples Pisa Pompeii Verona"),
    ("France", "Paris Versailles Normandy Lyon Marseille Nice Strasbourg Carcassonne Reims Rouen"),
    ("Germany", "Berlin Munich Cologne Hamburg Dresden Bavaria Heidelberg Nuremberg Potsdam Frankfurt Leipzig Bremen Aachen Rothenburg Lübeck Trier Weimar"),
    ("Spain", "Madrid|Barcelona|Seville|Granada|Córdoba|Toledo|Valencia|Bilbao|San Sebastián|Salamanca|Segovia|Santiago de Compostela"),
    ("Netherlands", "Amsterdam|The Hague|Utrecht|Kinderdijk|Rotterdam|Delft|Haarlem|Maastricht"),
    ("Switzerland", "Zurich|Lucerne|Bern|Geneva|Montreux|Basel|Lausanne|Zermatt|Interlaken|St. Moritz"),
    ("Hong Kong", "Hong Kong"),
    ("Taiwan", "Taipei Tainan Taiwan"),
    ("Japan", "Tokyo|Kyoto|Nara|Osaka|Kamakura|Nikkō|Himeji|Hiroshima|Yokohama|Kobe|Nagasaki|Miyajima|Hakone|Mount Fuji|Nagoya|Matsumoto|Sendai|Hakodate|Sapporo|Ise|Kanazawa"),
    ("Norway", "Oslo Bergen Trondheim"), ("Sweden", "Stockholm Gothenburg"), ("Denmark", "Copenhagen Helsingør"), ("Finland", "Helsinki Turku"), ("Iceland", "Reykjavík"),
    ("South Korea", "Seoul Busan"),
    ("Belgium", "Brussels Bruges Ghent Antwerp"), ("Portugal", "Lisbon Porto Sintra"), ("Poland", "Kraków Warsaw Gdańsk"),
    ("Austria", "Vienna Salzburg Hallstatt Innsbruck"), ("Czechia", "Prague|Český Krumlov"), ("Hungary", "Budapest"),
    ("Greece", "Athens Delphi Santorini Thessaloniki"), ("Luxembourg", "Luxembourg"), ("Monaco", "Monaco"), ("Malta", "Malta"),
]:
    for city in (cities.split("|") if "|" in cities or c in ("Singapore", "Hong Kong") else cities.split()):
        COUNTRY[city] = c


def get(url):
    for i in range(4):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30))
        except Exception as e:
            if i == 3: raise
            time.sleep(2 + i * 3)


def summary(title):
    d = get("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title.replace(" ", "_"), safe=""))
    c = d.get("coordinates") or {}
    return {"title": d.get("title", title), "extract": d.get("extract", ""), "description": d.get("description", ""),
            "url": d.get("content_urls", {}).get("desktop", {}).get("page", ""), "lat": c.get("lat"), "lon": c.get("lon")}


def plain(s):
    t = html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()
    if len(t) % 2 == 0 and len(t) > 1 and t[: len(t) // 2] == t[len(t) // 2:]:
        t = t[: len(t) // 2]
    return re.sub(r"\s+", " ", t)


def old_photos(lat, lon, metres=1000):
    # Whole metres: Commons ignores a decimal radius and then searches the whole world.
    decades = " OR ".join(f"{d}0s" for d in range(185, 197))
    q = f'nearcoord:{metres}m,{lat:.5f},{lon:.5f} filetype:bitmap ({decades} OR "old photograph" OR photochrom)'
    return search_old(q)


def old_photos_named(term):
    """Old photos whose title or description names the place (for Singapore, where few are geotagged)."""
    keep = [term.lower(), "singapore", "s'pore", "singapura"]
    return [p for p in search_old(f'"{term}" Singapore filetype:bitmap')
            if any(k in (p["title"] + " " + p["desc"]).lower() for k in keep)]


# Words old photos of a place are titled with, where the Wikipedia title isn't it (checked 2026-12-05).
NAME_TERMS = {
    "Tōdai-ji": "Daibutsu Nara", "Seville Cathedral": "Giralda", "Sagrada Família": "Sagrada Familia",
    "Fushimi Inari-taisha": "Inari", "Kiyomizu-dera": "Kiyomizu", "Himeji Castle": "Himeji", "Sensō-ji": "Asakusa",
    "Presidential Office Building, Taipei": "Governor-General Office Taihoku", "Longshan Temple (Taipei)": "Lungshan",
    "Victoria Peak": "The Peak Hong Kong", "Victoria Harbour": "Hong Kong harbour", "Mosque–Cathedral of Córdoba": "Mezquita Cordoba",
    "Alcázar of Toledo": "Alcazar Toledo", "Plaza Mayor, Madrid": "Plaza Mayor Madrid", "Puerta del Sol": "Puerta del Sol",
    "Kasuga-taisha": "Kasuga", "Nikkō Tōshō-gū": "Nikko", "Osaka Castle": "Osaka Castle", "Dōtonbori": "Dotonbori",
    "Hiroshima Peace Memorial": "Industrial Promotion Hall", "Tamsui District": "Tamsui", "Jiufen": "Kyufun", "Chihkan Tower": "Sekkan",
    "Fort Zeelandia": "Zeelandia", "Dihua Street": "Dadaocheng", "Ueno Park": "Ueno", "Yasaka Shrine": "Gion",
    "Leaning Tower of Pisa": "Pisa", "Chillon Castle": "Chillon", "Reims Cathedral": "Reims", "Palace of Versailles": "Versailles",
    "Sacré-Cœur, Paris": "Sacre Coeur", "Champs-Élysées": "Champs Elysees", "Cologne Cathedral": "Cologne Cathedral",
    "Golden Gate Bridge": "Golden Gate Bridge", "Nihonbashi": "Nihonbashi", "Akasaka Palace": "Akasaka Palace",
    "Yasukuni Shrine": "Yasukuni", "Meiji Shrine": "Meiji Shrine", "Ryōgoku Kokugikan": "Ryogoku", "Kanda Myōjin": "Kanda Myojin",
    "Shiba Park": "Shiba Tokyo", "Yokohama Chinatown": "Yokohama", "Yamate": "Bluff Yokohama", "Nijō Castle": "Nijo",
    "Ginkaku-ji": "Ginkaku", "Higashi Hongan-ji": "Higashi Hongwanji", "Nishi Hongan-ji": "Nishi Hongwanji", "Sanjūsangen-dō": "Sanjusangen",
    "Chion-in": "Chion-in", "Dejima": "Deshima", "Ōura Church": "Oura Church", "Itsukushima Shrine": "Miyajima",
    "Nagoya Castle": "Nagoya Castle", "Matsumoto Castle": "Matsumoto Castle", "Goryōkaku": "Goryokaku", "Ise Grand Shrine": "Ise shrine",
    "Kenroku-en": "Kenrokuen", "Gyeongbokgung": "Gyeongbokgung", "Namdaemun": "Namdaemun", "Changdeokgung": "Changdeokgung",
    "Deoksugung": "Deoksugung", "Taipei Guest House": "Governor-General residence Taihoku", "National Taiwan Museum": "Taihoku museum",
    "Kowloon Walled City": "Kowloon Walled City", "Des Voeux Road": "Des Voeux Road", "Sun Moon Lake": "Sun Moon Lake", "Statue of Liberty": "Statue of Liberty", "St. Peter's Basilica": "St. Peter's Rome",
}
ERA = " OR ".join(f"{d}0s" for d in range(185, 197)) + ' OR Meiji OR Taisho OR photochrom OR "old photograph" OR postcard OR albumen'


def old_photos_by_name(title, city, have):
    """Where few photos are geotagged (Japan, Spain, Taiwan): search by name with old-era words; keep titles naming it."""
    term = NAME_TERMS.get(title) or re.sub(r"\s*\(.*\)|,.*$", "", title).strip()
    # Every word of an override must appear in the photo's title or description.
    must = [w for w in term.lower().split() if w != "the"] if title in NAME_TERMS else [term.lower()]
    q = f'{term} filetype:bitmap ({ERA})' if title in NAME_TERMS and " " in term else f'"{term}" filetype:bitmap ({ERA})'
    seen, extra = {p["page"] for p in have}, []
    for p in search_old(q):
        text = (p["title"] + " " + p["desc"]).lower()
        if p["year"] >= 1840 and all(w in text for w in must) and p["page"] not in seen:
            seen.add(p["page"]); extra.append(dict(p, named=True))
    return sorted(have + extra, key=lambda x: x["year"])[:12]


# Places whose Wikipedia article and Wikidata item have no coordinates.
MANUAL_COORDS = {"Collyer Quay": (1.28420, 103.85300), "Esplanade Park": (1.28960, 103.85420),
                 "Elgin Bridge": (1.28780, 103.84870), "Telok Ayer Street": (1.28170, 103.84810)}


def coords(title):
    """Coordinates when the summary API has none: Wikipedia's coordinates, else Wikidata P625."""
    if title in MANUAL_COORDS: return MANUAL_COORDS[title]
    d = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(dict(action="query", format="json", titles=title,
            prop="coordinates|pageprops", ppprop="wikibase_item", redirects=1)))
    for pg in d.get("query", {}).get("pages", {}).values():
        if pg.get("coordinates"): return pg["coordinates"][0]["lat"], pg["coordinates"][0]["lon"]
        q = pg.get("pageprops", {}).get("wikibase_item")
        if q:
            w = get(f"https://www.wikidata.org/wiki/Special:EntityData/{q}.json")["entities"][q]["claims"].get("P625")
            if w:
                v = w[0]["mainsnak"]["datavalue"]["value"]; return v["latitude"], v["longitude"]
    return None, None


def search_old(q):
    d = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(dict(
        action="query", format="json", generator="search", gsrsearch=q, gsrnamespace=6, gsrlimit=50,
        prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=640,
        iiextmetadatafilter="DateTimeOriginal|Artist|LicenseShortName|LicenseUrl|ImageDescription")))
    out, seen = [], set()
    for p in sorted(d.get("query", {}).get("pages", {}).values(), key=lambda p: p["title"]):
        ii = (p.get("imageinfo") or [{}])[0]
        m = ii.get("extmetadata") or {}
        if not isinstance(m, dict): continue
        y = re.search(r"\b1[6-9]\d\d\b", plain(m.get("DateTimeOriginal", {}).get("value")))
        if not y or int(y.group()) >= 1980 or not ii.get("thumburl"): continue
        key = p["title"][:40]
        if key in seen: continue
        seen.add(key)
        desc = plain(m.get("ImageDescription", {}).get("value"))
        name = re.sub(r"\.(jpe?g|png|tiff?|gif)$", "", p["title"][5:], flags=re.I).replace("_", " ")
        out.append({"year": int(y.group()), "title": name[:120], "desc": desc[:220],
                    "thumb": ii["thumburl"], "w": ii.get("thumbwidth"), "h": ii.get("thumbheight"),
                    "page": ii.get("descriptionurl", ""), "artist": plain(m.get("Artist", {}).get("value"))[:80],
                    "licence": plain(m.get("LicenseShortName", {}).get("value")),
                    "licenceUrl": plain(m.get("LicenseUrl", {}).get("value"))})
    return sorted(out, key=lambda x: x["year"])[:12]


def slug(s):
    s = s.lower().replace("&", "and").replace("'", "").replace("’", "")
    s = re.sub(r"[àáâäã]", "a", s); s = re.sub(r"[èéêë]", "e", s); s = re.sub(r"[ìíîï]", "i", s)
    s = re.sub(r"[òóôöõ]", "o", s); s = re.sub(r"[ùúûü]", "u", s); s = s.replace("ç", "c").replace("ß", "ss").replace("ō", "o").replace("ő", "o")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def fetch(refresh=False):
    cache = {} if refresh or not CACHE.exists() else json.loads(CACHE.read_text())
    for city, title in PLACES:
        if title in cache: continue
        try:
            s = summary(title)
            s["city"] = city
            if title in SG_SEARCH: s["photos"] = old_photos_named(SG_SEARCH[title])
            else:
                s["photos"] = old_photos(s["lat"], s["lon"]) if s["lat"] is not None else []
            cache[title] = s
            print(f"{title}: {len(s['photos'])} old photos", flush=True)
        except Exception as e:
            print(f"{title}: failed {e}", flush=True)
        CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1))
        time.sleep(0.5)
    # Second pass (cached, once): coordinates the summary lacked, and the by-name search where few photos were found.
    for city, title in PLACES:
        c = cache.get(title)
        if not c or c.get("pass2"): continue
        try:
            if c.get("lat") is None: c["lat"], c["lon"] = coords(title)
            if c.pop("regeo", False): c["photos"] = old_photos(c["lat"], c["lon"]) if c["lat"] is not None else []
            if title not in SG_SEARCH and len(c["photos"]) < 3:
                c["photos"] = old_photos_by_name(title, city, c["photos"])
                print(f"{title}: {len(c['photos'])} old photos by name", flush=True)
            c["pass2"] = True
        except Exception as e:
            print(f"{title}: pass 2 failed {e}", flush=True)
        CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1))
        time.sleep(0.3)
    return cache


CSS = """
:root{--paper:#F3ECDF;--ink:#2A2119;--sub:#7A6B5A;--terra:#B4532A;--card:#FBF7EF;--line:#E3D7C3}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
a{color:var(--terra)}h1,h2{font-family:"New York","Iowan Old Style",Georgia,serif;line-height:1.15;letter-spacing:-.01em}
h1{font-size:clamp(30px,5vw,46px);margin:.2em 0 .3em}h2{font-size:26px;margin:1.6em 0 .5em}
.wrap{max-width:1040px;margin:0 auto;padding:0 20px}.bar{border-bottom:1px solid var(--line);padding:14px 0}
.bar a{color:var(--ink);text-decoration:none;font-weight:700;font-family:Georgia,serif;font-size:20px}
.crumb{font-size:14px;color:var(--sub);margin-top:22px}.crumb a{color:var(--sub)}
.lead{color:var(--sub);font-size:19px;max-width:760px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:18px}
figure{margin:0;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}
figure img{width:100%;height:190px;object-fit:cover;display:block;filter:grayscale(.1)}
figcaption{padding:10px 12px 12px;font-size:14px;color:var(--sub)}figcaption b{color:var(--terra);font-size:18px;display:block}
.story{max-width:760px}.src{font-size:13px;color:var(--sub)}
.cta{margin:34px 0;padding:26px;border-radius:20px;background:var(--ink);color:#F3ECDF;display:flex;gap:22px;align-items:center;flex-wrap:wrap}
.cta h2{margin:0 0 6px;color:#fff}.cta p{margin:0;color:#d9ccb6}.cta .btn{background:var(--terra);color:#fff;padding:13px 22px;border-radius:999px;text-decoration:none;font-weight:700;white-space:nowrap}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.cards a{display:block;padding:14px 16px;background:var(--card);border:1px solid var(--line);border-radius:14px;text-decoration:none;color:var(--ink)}
.cards small{display:block;color:var(--sub)}footer{margin:50px 0 30px;font-size:13px;color:var(--sub)}
"""


def head(title, desc, url, image):
    return f"""<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url}">
<meta name="apple-itunes-app" content="app-id=6760963039, app-argument={url}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="article"><meta property="og:site_name" content="Oldground">
<meta property="og:url" content="{url}"><meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">{f'<meta property="og:image" content="{html.escape(image)}">' if image else ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="google-adsense-account" content="ca-pub-4700173493911987">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4700173493911987" crossorigin="anonymous"></script>
<link rel="icon" href="../img/icon.jpg">
<style>{CSS}</style>
</head><body>
<div class="bar"><div class="wrap"><a href="../">Oldground</a></div></div>
<main class="wrap">"""


FOOT = """<footer>Old photographs from <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>, each under the licence shown, linked to its source page.
Stories from <a href="https://en.wikipedia.org/">Wikipedia</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>).
Street views in the app: Apple Look Around. <a href="../">About Oldground</a> · <a href="./">All places</a></footer>
</main></body></html>
"""


def page(p, others):
    s, photos = slug(p["title"]), p["photos"]
    url = BASE + s + ".html"
    named = p["city"] == "Singapore" or any(ph.get("named") for ph in photos)
    years = f"{photos[0]['year']}–{photos[-1]['year']}" if photos[0]["year"] != photos[-1]["year"] else str(photos[0]["year"])
    title = f"{p['title']}: old photos, then and now ({years}) | Oldground"
    desc = f"{len(photos)} dated old photographs {'of' if named else 'taken near'} {p['title']}, {p['city']}, from {years}, and the story of the place. Stand there today and line one up with your camera in Oldground."
    figs = []
    for ph in photos:
        lic = f'<a href="{html.escape(ph["licenceUrl"])}" rel="license nofollow">{html.escape(ph["licence"])}</a>' if ph["licenceUrl"] else html.escape(ph["licence"])
        figs.append(f"""<figure><a href="{html.escape(ph['page'])}" rel="nofollow"><img src="{html.escape(ph['thumb'])}" alt="{html.escape(p['title'])} in {ph['year']}: {html.escape(ph['title'])}" loading="lazy" width="{ph['w'] or 640}" height="{ph['h'] or 480}"></a>
<figcaption><b>{ph['year']}</b>{html.escape(ph['title'])}<br>{html.escape(ph['artist'] or 'Unknown author')} · {lic}</figcaption></figure>""")
    near = [o for o in others if o["city"] == p["city"] and o["title"] != p["title"]][:6] or others[:6]
    cards = "".join(f'<a href="{slug(o["title"])}.html">{html.escape(o["title"])}<small>{o["city"]} · {len(o["photos"])} old photos</small></a>' for o in near)
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "TouristAttraction", "name": p["title"], "description": p["description"] or p["extract"][:200],
         "geo": {"@type": "GeoCoordinates", "latitude": p["lat"], "longitude": p["lon"]}, "url": url, "sameAs": p["url"],
         "image": [{"@type": "ImageObject", "contentUrl": ph["thumb"], "creator": {"@type": "Person", "name": ph["artist"] or "Unknown"},
                    "license": ph["licenceUrl"] or None, "dateCreated": str(ph["year"]), "acquireLicensePage": ph["page"]} for ph in photos]},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Oldground", "item": "https://gosgapps.com/oldground/"},
            {"@type": "ListItem", "position": 2, "name": "Then and now", "item": BASE},
            {"@type": "ListItem", "position": 3, "name": p["title"], "item": url}]}]}
    return head(title, desc, url, photos[0]["thumb"]) + f"""
<div class="crumb"><a href="../">Oldground</a> › <a href="./">Then and now</a> › {html.escape(p['city'])}</div>
<h1>{html.escape(p['title'])}, then and now</h1>
<p class="lead">{len(photos)} dated photographs {"of" if named else "taken within a kilometre of"} {html.escape(p['title'])} in {html.escape(p['city'])}, from {years}. Tap one to see its source.</p>
<div class="grid">{''.join(figs)}</div>
<section class="cta"><div style="flex:1;min-width:240px"><h2>Stand here today</h2><p>Open {html.escape(p['title'])} in Oldground: walk the street as it is now in Look Around, hold an old photo over your camera and take the same shot, and hear the story read aloud.</p></div>
<a class="btn" href="{APP}?ct=web-places">Get Oldground for iPhone</a></section>
<section class="story"><h2>The story of {html.escape(p['title'])}</h2><p>{html.escape(p['extract'])}</p>
<p class="src">From <a href="{html.escape(p['url'])}">Wikipedia</a>, CC BY-SA 4.0.</p></section>
<h2>More places, then and now</h2><div class="cards">{cards}</div>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
""" + FOOT


def index(places):
    order = list(dict.fromkeys(COUNTRY.values()))
    by = {}
    for p in sorted(places, key=lambda p: order.index(COUNTRY[p["city"]]) if p["city"] in COUNTRY else len(order)):
        by.setdefault(COUNTRY.get(p["city"], "Around the world"), []).append(p)
    nav = " · ".join(f'<a href="#{slug(c)}">{html.escape(c)}</a>' for c in by)
    blocks = f'<p class="src">{nav}</p>' + "".join(f'<h2 id="{slug(c)}">{html.escape(c)}</h2><div class="cards">' + "".join(
        f'<a href="{slug(p["title"])}.html">{html.escape(p["title"])}<small>{html.escape(p["city"]) + " · " if p["city"] != c else ""}{len(p["photos"])} old photos · {p["photos"][0]["year"]}–{p["photos"][-1]["year"]}</small></a>' for p in ps) + "</div>"
        for c, ps in by.items())
    n = sum(len(p["photos"]) for p in places)
    title = "Then and now: old photos of famous places | Oldground"
    desc = f"{n} dated old photographs of {len(places)} famous places, from Singapore to London, Paris, Rome, New York and Kyoto. See each place then, and stand there today with Oldground."
    return head(title, desc, BASE, places[0]["photos"][0]["thumb"]) + f"""
<div class="crumb"><a href="../">Oldground</a> › Then and now</div>
<h1>Then and now</h1>
<p class="lead">{n} old photographs of {len(places)} famous places, each dated and credited. Pick a place, see it as it was, then stand there today in Oldground.</p>
<section class="cta"><div style="flex:1;min-width:240px"><h2>Line it up</h2><p>In Oldground, hold an old photo over your camera where it was taken, take the same shot and share both.</p></div>
<a class="btn" href="{APP}?ct=web-places">Get Oldground for iPhone</a></section>
{blocks}
""" + FOOT


# Old photo archives include executions and war dead; keep those off pages that sell a travel app.
GRIM = re.compile(r"behead|execut|corpse|dead bod|bodies|killed|massacre|hanging of|hanged|lynch|gallows", re.I)


# The pages promise photographs: drop paintings, engravings and drawings that share the dates.
ARTWORK = re.compile(r"painting|oil on|canvas|watercolou?r|aquarel|lithograph|engraving|etching|drawing|gravure|sketch|"
                     r"aivazovsky|firmin.baes|woodblock|ukiyo|hiroshige|hokusai|illustration", re.I)


def main():
    cache = fetch("--refresh" in sys.argv)
    for c in cache.values():
        c["photos"] = [ph for ph in c.get("photos", []) if not GRIM.search(ph["title"] + " " + ph["desc"])
                       and not ARTWORK.search(ph["title"] + " " + ph["desc"] + " " + ph["artist"])]
    places = [cache[t] for _, t in PLACES if t in cache and len(cache[t]["photos"]) >= 3 and cache[t].get("lat") is not None]
    OUT.mkdir(parents=True, exist_ok=True)
    for p in places:
        (OUT / f"{slug(p['title'])}.html").write_text(page(p, places))
    (OUT / "index.html").write_text(index(places))
    # A page that was published but no longer has 3 photos becomes a redirect to the index, not a 404.
    live = {slug(p["title"]) + ".html" for p in places} | {"index.html"}
    for f in OUT.glob("*.html"):
        if f.name not in live and "http-equiv=\"refresh\"" not in f.read_text():
            f.write_text('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
                         f'<meta http-equiv="refresh" content="0; url=./"><link rel="canonical" href="{BASE}"><title>Then and now | Oldground</title>'
                         '</head><body><a href="./">Then and now: old photos of famous places</a></body></html>\n')
    today = date.today().isoformat()
    urls = [BASE] + [BASE + slug(p["title"]) + ".html" for p in places]
    (ROOT / "sitemap-oldground.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{u}</loc><lastmod>{today}</lastmod></url>\n" for u in urls) + "</urlset>\n")
    # The app reads this to open /oldground/places/<slug>.html links (Universal Links) and to link back here.
    index_json = [{"slug": slug(p["title"]), "title": p["title"], "city": p["city"], "lat": round(p["lat"], 5), "lon": round(p["lon"], 5),
                   "photos": len(p["photos"])} for p in places]
    (OUT.parent / "places.json").write_text(json.dumps(index_json, ensure_ascii=False, separators=(",", ":")))
    if APP_COPY.parent.exists(): APP_COPY.write_text(json.dumps(index_json, ensure_ascii=False, indent=1))
    aasa = ROOT / ".well-known" / "apple-app-site-association"
    aasa.parent.mkdir(exist_ok=True)
    aasa.write_text(json.dumps({"applinks": {"details": [{"appIDs": ["F2U8GNYR5S.com.bestappsclub.Saga"],
        "components": [{"/": "/oldground/places/*", "comment": "Oldground then-and-now place pages"}]}]}}, indent=1))
    print(f"{len(places)} pages, {sum(len(p['photos']) for p in places)} photos; skipped {len(PLACES) - len(places)}")


if __name__ == "__main__":
    main()
