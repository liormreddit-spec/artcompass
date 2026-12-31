const $ = id => document.getElementById(id);
const DAY = 864e5;
const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }));
const days = iso => Math.round((new Date(iso) - today) / DAY);
const fmt = iso => iso ? iso.split('-').reverse().join('.') : '';
const web = url => /^https:\/\//.test(url || '') ? url : '';
let items = [], venues = {}, descCount = 0;

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

// "new": opened in the last two weeks, or added by the daily run in the last week (not the first seed).
const isNew = (x, seed) => Boolean((x.opens && days(x.opens) <= 0 && days(x.opens) >= -14) || (x.found > seed && days(x.found) >= -7));

function status(x, seed) {
  if (x.opens && days(x.opens) > 0) return ['soon', 'נפתחת בקרוב'];
  if (x.closes && days(x.closes) <= 7) return ['ending', 'ננעלת בקרוב'];
  if (isNew(x, seed)) return ['new', 'חדש'];
  return ['', ''];
}

// Two lines on the card; the longer text (or the full short one) opens over it on mouse hover, or with the "+" button.
function description(x) {
  const d = el('div', '', 'desc');
  const more = el('div', x.more || x.desc, 'more');
  more.id = 'more-' + (++descCount);
  const b = el('button', '', 'toggle');
  b.type = 'button'; b.hidden = true;
  b.setAttribute('aria-label', 'תיאור מלא: ' + x.title);
  b.setAttribute('aria-controls', more.id);
  b.setAttribute('aria-expanded', 'false');
  d.append(el('div', x.desc, 'short'), b, more);
  if (x.more) d.dataset.more = '1';
  d.onclick = () => { if (d.classList.contains('has-more')) setOpen(d, !d.classList.contains('open')); };
  d.onmouseleave = () => d.classList.remove('closed');
  return d;
}

function setOpen(d, open) {
  d.classList.toggle('open', open);
  d.classList.toggle('closed', !open);
  d.querySelector('.toggle').setAttribute('aria-expanded', open);
}

// A "+" shows on a description only when there is more to read (a longer text, or a cut-off short one).
function markMore() {
  document.querySelectorAll('.desc').forEach(d => {
    const s = d.querySelector('.short');
    const has = Boolean(d.dataset.more) || s.scrollHeight > s.clientHeight + 1;
    d.classList.toggle('has-more', has);
    d.querySelector('.toggle').hidden = !has;
  });
}

// Escape closes an open description; so does moving on to another part of the page.
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('.desc.open, .desc:hover').forEach(d => setOpen(d, false));
});
document.addEventListener('focusout', e => {
  const d = e.target.closest?.('.desc.open');
  if (d && !d.contains(e.relatedTarget)) setOpen(d, false);
});

// Accessibility mark: wheelchair icon (crossed out when not accessible, with a "!" when unknown) plus text.
function accessRow(access) {
  const state = access === 'yes' || access === 'no' ? access : 'unknown';
  const d = el('div');
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<circle cx="11" cy="4.5" r="1.8"/><path d="M11 7.5v7h5l2.5 5"/><path d="M11 11h5"/><path d="M7.5 12a5 5 0 1 0 7 6.5"/>' + { yes: '', no: '<path d="M3 3l18 18"/>', unknown: '<path stroke-width="1.5" d="M19.5 3v6"/><path stroke-width="1.8" d="M19.5 12v.01"/>' }[state];
  const t = el('span', { yes: 'נגיש', no: 'לא נגיש', unknown: 'בדקו באתר' }[state]);
  const w = el('div', '', 'acc ' + state);
  w.append(s, t);
  d.append(el('strong', 'נגישות'), w);
  return d;
}

function row(label, value) {
  const d = el('div');
  d.append(el('strong', label), el('div', value));
  d.lastChild.style.whiteSpace = 'pre-line';
  return d;
}

function card(x) {
  const v = venues[x.venue] || { name: x.venue };
  const a = el('article');
  if (web(x.image)) {
    const img = el('img');
    img.src = x.image; img.alt = 'תמונה מהתערוכה ' + x.title; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
    img.onerror = () => img.remove();
    a.append(img);
  }
  const b = el('div', '', 'body');
  if (x.label) b.append(el('span', x.label, 'badge'));
  b.append(el('h3', x.title), el('div', x.artists, 'artists'));
  if (x.desc) b.append(description(x));
  b.append(el('div', [v.name, v.city].filter(Boolean).join(' · ')));
  b.append(el('div', 'פתיחה: ' + (fmt(x.opens) || 'לא פורסם') + (x.closes ? ' · נעילה: ' + fmt(x.closes) : ''), 'meta'));
  if (x.note) b.append(el('div', x.note, 'meta'));
  // Opening hours and address: separate, labelled blocks.
  const info = el('div', '', 'info');
  info.append(row('שעות פתיחה', v.hours ? v.hours.split(' · ').join('\n') : 'לא פורסמו, בדקו באתר'));
  if (v.address) info.append(row('כתובת', v.address));
  info.append(accessRow(v.access));
  b.append(info);
  const foot = el('div', '', 'foot');
  if (web(x.url)) {
    const link = el('a', 'לדף התערוכה');
    link.href = x.url; link.target = '_blank'; link.rel = 'noopener';
    link.setAttribute('aria-label', 'לדף התערוכה ' + x.title + ' (נפתח בחלון חדש)');
    foot.append(link);
  }
  foot.append(shareControls(x, v));
  b.append(foot);
  a.append(b);
  return a;
}

