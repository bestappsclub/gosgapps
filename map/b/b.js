// GoSG Map block pages: copy address, live car park lots (data.gov.sg, no key, CORS *), interactive map on tap,
// postal-code lookup. Everything fails quietly: the static page stays complete without it.
(function () {
  // Google Analytics (same property as the rest of gosgapps.com), loaded from here so it isn't repeated in 13k pages.
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag("js", new Date());
  gtag("config", "G-153BDPCC9N", { allow_google_signals: false, allow_ad_personalization_signals: false });
  var ga = document.createElement("script"); ga.async = true; ga.src = "https://www.googletagmanager.com/gtag/js?id=G-153BDPCC9N"; document.head.appendChild(ga);

  document.querySelectorAll("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-copy");
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = "Copied"; }, function () { b.textContent = "Select to copy"; });
    });
  });

  // Live free lots: one ~300 KB request, only when the car park table scrolls into view.
  var cells = document.querySelectorAll("td.lots[data-cp]");
  if (cells.length) {
    var load = function () {
      fetch("https://api.data.gov.sg/v1/transport/carpark-availability").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
        var m = {}, data = (j.items && j.items[0] && j.items[0].carpark_data) || [];
        data.forEach(function (c) { (c.carpark_info || []).forEach(function (i) { if (i.lot_type === "C") m[c.carpark_number] = [i.lots_available, i.total_lots, c.update_datetime]; }); });
        cells.forEach(function (td) {
          var v = m[td.getAttribute("data-cp")];
          td.textContent = v ? v[0] + " of " + v[1] : "No live data";
          if (v && v[2]) td.title = "Updated " + v[2].replace("T", " ");
        });
      }).catch(function () { cells.forEach(function (td) { td.textContent = "Unavailable now"; }); });
    };
    cells.forEach(function (td) { td.textContent = "…"; });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: "200px" });
      io.observe(cells[0]);
    } else load();
  }

  // Interactive map: MapLibre + OpenFreeMap tiles, loaded only when asked for.
  var box = document.querySelector(".map[data-ll]"), btn = box && box.querySelector(".mapbtn");
  if (btn) btn.addEventListener("click", function () {
    btn.disabled = true; btn.textContent = "Loading…";
    var ll = box.getAttribute("data-ll").split(",").map(Number);
    var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css"; document.head.appendChild(css);
    var s = document.createElement("script"); s.src = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
    s.onload = function () {
      var svg = box.querySelector("svg"), div = document.createElement("div"); div.id = "ml"; svg.replaceWith(div);
      var map = new maplibregl.Map({ container: div, style: "https://tiles.openfreemap.org/styles/liberty", center: [ll[1], ll[0]], zoom: 16.4, attributionControl: { compact: true } });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
      new maplibregl.Marker({ color: "#2f7a1b" }).setLngLat([ll[1], ll[0]]).setPopup(new maplibregl.Popup().setText(box.getAttribute("data-name"))).addTo(map);
      btn.remove();
    };
    s.onerror = function () { btn.textContent = "Map unavailable"; };
    document.head.appendChild(s);
  });

  // Postal code lookup on the index pages.
  var f = document.querySelector("form[data-find]");
  if (f) f.addEventListener("submit", function (e) {
    e.preventDefault();
    var pc = (f.pc.value || "").replace(/\D/g, ""), err = f.querySelector(".err");
    if (pc.length !== 6) { err.hidden = false; return; }
    fetch("/map/b/" + pc + "/", { method: "HEAD" }).then(function (r) {
      if (r.ok) location.href = "/map/b/" + pc + "/"; else err.hidden = false;
    }).catch(function () { location.href = "/map/b/" + pc + "/"; });
  });
})();
