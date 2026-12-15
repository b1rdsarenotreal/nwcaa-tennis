// The commissioner's founding list from NWCAA Dynasty (its Membership page).
//
// The hub keeps the founding schools in js/directory.js (copied into
// data.js here) and the commissioner's changes in this browser: IndexedDB
// `nwcaa-realignment`, store 'kv', key 'directory' ({ schools: name -> {
// abbr, mascot, city, color, altColor, logo, conference, sports: [sport
// ids] }, conferences, base }), only the schools and conferences changed or
// added there. A new dynasty starts from data.js with those changes on top,
// and a dynasty whose first season hasn't started picks up later changes
// (league.alignment, `foundingStamp`). Read once when the app loads; the
// database is never created here.

export const SPORT_ID = 'tennis';
const DB = 'nwcaa-realignment';
let dir = { schools: {}, conferences: {} };

function readDb() {
  return new Promise(resolve => {
    if (!globalThis.indexedDB) return resolve(null);
    let req, created = false;
    try { req = indexedDB.open(DB); } catch { return resolve(null); }
    req.onupgradeneeded = () => { created = true; req.transaction.abort(); };
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      const db = req.result;
      if (created) { db.close(); return resolve(null); }
      try {
        const g = db.transaction('kv').objectStore('kv').get('directory');
        g.onsuccess = () => { db.close(); resolve(g.result || null); };
        g.onerror = () => { db.close(); resolve(null); };
      } catch { db.close(); resolve(null); }
    };
  });
}

export async function loadFounding() {
  const d = await readDb().catch(() => null);
  setFounding(d);
}
// Also used by the tests.
export function setFounding(d) {
  dir = { schools: { ...(d?.schools || {}) }, conferences: { ...(d?.conferences || {}) } };
}
export const foundingChanges = () => dir;

// Plays this sport here: in a conference and sponsoring it.
export const playsHere = x => !!(x && x.conference && (!Array.isArray(x.sports) || x.sports.includes(SPORT_ID)));

// A short fingerprint of the changes that matter to this sport, so an
// unstarted dynasty knows when the founding list changed ('' for none).
export function foundingStamp() {
  const parts = Object.keys(dir.schools).sort().map(s => {
    const x = dir.schools[s];
    return playsHere(x) ? `${s}>${x.conference}|${x.abbr || ''}|${x.color || ''}|${x.altColor || ''}|${x.mascot || ''}|${x.city || ''}|${x.logo || ''}` : `${s}>-`;
  });
  for (const c of Object.keys(dir.conferences).sort()) { const x = dir.conferences[c]; parts.push(`#${c}|${x.abbr || ''}|${x.color || ''}|${x.logo || ''}`); }
  if (!parts.length) return '';
  let h = 2166136261;
  for (const ch of parts.join('\n')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(36);
}