// Sharing: one small button per card that opens WhatsApp, Facebook and Instagram.
const SITE = 'https://artcompass-il.vercel.app/';
const ICONS = {
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/>',
  whatsapp: '<path d="M3 21l1.6-4.6A9 9 0 1 1 8 19.6z"/><path d="M9 8.5c-.8 3 3.500 7.300 6.500 6.500l.5-1.500-2.200-1-1 1c-1.200-.5-2.300-1.600-2.800-2.800l1-1-1-2.200z"/>',
  facebook: '<circle cx="12" cy="12" r="9"/><path d="M15.500 8h-1.200a2 2 0 0 0-2 2v11M9.500 13h5"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.200 6.800v.01"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.400 0l3-3a4.5 4.5 0 0 0-6.400-6.400l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.400 0l-3 3a4.5 4.5 0 0 0 6.400 6.400l1-1"/>'
};

function iconButton(tag, icon, label) {
  const e = el(tag, '', 'ic ' + icon);
  if (tag === 'button') e.type = 'button';
  e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[icon] + '</svg>';
  e.setAttribute('aria-label', label);
  e.title = label;
  return e;
}

// A short, stable code per exhibition, so a shared link opens that exhibition.
function code(x) {
  let h = 2166136261;
  for (const c of x.venue + '|' + x.title) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}

function shareControls(x, v) {
  const url = SITE + 'x/' + code(x);
  const dates = [x.opens && 'פתיחה: ' + fmt(x.opens), x.closes && 'נעילה: ' + fmt(x.closes)].filter(Boolean).join(' · ');
  const text = [x.title + (x.artists ? ' – ' + x.artists : ''), [v.name, v.city].filter(Boolean).join(', '), dates].filter(Boolean).join('\n');
  const full = text + '\n' + url;
  const wrap = el('div', '', 'share'), menu = el('span', '', 'targets'), status = el('span', '', 'said');
  menu.hidden = true;
  status.setAttribute('role', 'status');
  const toggle = iconButton('button', 'share', 'שיתוף התערוכה ' + x.title);
  toggle.setAttribute('aria-expanded', 'false');
  // Instagram takes a picture file, not a link. It is offered on phones only: computers cannot share to it.
  const phone = Boolean(navigator.share) && matchMedia('(pointer: coarse)').matches;
  // The picture is fetched when the menu opens, because a phone allows sharing only right after a tap.
  let photo;
  const fetchPhoto = () => photo || (photo = web(x.image) ? jpeg('/api/share?img=1&code=' + code(x)) : Promise.resolve(null));
  toggle.onclick = () => {
    if (phone && menu.hidden) fetchPhoto().then(f => wrap.file = f);
    menu.hidden = !menu.hidden;
    status.textContent = '';
    toggle.setAttribute('aria-expanded', !menu.hidden);
  };
  const outside = (icon, label, href) => {
    const l = iconButton('a', icon, label);
    l.href = href; l.target = '_blank'; l.rel = 'noopener';
    return l;
  };
  const insta = iconButton('button', 'instagram', 'שיתוף באינסטגרם');
  insta.onclick = () => {
    const file = wrap.file;
    // No picture (or the phone cannot share files): share the text and link instead.
    if (!file || !navigator.canShare?.({ files: [file] }))
      return navigator.share({ title: x.title, text, url }).catch(() => {});
    navigator.clipboard.writeText(full).then(() => status.textContent = 'הטקסט הועתק. הדביקו אותו בכיתוב.', () => {});
    navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') status.textContent = 'השיתוף לא הצליח. לחצו שוב.'; });
  };
  menu.append(
    outside('whatsapp', 'שיתוף בוואטסאפ', 'https://wa.me/?text=' + encodeURIComponent(full)),
    outside('facebook', 'שיתוף בפייסבוק', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url)));
  if (phone) menu.append(insta);
  // The plain link: phones open their share sheet, computers copy it.
  const link = iconButton('button', 'link', phone ? 'שיתוף קישור' : 'העתקת קישור');
  link.onclick = () => {
    if (phone) return navigator.share({ title: x.title, url }).catch(() => {});
    navigator.clipboard.writeText(url).then(() => status.textContent = 'הקישור הועתק.', () => status.textContent = 'ההעתקה לא הצליחה.');
  };
  menu.append(link);
  wrap.append(menu, toggle, status);
  return wrap;
}

