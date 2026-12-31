// לוח התערוכות: קורא את exhibitions.json ו-sources.json ומצייר את הכרטיסים.
const $ = (id) => document.getElementById(id);
const SITE = 'https://artcompass-il.vercel.app/';
const DAY = 864e5;
const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }));
const days = (iso) => Math.round((new Date(iso) - today) / DAY);
const fmt = (iso) => (iso ? iso.slice(2).split('-').reverse().join('.') : '');
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const web = (url) => (/^https:\/\//.test(url || '') ? url : '');
// Search ignores vowel marks, quote marks and hyphens, and treats וו/יי like ו/י.
const plain = (s) => String(s || '').replace(/[\u0591-\u05C7"'׳״’”“\-–]/g, '').replace(/ו+/g, 'ו').replace(/י+/g, 'י').toLowerCase();
// Must stay the same as code() in api/share.js.
function code(venue, title) {
  let h = 2166136261;
  for (const c of venue + '|' + title) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}

const PAPERS = ['#FBF8F1', '#F3E3B8', '#D9E4EC', '#F2D5C9', '#DCE5D5', '#E7D8C3'];
const TILTS = ['-0.8deg', '0.9deg', '-0.6deg', '0.7deg', '-1deg', '0.5deg'];
const ICONS = {
  whatsapp: '<path d="M3 21l1.6-4.6A9 9 0 1 1 8 19.6z"/><path d="M9 8.5c-.8 3 3.5 7.3 6.5 6.5l.5-1.5-2.2-1-1 1c-1.2-.5-2.3-1.6-2.8-2.8l1-1-1-2.2z"/>',
  facebook: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8h-1.2a2 2 0 0 0-2 2v11M9.5 13h5"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.2 6.8v.01"/>'
};
const PHONE = Boolean(navigator.share) && matchMedia('(pointer: coarse)').matches;

let items = [];
let when = '';

function prepare(data, sources) {
  const venues = Object.fromEntries(sources.venues.map((v) => [v.id, v]));
  const seed = data.items.map((x) => x.found).sort()[0];
  const open = data.items.filter((x) => !x.closes || days(x.closes) >= 0);
  // Open shows first (newest opening first, then those with no date), upcoming ones last (soonest first).
  const group = (x) => (x.opens && days(x.opens) > 0 ? 2 : x.opens ? 0 : 1);
  open.sort((a, b) => group(a) - group(b) || (group(a) === 2 ? a.opens.localeCompare(b.opens) : (b.opens || '').localeCompare(a.opens || '')));
  return open.map((x, i) => {
    const v = venues[x.venue] || { name: x.venue };
    const soon = Boolean(x.opens && days(x.opens) > 0);
    const ending = Boolean(!soon && x.closes && days(x.closes) <= 7);
    let status = ['מוצג כעת', '#0F4A24'];
    if (soon) status = ['נפתחת בקרוב', '#7C3403'];
    else if (ending) status = ['שבוע אחרון', '#9F1239'];
    else if (x.opens && days(x.opens) >= -7) status = ['נפתחה השבוע', '#17348F'];
    const id = code(x.venue, x.title);
    return {
      id, soon, ending,
      fresh: Boolean((x.opens && days(x.opens) <= 0 && days(x.opens) >= -14) || (x.found > seed && days(x.found) >= -7)),
      title: x.title,
      artists: x.artists || '',
      venueId: x.venue,
      venue: v.name,
      city: v.city || '',
      opens: x.opens || '',
      closes: x.closes || '',
      address: v.address || 'בדקו באתר',
      hours: v.hours || 'לא פורסמו, בדקו באתר',
      access: v.access === 'yes' ? 'נגיש' : v.access === 'no' ? 'לא נגיש' : 'בדקו באתר',
      url: web(x.url),
      text: x.more || x.desc || '',
      search: plain([x.title, x.artists, x.desc, x.more, v.name, v.city].join(' ')),
      status,
      venueCode: x.venue.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase(),
      serial: 'NO. ' + id.slice(0, 4).toUpperCase(),
      paper: PAPERS[i % PAPERS.length],
      tilt: TILTS[i % TILTS.length],
      style: ['ticket', 'invitation', 'pass'][i % 3]
    };
  });
}

/* ---- חלקי הכרטיס ---- */
const stamp = (x) => `<span class="rubber-stamp inline-block font-mono text-[10px] sm:text-[11px] font-bold px-2 py-0.5 border-2 rounded-xs" style="color:${x.status[1]};border-color:${x.status[1]};outline:1px solid ${x.status[1]};outline-offset:-4px;transform:rotate(-4deg)">${x.status[0]}</span>`;

const title = (x) => `<h2 class="font-serif text-2xl font-black text-ink leading-tight mb-1.5">${esc(x.title)}</h2><p class="card-artists text-muted">${esc(x.artists)}</p>`;

const description = (x) => (x.text
  ? `<div class="desc-box"><p class="card-desc">${esc(x.text)}</p><button type="button" class="more-btn" hidden aria-expanded="false" aria-label="הרחבת התיאור: ${esc(x.title)}"></button></div>`
  : '');

const pageLink = (x) => (x.url
  ? `<a class="page-link" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="לדף התערוכה ${esc(x.title)} (נפתח בחלון חדש)">לדף התערוכה</a>`
  : '');

function dates(x) {
  const hidden = (shown, said) => `<span aria-hidden="true">${shown}</span><span class="vh" dir="rtl">${said}</span>`;
  if (x.opens && x.closes) return fmt(x.opens) + ' — ' + fmt(x.closes);
  if (x.opens) return fmt(x.opens) + ' — ' + hidden('?', 'תאריך נעילה לא פורסם');
  if (x.closes) return '— ' + fmt(x.closes);
  return hidden('?', 'תאריכים לא פורסמו');
}

const venueBlock = (x) => `<p class="text-sm font-bold text-ink leading-snug">${esc(x.venue)}</p>
  <div class="flex items-center justify-between gap-2 mt-1 text-xs text-muted"><span>${esc(x.city)}</span><span class="font-mono text-[11px]" dir="ltr">${dates(x)}</span></div>`;

function details(x) {
  const row = (label, value) => `<div class="flex gap-2"><dt>${label}:</dt><dd>${value}</dd></div>`;
  return `<details class="fold"><summary aria-label="כתובת, שעות ונגישות: ${esc(x.title)}">כתובת, שעות ונגישות</summary><dl class="card-info">` +
    row('כתובת', esc(x.address)) + row('שעות', x.hours.split(' · ').map(esc).join('<br>')) + row('נגישות', esc(x.access)) + '</dl></details>';
}

function shareText(x) {
  const range = [fmt(x.opens), fmt(x.closes)].filter(Boolean).join(' — ');
  return [x.title + (x.artists ? ' – ' + x.artists : ''), [x.venue, x.city].filter(Boolean).join(', '), range].filter(Boolean).join('\n');
}

function shareIcons(x) {
  const url = SITE + 'x/' + x.id;
  const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  const link = (name, label, href) => `<a class="sh" href="${esc(href)}" target="_blank" rel="noopener" title="${label}" aria-label="${label}: ${esc(x.title)} (נפתח בחלון חדש)">${svg(name)}</a>`;
  const button = (name, label) => `<button type="button" class="sh" data-share="${name}" data-id="${x.id}" title="${label}" aria-label="${label}: ${esc(x.title)}">${svg(name)}</button>`;
  return '<span class="shares">' +
    link('whatsapp', 'שיתוף בוואטסאפ', 'https://wa.me/?text=' + encodeURIComponent(shareText(x) + '\n' + url)) +
    link('facebook', 'שיתוף בפייסבוק', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url)) +
    button('link', PHONE ? 'שיתוף קישור' : 'העתקת קישור') +
    (PHONE ? button('instagram', 'שיתוף באינסטגרם') : '') + '</span>';
}

/* ---- שלושה עיצובי כרטיס ---- */
const attrs = (x, label, cls) => `aria-label="${label}: ${esc(x.title)}" class="ephemera-card card-paper-texture relative ${cls}" style="background-color:${x.paper};--tilt:${x.tilt}"`;

const CARDS = {
  ticket: (x) => `<article ${attrs(x, 'כרטיס כניסה', 'flex rounded-md border border-ink/20 min-h-[275px]')}>
    <div class="ticket-notch-top" aria-hidden="true"></div><div class="ticket-notch-bottom" aria-hidden="true"></div>
    <div class="flex-1 p-5 flex flex-col justify-between min-w-0">
      <div>
        <div class="flex items-start justify-between gap-2 mb-3"><span class="font-mono text-[10px] uppercase tracking-widest text-muted"><span lang="en" aria-hidden="true">ADMISSION · </span>כרטיס כניסה</span>${stamp(x)}</div>
        ${title(x)}${description(x)}
      </div>
      <div class="space-y-3">
        ${pageLink(x)}
        <div class="pt-3 border-t border-dashed border-ink/20">${venueBlock(x)}</div>
        ${details(x)}
        <div class="flex items-center justify-between gap-2 pt-1">${shareIcons(x)}</div>
      </div>
    </div>
    <div class="w-[86px] shrink-0 border-r-2 border-dashed border-ink/25 p-2.5 flex flex-col items-center justify-between bg-ink/[0.03]" aria-hidden="true">
      <span class="font-mono text-[11px] font-bold tracking-widest text-ink/80">${x.venueCode}</span>
      <span class="stub-vertical font-mono text-[10px] font-semibold tracking-widest text-muted" dir="ltr">${x.serial}</span>
    </div>
  </article>`,

  invitation: (x) => `<article ${attrs(x, 'הזמנה לתערוכה', 'p-3.5 border border-ink/20 min-h-[275px] flex flex-col')}>
    <div class="masking-tape" aria-hidden="true"></div>
    <div class="flex-1 border border-ink/30 p-4 flex flex-col justify-between relative" style="outline:1px solid rgba(31,29,26,0.16);outline-offset:3px">
      <div>
        <div class="flex items-center justify-between gap-2 mb-3"><span class="text-[11px] font-bold tracking-widest text-muted">הזמנה לתערוכה</span>${stamp(x)}</div>
        ${title(x)}${description(x)}
      </div>
      ${pageLink(x)}
      <div class="mt-4 pt-3 border-t border-ink/15 space-y-3">
        <div>${venueBlock(x)}</div>
        ${details(x)}
        <div class="flex items-center justify-between gap-2">${shareIcons(x)}<span class="font-mono text-[10px] text-muted" dir="ltr" aria-hidden="true">${x.serial}</span></div>
      </div>
    </div>
  </article>`,

  pass: (x) => `<article ${attrs(x, 'תג כניסה לתערוכה', 'rounded-lg border border-ink/25 min-h-[275px] flex flex-col overflow-hidden')}>
    <div class="bg-ink text-[#FBF8F1] px-4 py-2.5 flex items-center justify-between gap-2 relative" aria-hidden="true">
      <span class="font-mono text-[10px] tracking-widest uppercase">EXHIBITION PASS</span><div class="punched-hole"></div><span class="font-mono text-[10px] opacity-80" dir="ltr">${x.serial}</span>
    </div>
    <div class="p-5 flex-1 flex flex-col justify-between">
      <div><div class="mb-2.5">${stamp(x)}</div>${title(x)}${description(x)}</div>
      ${pageLink(x)}
      <div class="mt-4 pt-3 border-t border-ink/15 space-y-3">
        <div>${venueBlock(x)}</div>
        ${details(x)}
        <div class="flex items-center justify-between gap-2">${shareIcons(x)}</div>
      </div>
    </div>
  </article>`
};
const card = (x) => CARDS[x.style](x);

// The "+" shows only when the text is longer than what fits.
function markMore() {
  document.querySelectorAll('.desc-box:not(.open)').forEach((box) => {
    const p = box.querySelector('.card-desc');
    box.querySelector('.more-btn').hidden = p.scrollHeight <= p.clientHeight + 1;
  });
}

// The exhibition code from a shared link (#x=...), if any.
const sharedCode = () => (location.hash.startsWith('#x=') ? location.hash.slice(3) : '');

function render() {
  const grid = $('ephemera-grid');
  const one = sharedCode() && items.find((x) => x.id === sharedCode());
  $('clear').hidden = !$('search-input').value;
  if (one) {
    grid.innerHTML = '<div class="shared-head"><h2>התערוכה ששותפה</h2><button type="button" id="all">לכל התערוכות</button></div>' + card(one);
    $('all').onclick = () => { history.replaceState(null, '', location.pathname); render(); };
    $('empty-state').classList.add('hidden');
    $('results-counter').textContent = '';
    $('said').textContent = 'מוצגת התערוכה ' + one.title;
    return markMore();
  }
  const city = $('city').value;
  const venue = $('venue').value;
  const words = plain($('search-input').value).split(/\s+/).filter(Boolean);
  const shown = items.filter((x) =>
    (!city || x.city === city) && (!venue || x.venueId === venue) &&
    (!when || (when === 'new' ? x.fresh : x[when])) && words.every((w) => x.search.includes(w)));
  grid.innerHTML = shown.map(card).join('');
  $('empty-state').classList.toggle('hidden', shown.length > 0);
  const count = shown.length === 0 ? 'לא נמצאו תערוכות' : shown.length === 1 ? 'מוצגת תערוכה אחת' : 'מוצגות ' + shown.length + ' תערוכות';
  $('results-counter').textContent = shown.length && shown.length < items.length ? count : '';
  $('said').textContent = count;
  markMore();
}

/* ---- סינון ---- */
function fillVenues() {
  const city = $('city').value;
  const chosen = $('venue').value;
  const count = {};
  const name = {};
  items.forEach((x) => {
    name[x.venueId] = x.venue;
    if (!city || x.city === city) count[x.venueId] = (count[x.venueId] || 0) + 1;
  });
  $('venue').replaceChildren(new Option('כל המוזיאונים והגלריות', ''), ...Object.keys(count)
    .sort((a, b) => name[a].localeCompare(name[b], 'he'))
    .map((id) => new Option(name[id] + ' (' + count[id] + ')', id)));
  $('venue').value = count[chosen] ? chosen : '';
}

// Cities with 3 places or more first (biggest first), a dashed line, then the rest א–ת.
function fillCities() {
  const perCity = {};
  const seen = new Set();
  items.forEach((x) => {
    if (seen.has(x.venueId) || !x.city) return;
    seen.add(x.venueId);
    perCity[x.city] = (perCity[x.city] || 0) + 1;
  });
  const cities = Object.keys(perCity);
  const top = cities.filter((c) => perCity[c] >= 3).sort((a, b) => perCity[b] - perCity[a]);
  const rest = cities.filter((c) => !top.includes(c)).sort((a, b) => a.localeCompare(b, 'he'));
  top.forEach((c) => $('city').append(new Option(c, c)));
  if (top.length && rest.length) $('city').append(document.createElement('hr'));
  rest.forEach((c) => $('city').append(new Option(c, c)));
}

function press() {
  $('when').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === when));
}

