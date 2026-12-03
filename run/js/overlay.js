// Stats overlay and end card, drawn with Canvas 2D. The same function draws the live player's
// overlay and every frame of the exported video, so what you preview is what you get.

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, "PingFang SC", sans-serif';

export const KM = 1000, MI = 1609.344;

export function fmtDist(m, units) {
  const v = m / (units === 'mi' ? MI : KM);
  return v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.round(v).toString();
}
export function fmtTime(s) {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
}
export function paceOrSpeed(metres, secs, kind, units) {
  const unit = units === 'mi' ? MI : KM;
  if (!secs || metres < 150) return kind === 'ride' ? ['SPEED', '–', units === 'mi' ? 'mph' : 'km/h'] : ['PACE', '–:––', units === 'mi' ? '/mi' : '/km'];
  if (kind === 'ride') return ['SPEED', ((metres / unit) / (secs / 3600)).toFixed(1), units === 'mi' ? 'mph' : 'km/h'];
  const p = secs / (metres / unit);
  return ['PACE', p > 5999 ? '–:––' : fmtTime(p), units === 'mi' ? '/mi' : '/km'];
}

/**
 * @param ctx 2D context of a W×H canvas
 * @param info { title, sub, kind, units, total, movingTime, gain, hasTime, hasEle }
 * @param f frame from the timeline ({ dist, head: { mt }, endCard })
 */
export function drawOverlay(ctx, W, H, info, f) {
  const k = W / 1080;
  const px = (n) => Math.round(n * k);
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // top and bottom shades for legibility
  let g = ctx.createLinearGradient(0, 0, 0, px(330));
  g.addColorStop(0, 'rgba(8,10,18,0.62)'); g.addColorStop(1, 'rgba(8,10,18,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, px(330));
  g = ctx.createLinearGradient(0, H - px(440), 0, H);
  g.addColorStop(0, 'rgba(8,10,18,0)'); g.addColorStop(1, 'rgba(8,10,18,0.78)');
  ctx.fillStyle = g; ctx.fillRect(0, H - px(440), W, px(440));

  const main = 1 - f.endCard;
  ctx.globalAlpha = main;
  ctx.fillStyle = '#fff';
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = px(10);
  ctx.font = `700 ${px(54)}px ${FONT}`;
  ctx.fillText(ellipsis(ctx, info.title, W - px(128)), px(64), px(122));
  ctx.globalAlpha = main * 0.82;
  ctx.font = `500 ${px(32)}px ${FONT}`;
  ctx.fillText(ellipsis(ctx, info.sub, W - px(128)), px(64), px(172));

  // live stats row
  const cols = statCols(info, f.shown ?? f.dist, f.head?.mt ?? 0);
  const colW = (W - px(128)) / cols.length;
  cols.forEach(([label, value, unit], i) => {
    const x = px(64) + i * colW;
    ctx.globalAlpha = main * 0.72;
    ctx.font = `700 ${px(25)}px ${FONT}`;
    spaced(ctx, label, x, H - px(214), px(3));
    ctx.globalAlpha = main;
    ctx.font = `800 ${px(i === 0 ? 84 : 72)}px ${FONT}`;
    ctx.fillText(value, x, H - px(128));
    const w = ctx.measureText(value).width;
    ctx.font = `600 ${px(30)}px ${FONT}`;
    ctx.globalAlpha = main * 0.8;
    ctx.fillText(unit, x + w + px(8), H - px(128));
  });

  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.62;
  ctx.font = `500 ${px(21)}px ${FONT}`;
  ctx.fillText('© OpenStreetMap contributors · OpenFreeMap', px(64), H - px(52));
  ctx.textAlign = 'right';
  ctx.fillText('gosgapps.com/run', W - px(64), H - px(52));
  ctx.textAlign = 'left';

  // end card
  if (f.endCard > 0) {
    const a = f.endCard;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(9,11,20,0.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    const cy = H * 0.42;
    ctx.font = `700 ${px(50)}px ${FONT}`;
    ctx.fillText(ellipsis(ctx, info.title, W - px(140)), W / 2, cy - px(190));
    ctx.globalAlpha = a * 0.8;
    ctx.font = `500 ${px(30)}px ${FONT}`;
    ctx.fillText(ellipsis(ctx, info.sub, W - px(140)), W / 2, cy - px(140));
    ctx.globalAlpha = a;
    ctx.font = `800 ${px(190)}px ${FONT}`;
    const big = fmtDist(info.total, info.units);
    ctx.fillText(big, W / 2 - px(40), cy + px(70));
    const bw = ctx.measureText(big).width;
    ctx.textAlign = 'left';
    ctx.font = `700 ${px(54)}px ${FONT}`;
    ctx.fillText(info.units, W / 2 - px(40) + bw / 2 + px(12), cy + px(70));
    ctx.textAlign = 'center';
    const rest = [];
    if (info.hasTime) {
      rest.push(['TIME', fmtTime(info.movingTime), '']);
      rest.push(paceOrSpeed(info.total, info.movingTime, info.kind, info.units));
    }
    if (info.hasEle && info.gain >= 5) rest.push(['ELEV GAIN', String(Math.round(info.units === 'mi' ? info.gain * 3.28084 : info.gain)), info.units === 'mi' ? 'ft' : 'm']);
    const rw = (W - px(160)) / Math.max(rest.length, 1);
    rest.forEach(([label, value, unit], i) => {
      const x = px(80) + rw * (i + 0.5);
      ctx.globalAlpha = a * 0.7;
      ctx.font = `700 ${px(24)}px ${FONT}`;
      ctx.fillText(label, x, cy + px(170));
      ctx.globalAlpha = a;
      ctx.font = `800 ${px(58)}px ${FONT}`;
      ctx.fillText(value + (unit ? ` ${unit}` : ''), x, cy + px(240));
    });
    // footer
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, W / 2 - px(330), H - px(250), px(660), px(96), px(48));
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${px(34)}px ${FONT}`;
    ctx.fillText('Made with GoSG Map · gosgapps.com/run', W / 2, H - px(190));
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function statCols(info, dist, mt) {
  const cols = [['DISTANCE', fmtDist(dist, info.units), info.units]];
  if (info.hasTime) {
    cols.push(['TIME', fmtTime(mt), '']);
    cols.push(paceOrSpeed(dist, mt, info.kind, info.units));
  } else if (info.hasEle && info.gain >= 5) {
    cols.push(['ELEV GAIN', String(Math.round(info.units === 'mi' ? info.gain * 3.28084 : info.gain)), info.units === 'mi' ? 'ft' : 'm']);
  }
  return cols;
}

function spaced(ctx, text, x, y, gap) {
  for (const ch of text) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + gap; }
}
function ellipsis(ctx, s, max) {
  if (ctx.measureText(s).width <= max) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1);
  return s + '…';
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