// A picture as a JPEG file (the format Instagram accepts best); null when it cannot be loaded.
async function jpeg(src) {
  try {
    const r = await fetch(src);
    if (!r.ok) return null;
    const img = await createImageBitmap(await r.blob());
    const c = el('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0);
    const blob = await new Promise(done => c.toBlob(done, 'image/jpeg', .92));
    return blob && new File([blob], 'exhibition.jpg', { type: 'image/jpeg' });
  } catch { return null; }
}

// The code of a shared exhibition, when the page was opened from a shared link.
const sharedCode = () => location.hash.startsWith('#x=') ? location.hash.slice(3) : '';

function showAll() {
  history.replaceState(null, '', location.pathname);
  render();
}

let when = '';

// Search ignores vowel marks, quote marks and hyphens, and treats וו/יי like ו/י, so "תקוה" finds "תקווה".
const plain = s => String(s || '').replace(/[\u0591-\u05C7"'׳״’”“\-–]/g, '').replace(/ו+/g, 'ו').replace(/י+/g, 'י').toLowerCase();
const searchText = x => plain([x.title, x.artists, x.desc, x.more, venues[x.venue]?.name, venues[x.venue]?.city].join(' '));

function render() {
  const city = $('city').value, venue = $('venue').value;
  const words = plain($('q').value).split(/\s+/).filter(Boolean);
  $('clear').hidden = !$('q').value;
  const one = sharedCode() && items.find(x => code(x) === sharedCode());
  if (one) {
    const back = el('button', 'לכל התערוכות', 'back');
    back.type = 'button'; back.onclick = showAll;
    const top = el('div', '', 'msg');
    top.append(back);
    $('list').replaceChildren(el('h2', 'התערוכה ששותפה', 'group'), top, card(one));
    $('count').textContent = 'מוצגת התערוכה ' + one.title;
    $('found').textContent = '';
    return markMore();
  }
  const shown = items.filter(x => (!city || venues[x.venue]?.city === city) && (!venue || x.venue === venue) && (!when || (when === 'new' ? x.fresh : x.kind === when)) && words.every(w => x.search.includes(w)));
  // Default view: new exhibitions first, then everything else. A single place or a search is one list.
  const fresh = when || venue || words.length ? [] : shown.filter(x => x.fresh);
  const rest = shown.filter(x => !fresh.includes(x));
  const list = fresh.length
    ? [el('h2', 'תערוכות חדשות', 'group'), ...fresh.map(card), el('h2', 'שאר התערוכות', 'group'), ...rest.map(card)]
    : [el('h2', 'תערוכות', 'sr'), ...rest.map(card)];
  const none = words.length ? 'לא נמצאו תערוכות. נסו מילה אחרת או נקו את החיפוש.' : 'אין תערוכות להצגה כאן.';
  $('list').replaceChildren(...(shown.length ? list : [el('p', none, 'msg')]));
  $('count').textContent = shown.length ? 'מוצגות ' + shown.length + ' תערוכות' : none;
  $('found').textContent = words.length && shown.length ? (shown.length === 1 ? 'נמצאה תערוכה אחת שמתאימה' : 'נמצאו ' + shown.length + ' תערוכות שמתאימות') + ' ל"' + $('q').value.trim() + '"' : '';
  markMore();
}

// Totals over the banner; the numbers count up once (not for people who asked for less motion).
function showStats(shows, places) {
  const num = n => el('b', String(n));
  const a = num(shows), b = num(places), l1 = el('span'), l2 = el('span');
  l1.append(a, ' תערוכות'); l2.append(b, ' מוזיאונים וגלריות');
  $('stats').replaceChildren(l1, l2);
  $('stats').hidden = false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = performance.now();
  const step = now => {
    const p = Math.min(1, Math.max(0, (now - start) / 1200)), ease = 1 - (1 - p) ** 3;
    a.textContent = Math.round(shows * ease); b.textContent = Math.round(places * ease);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // Animation frames pause in a background tab; make sure the final numbers are there.
  setTimeout(() => { a.textContent = shows; b.textContent = places; }, 1500);
}

async function load() {
  const get = f => fetch(f, { cache: 'no-store' }).then(r => { if (!r.ok) throw r.status; return r.json(); });
  const [data, src] = await Promise.all([get('exhibitions.json'), get('sources.json')]);
  venues = Object.fromEntries(src.venues.map(v => [v.id, v]));
  const seed = data.items.map(x => x.found).sort()[0];
  items = data.items.filter(x => !x.closes || days(x.closes) >= 0);
  items.forEach(x => { [x.kind, x.label] = status(x, seed); x.fresh = isNew(x, seed); x.search = searchText(x); });
  // Open shows first (newest opening first, then those with no date), upcoming ones last (soonest first).
  const group = x => x.opens && days(x.opens) > 0 ? 2 : x.opens ? 0 : 1;
  items.sort((a, b) => group(a) - group(b) || (group(a) === 2 ? a.opens.localeCompare(b.opens) : (b.opens || '').localeCompare(a.opens || '')));
  $('updated').textContent = 'עודכן: ' + fmt(data.updated);
  showStats(items.length, new Set(items.map(x => x.venue)).size);
  // Cities with the most museums and galleries first (3 or more, biggest first), a dashed line, then the rest A-B.
  const perCity = {};
  [...new Set(items.map(x => x.venue))].forEach(id => { const c = venues[id]?.city; if (c) perCity[c] = (perCity[c] || 0) + 1; });
  const cities = Object.keys(perCity);
  const top = cities.filter(c => perCity[c] >= 3).sort((a, b) => perCity[b] - perCity[a]);
  const rest = cities.filter(c => !top.includes(c)).sort((a, b) => a.localeCompare(b, 'he'));
  top.forEach(c => $('city').append(new Option(c, c)));
  if (top.length && rest.length) {
    $('city').append(document.createElement('hr'));
  }
  rest.forEach(c => $('city').append(new Option(c, c)));
  fillVenues();
  render();
}

// Places that have exhibitions now, narrowed to the chosen city, with how many each shows.
function fillVenues() {
  const city = $('city').value, count = {};
  items.forEach(x => { if (!city || venues[x.venue]?.city === city) count[x.venue] = (count[x.venue] || 0) + 1; });
  const name = id => venues[id]?.name || id;
  const chosen = $('venue').value;
  $('venue').replaceChildren(new Option('כל המוזיאונים והגלריות', ''), ...Object.keys(count)
    .sort((a, b) => name(a).localeCompare(name(b), 'he'))
    .map(id => new Option(name(id) + ' (' + count[id] + ')', id)));
  $('venue').value = count[chosen] ? chosen : '';
}

// Push setup: the phone creates its own keys; the user pastes the result once into a GitHub secret.
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function enableNotifications() {
  const box = $('setup');
  box.hidden = false;
  const say = t => box.replaceChildren(el('p', t));
  if (!('serviceWorker' in navigator) || !('PushManager' in window))
    return say('הדפדפן לא תומך בהתראות. ב-iPhone: כפתור השיתוף, "הוסף למסך הבית", ואז לפתוח מהאייקון.');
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
  const area = el('textarea'); area.value = config; area.readOnly = true; area.setAttribute('aria-label', 'קוד ההתראות');
  const copy = el('button', 'העתקה');
  copy.onclick = () => navigator.clipboard.writeText(config).then(() => copy.textContent = 'הועתק');
  box.replaceChildren(el('p', 'צעד אחד אחרון: העתיקו את הקוד ושמרו אותו ב-GitHub כסוד בשם PUSH_CONFIG. הקוד פרטי, אל תשלחו אותו לאף אחד.'), area, copy);
}

$('city').onchange = () => { fillVenues(); render(); };
$('venue').onchange = render;
$('q').oninput = () => { clearTimeout(window.st); window.st = setTimeout(render, 150); };
$('clear').onclick = () => { $('q').value = ''; render(); $('q').focus(); };
$('q').onkeydown = e => { if (e.key === 'Escape' && $('q').value) $('clear').onclick(); };
// The "when" filter is a row of buttons; the pressed one is highlighted.
$('when').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  when = b.dataset.v;
  $('when').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  render();
};
window.addEventListener('resize', () => { clearTimeout(window.rz); window.rz = setTimeout(markMore, 150); });
// One-time setup is done, so the button shows only when the address ends with #push (e.g. for a new phone).
$('notify').hidden = location.hash !== '#push';
$('notify').onclick = () => enableNotifications().catch(e => $('setup').replaceChildren(el('p', 'ההפעלה נכשלה: ' + e.message)));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
load().catch(() => $('list').replaceChildren(el('p', 'לא הצלחתי לטעון את הנתונים. נסו לרענן.', 'msg')));
window.addEventListener('hashchange', () => { if (items.length) { render(); scrollTo(0, 0); } });
// The banner leads back to the main view: no shared exhibition, search or filters.
$('home').onclick = e => {
  e.preventDefault();
  $('q').value = $('city').value = '';
  fillVenues();
  $('venue').value = '';
  $('when').querySelector('[data-v=""]').click();
  showAll();
  scrollTo(0, 0);
};