function reset() {
  $('search-input').value = '';
  $('city').value = '';
  fillVenues();
  $('venue').value = '';
  when = '';
  press();
  history.replaceState(null, '', location.pathname);
  render();
  scrollTo(0, 0);
}

/* ---- התראות: הטלפון יוצר מפתחות, והמשתמש מדביק אותם פעם אחת בסוד ב-GitHub ---- */
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function enableNotifications() {
  const box = $('setup');
  box.hidden = false;
  const make = (tag, text) => Object.assign(document.createElement(tag), text ? { textContent: text } : {});
  const say = (t) => box.replaceChildren(make('p', t));
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return say('הדפדפן לא תומך בהתראות. ב-iPhone: כפתור השיתוף, "הוסף למסך הבית", ואז לפתוח מהאייקון.');
  }
  if (await Notification.requestPermission() !== 'granted') return say('לא ניתנה הרשאה להתראות.');
  const reg = await navigator.serviceWorker.ready;
  let config = localStorage.getItem('push-config');
  let sub = await reg.pushManager.getSubscription();
  if (!sub || !config) {
    if (sub) await sub.unsubscribe();
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const publicRaw = await crypto.subtle.exportKey('raw', pair.publicKey);
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicRaw });
    config = JSON.stringify({ publicKey: b64(publicRaw), privateKey: jwk.d, subscription: sub.toJSON() });
    localStorage.setItem('push-config', config);
  }
  const area = make('textarea');
  area.value = config; area.readOnly = true; area.setAttribute('aria-label', 'קוד ההתראות');
  const copy = make('button', 'העתקה');
  copy.onclick = () => navigator.clipboard.writeText(config).then(() => (copy.textContent = 'הועתק'));
  box.replaceChildren(make('p', 'צעד אחד אחרון: העתיקו את הקוד ושמרו אותו ב-GitHub כסוד בשם PUSH_CONFIG. הקוד פרטי, אל תשלחו אותו לאף אחד.'), area, copy);
}

