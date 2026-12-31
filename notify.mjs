// Send one push notification about exhibitions added by the latest push. A manual run sends a test.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import webpush from 'web-push';

if (!process.env.PUSH_CONFIG) { console.log('PUSH_CONFIG secret is not set; nothing sent.'); process.exit(0); }
const { publicKey, privateKey, subscription } = JSON.parse(process.env.PUSH_CONFIG);
const read = text => JSON.parse(text).items;
const now = read(readFileSync('exhibitions.json', 'utf8'));
const key = x => `${x.venue}|${x.url}`;

let fresh;
if (process.env.MANUAL === 'true') fresh = now.slice(0, 1);
else {
  let old;
  try { old = read(execFileSync('git', ['show', `${process.env.BEFORE}:exhibitions.json`], { encoding: 'utf8' })); }
  catch { console.log('No earlier version to compare with; nothing sent.'); process.exit(0); }
  const known = new Set(old.map(key));
  fresh = now.filter(x => !known.has(key(x)));
}
if (!fresh.length) { console.log('No new exhibitions.'); process.exit(0); }

const venues = Object.fromEntries(JSON.parse(readFileSync('sources.json', 'utf8')).venues.map(v => [v.id, v.name]));
const line = x => `${x.title} · ${x.artists} · ${venues[x.venue] || x.venue}`;
const title = fresh.length === 1 ? 'תערוכה חדשה' : `${fresh.length} תערוכות חדשות`;
const body = fresh.slice(0, 3).map(line).join('\n') + (fresh.length > 3 ? '\nועוד…' : '');

webpush.setVapidDetails('https://github.com', publicKey, privateKey);
await webpush.sendNotification(subscription, JSON.stringify({ title, body }));
console.log(`Sent notification for ${fresh.length} exhibition(s).`);
