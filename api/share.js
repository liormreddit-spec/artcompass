// A page per exhibition, so Facebook and WhatsApp preview that exhibition. People are sent on to the board.
const data = require('../exhibitions.json');
const sources = require('../sources.json');

const SITE = 'https://artcompass-il.vercel.app/';
const esc = s => String(s || '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = iso => iso ? iso.split('-').reverse().join('.') : '';

// Must stay the same as code() in app.js.
function code(x) {
  let h = 2166136261;
  for (const c of x.venue + '|' + x.title) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}

module.exports = (req, res) => {
  const x = data.items.find(i => code(i) === req.query.code);
  if (!x) {
    res.statusCode = 302;
    res.setHeader('Location', '/');
    return res.end();
  }
  const v = sources.venues.find(i => i.id === x.venue) || { name: x.venue };
  const title = x.title + (x.artists ? ' – ' + x.artists : '');
  const dates = [x.opens && 'פתיחה: ' + fmt(x.opens), x.closes && 'נעילה: ' + fmt(x.closes)].filter(Boolean).join(' · ');
  const text = [[v.name, v.city].filter(Boolean).join(', '), dates, x.desc].filter(Boolean).join(' · ');
  const image = /^https:\/\//.test(x.image || '') ? x.image : SITE + 'banner-wide-v2.jpg';
  const board = '/#x=' + code(x);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="אז מה רואים השבוע?">
<meta property="og:url" content="${SITE}x/${code(x)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(text)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
</head>
<body>
<p><a href="${board}">${esc(title)}</a></p>
<script>location.replace('${board}')</script>
</body>
</html>`);
};
