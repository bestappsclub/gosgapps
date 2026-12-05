/* gosgapps.com ad slot: one card per page, above the footer.
   Until AdSense approves the site (ADSENSE_SLOT empty) it shows one of our own apps.
   After approval: create a display ad unit in AdSense and put its slot id below; unfilled ads fall back to our app. */
(function () {
  var ADSENSE_CLIENT = 'ca-pub-4700173493911987';
  var ADSENSE_SLOT = '';
  var SG = [
    ['GoSG Bus', 'bus', 'Live bus arrivals for every stop in Singapore', 'https://apps.apple.com/sg/app/id6758246086'],
    ['GoSG Map', 'map', 'Find any HDB block by block number or postal code', 'https://apps.apple.com/sg/app/id6840488990'],
    ['GoSG Explore', 'explore', 'Collect stamps at 37 places around Singapore', 'https://apps.apple.com/sg/app/id6837199347'],
    ['GoSG Holiday', 'holiday', 'Public and school holidays, with long weekends', 'https://apps.apple.com/sg/app/id6839470526'],
    ['GoSG Neighbour', 'neighbour', 'Today in your HDB town: weather, PSI, hawker closures', 'https://apps.apple.com/sg/app/id6836602787']
  ];
  var GLOBAL = [
    ['Oldground', 'oldground', 'Drop a pin anywhere and hear what happened right there', 'https://apps.apple.com/app/id6760963039'],
    ['Mezo', 'mezo', '35 measuring tools and 8 home project calculators', 'https://apps.apple.com/app/id6760995450'],
    ['Spotlens', 'spotlens', 'Identify plants, insects, coins and more from one photo', 'https://apps.apple.com/app/id6833516514'],
    ['NoteBuddy', 'notebuddy', 'Talk, and get a transcript, summary and to-dos', 'https://apps.apple.com/app/id6759379770'],
    ['Tapewell', 'tapewell', 'A voice recorder that never loses a recording', 'https://apps.apple.com/app/id6840544282'],
    ['PocketGB', 'pocketgb', 'See how many GB you can free, and clear duplicates', 'https://apps.apple.com/app/id6759354771'],
    ['24 Math Master', '24math', 'The 24 card game: make 24 from 4 numbers', 'https://apps.apple.com/app/id6758396505']
  ];
  var path = location.pathname.replace(/^\/+/, '');
  var section = path.split('/')[0];
  if (/privacy|terms/.test(path) || document.querySelector('.gs-ad')) return;
  var sgPage = /^(bus|map|explore|holiday|neighbour|run|gosgrun|psle|lorong|)$/.test(section);
  var pool = (sgPage ? SG.concat(GLOBAL.slice(0, 2)) : GLOBAL.concat(SG.slice(0, 1)))
    .filter(function (a) { return a[1] !== section; });
  var app = pool[Math.floor(Math.random() * pool.length)];

  var css = '.gs-ad{display:block;max-width:720px;margin:28px auto;padding:0 16px;box-sizing:border-box;font:15px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:inherit}' +
    '.gs-ad .gsa-l{display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase;opacity:.55;margin:0 0 6px 2px}' +
    '.gs-ad a.gsa-c{display:flex;flex-direction:row;align-items:center;gap:14px;padding:14px;margin:0;border:1px solid rgba(127,127,127,.25);border-radius:16px;background:rgba(127,127,127,.07);color:inherit;text-decoration:none;box-shadow:none;text-align:left}' +
    '.gs-ad .gsa-i{display:block;width:56px;height:56px;border-radius:13px;flex:none;margin:0}' +
    '.gs-ad .gsa-t{display:block;flex:1;min-width:0}.gs-ad .gsa-n{display:block;font-size:16px;font-weight:700}.gs-ad .gsa-d{display:block;font-size:14px;opacity:.7}' +
    '.gs-ad .gsa-b{flex:none;font-style:normal;font-weight:700;font-size:14px;color:#fff;background:#16a34a;padding:7px 14px;border-radius:999px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var box = document.createElement('aside');
  box.className = 'gs-ad';
  function house() {
    box.innerHTML = '<span class="gsa-l">From the makers of this site</span>' +
      '<a class="gsa-c" rel="noopener" href="' + app[3] + '?ct=gosg-ad-' + (section || 'home') + '&pt=127920570">' +
      '<img class="gsa-i" alt="" loading="lazy" src="/' + app[1] + (app[1] === 'wayglobe' || app[1] === 'lessonreel' ? '' : '/img') + '/icon.jpg">' +
      '<span class="gsa-t"><span class="gsa-n">' + app[0] + '</span><span class="gsa-d">' + app[2] + '</span></span><span class="gsa-b">Get</span></a>';
  }
  if (ADSENSE_SLOT) {
    box.innerHTML = '<span class="gsa-l">Advertisement</span><ins class="adsbygoogle" style="display:block" data-ad-client="' + ADSENSE_CLIENT +
      '" data-ad-slot="' + ADSENSE_SLOT + '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
  } else house();
  var foot = document.querySelector('footer');
  if (foot) foot.parentNode.insertBefore(box, foot); else document.body.appendChild(box);
  if (ADSENSE_SLOT) {
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { house(); }
    setTimeout(function () {
      var ins = box.querySelector('ins');
      if (ins && ins.getAttribute('data-ad-status') !== 'filled') house();
    }, 4000);
  }
})();