/* ---- אירועים וטעינה ---- */
$('ephemera-grid').addEventListener('click', (e) => {
  const more = e.target.closest('.more-btn');
  if (more) return more.setAttribute('aria-expanded', more.closest('.desc-box').classList.toggle('open'));
  const share = e.target.closest('[data-share]');
  if (!share) return;
  const x = items.find((i) => i.id === share.dataset.id);
  const url = SITE + 'x/' + x.id;
  if (PHONE) return navigator.share({ title: x.title, text: share.dataset.share === 'instagram' ? shareText(x) : x.title, url }).catch(() => {});
  navigator.clipboard.writeText(url).then(() => {
    share.classList.add('done');
    $('said').textContent = 'הקישור הועתק';
    setTimeout(() => share.classList.remove('done'), 1500);
  });
});
$('home').onclick = (e) => { e.preventDefault(); reset(); };
$('reset').onclick = reset;
$('city').onchange = () => { fillVenues(); render(); };
$('venue').onchange = render;
$('search-input').oninput = () => { clearTimeout(window.st); window.st = setTimeout(render, 150); };
$('search-input').onkeydown = (e) => { if (e.key === 'Escape') { $('search-input').value = ''; render(); } };
$('clear').onclick = () => { $('search-input').value = ''; render(); $('search-input').focus(); };
$('when').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) { when = b.dataset.v; press(); render(); }
};
$('rights').onclick = () => $('legal').showModal();
$('legal').onclick = (e) => { if (e.target === $('legal')) $('legal').close(); };
// One-time setup is done, so the button shows only when the address ends with #push.
$('notify').hidden = location.hash !== '#push';
$('notify').onclick = () => enableNotifications().catch((e) => { $('setup').hidden = false; $('setup').textContent = 'ההפעלה נכשלה: ' + e.message; });
addEventListener('hashchange', () => { $('notify').hidden = location.hash !== '#push'; if (items.length && location.hash !== '#ephemera-grid') { render(); scrollTo(0, 0); } });
addEventListener('resize', () => { clearTimeout(window.rz); window.rz = setTimeout(markMore, 150); });
document.fonts.ready.then(markMore);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

const get = (f) => fetch(f, { cache: 'no-store' }).then((r) => { if (!r.ok) throw r.status; return r.json(); });
Promise.all([get('exhibitions.json'), get('sources.json')]).then(([data, sources]) => {
  items = prepare(data, sources);
  $('n-shows').textContent = items.length;
  $('n-places').textContent = new Set(items.map((x) => x.venueId)).size;
  $('updated').textContent = 'עודכן: ' + data.updated.split('-').reverse().join('.');
  fillCities();
  fillVenues();
  render();
}).catch(() => { $('ephemera-grid').innerHTML = '<p class="shared-head">לא הצלחתי לטעון את הנתונים. נסו לרענן.</p>'; });
