// Live weather from the phone's own location (free Open-Meteo, no key). The app asks the phone once for permission,
// keeps only rounded coordinates, and silently falls back to Dhaka / the last reading when offline or denied.
import { settings, saveSettings } from './store.js';
const KEY = 'sti_wx', DHAKA = { lat: 23.81, lon: 90.41 };
let cur = null, locBusy = false;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
export const geo = () => { try { return settings()?.geo || DHAKA; } catch { return DHAKA; } };
function kindOf(w) {
  const c = w.code, t = w.temp;
  if (c >= 95) return 'storm';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
  if (c === 45 || c === 48) return 'fog';
  if (t <= 14) return 'cold';
  if (t >= 35 || (t >= 33 && c <= 1)) return 'hot';
  if (w.wind >= 30) return 'wind';
  if (c === 3 || c === 2) return 'cloud';
  return 'clear';
}
const LOOK = {
  storm: ['⛈️', 'ঝড়-বৃষ্টি', 'Thunderstorm'], rain: ['🌧️', 'বৃষ্টি', 'Rain'], snow: ['❄️', 'তুষার', 'Snow'], fog: ['🌫️', 'কুয়াশা', 'Fog'],
  cold: ['🥶', 'ঠান্ডা', 'Cold'], hot: ['🥵', 'গরম', 'Hot'], wind: ['💨', 'বাতাস', 'Windy'], cloud: ['☁️', 'মেঘলা', 'Cloudy'],
  clearD: ['☀️', 'রোদ', 'Sunny'], clearN: ['🌙', 'পরিষ্কার রাত', 'Clear night'],
};
/** {kind, emoji, bn, en, temp, day} or null (no reading, or older than 6 hours) */
export function weather() {
  const w = cur || (cur = read());
  if (!w || Date.now() - w.t > 6 * 36e5) return null;
  const kind = kindOf(w), k = kind === 'clear' ? (w.day ? 'clearD' : 'clearN') : kind, [emoji, bn, en] = LOOK[k];
  const em = w.day || ['clearN'].includes(k) === false ? emoji : (kind === 'cloud' ? '☁️' : emoji);
  return { kind, emoji: em, bn, en, temp: Math.round(w.temp), day: w.day, hum: w.hum, wind: Math.round(w.wind || 0), feel: w.feel == null ? null : Math.round(w.feel) };
}
/** ask the phone for its place (once per 6 h at most); rounded to ~1 km, never sent anywhere but the weather request */
function locate() {
  return new Promise(res => {
    if (!navigator.geolocation) return res(false);
    const last = settings()?.geoAt || 0; if (Date.now() - last < 36e5 && settings()?.geo) return res(true);
    if (locBusy) return res(false); locBusy = true;
    navigator.geolocation.getCurrentPosition(p => { locBusy = false; saveSettings({ geo: { lat: Math.round(p.coords.latitude * 1000) / 1000, lon: Math.round(p.coords.longitude * 1000) / 1000 }, geoAt: Date.now() }); res(true); }, () => { locBusy = false; saveSettings({ geoAt: Date.now() }); res(false); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 6e5 });
  });
}
export async function refreshWeather(force = false) {
  if (!navigator.onLine) return;
  const w = cur || (cur = read());
  if (!force && w && Date.now() - w.t < 30 * 6e4) return;
  try { await locate(); } catch { /* keep default */ }
  const g = geo();
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&current=temperature_2m,weather_code,is_day,wind_speed_10m,relative_humidity_2m,apparent_temperature&timezone=auto`, { signal: ctl.signal });
    clearTimeout(tm); if (!r.ok) return;
    const j = (await r.json()).current; if (!j) return;
    cur = { t: Date.now(), code: j.weather_code, temp: j.temperature_2m, day: !!j.is_day, wind: j.wind_speed_10m || 0, hum: j.relative_humidity_2m, feel: j.apparent_temperature };
    try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event('stiwx'));
  } catch { /* offline or blocked — last reading stays */ }
}

/** district + country of the phone's rounded position (free OpenStreetMap lookup, cached per ~1 km cell) */
export async function placeName(bn = true) {
  const g = geo(), k = 'sti_pl_' + g.lat + '_' + g.lon + (bn ? 'b' : 'e');
  try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c) return c; } catch { /* ignore */ }
  if (!navigator.onLine) return null;
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=${bn ? 'bn' : 'en'}&lat=${g.lat}&lon=${g.lon}`, { signal: ctl.signal }); clearTimeout(tm);
    if (!r.ok) return null; const a = (await r.json()).address || {};
    const area = a.suburb || a.neighbourhood || a.village || a.town || a.city_district || '', dist = a.state_district || a.county || a.city || a.state || '', o = { district: [area, dist].filter((v, i, r) => v && r.indexOf(v) === i).join(', '), country: a.country || '' };
    try { localStorage.setItem(k, JSON.stringify(o)); } catch { /* ignore */ } return o;
  } catch { return null; }
}
/** Hijri (Umm al-Qura) date; Bangladesh sights the moon locally, so it can differ by a day */
export function hijri(d = new Date(), bn = true) {
  try { return new Intl.DateTimeFormat(bn ? 'bn-BD-u-ca-islamic-umalqura' : 'en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d); } catch { return ''; }
}

/** Bangla season by the Bangladesh-calendar month (Boishakh starts 14 April) */
export function season(d = new Date()) {
  const k = (d.getMonth() + 1) * 100 + d.getDate();
  const S = k >= 1216 || k < 213 ? ['শীত', 'Winter', '❄️'] : k < 414 ? ['বসন্ত', 'Spring', '🌸'] : k < 615 ? ['গ্রীষ্ম', 'Summer', '☀️'] : k < 816 ? ['বর্ষা', 'Monsoon', '🌧️'] : k < 1016 ? ['শরৎ', 'Autumn', '🌾'] : ['হেমন্ত', 'Late autumn', '🍂'];
  return S;
}
