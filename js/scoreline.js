// Scorelines as a box score prints them (the owner's ask, Dec. 2026): each
// match's sets from the winner's side, "6-4, 3-6, 7-6(5)" (a tiebreak's
// loser's points in brackets), and a match stopped unfinished from the side
// that was ahead.
//
// A game keeps them in `g.score`, one entry per court: `{ s: [[home, away],
// …], u }` (a set is [home games, away games] or, after a tiebreak, [home,
// away, loser's tiebreak points]; `u` a match stopped unfinished). Tennis's
// doubles point is `{ d: [three such entries] }`.

// One set from one side: "6-4" or "7-6(5)".
export const setText = (set, home) => {
  const [h, a, tb] = set;
  return `${home ? h : a}-${home ? a : h}${tb != null ? `(${tb})` : ''}`;
};
// Sets won by each side.
export function setsWon(sets) {
  let h = 0, a = 0;
  for (const [x, y] of sets) if (x !== y) x > y ? h++ : a++;
  return { h, a };
}
// Who is ahead in a match (sets, then games in the set being played): true
// for home, false for away, null when level.
export function leader(sets) {
  const w = setsWon(sets.slice(0, -1).concat(sets.length && isDone(sets[sets.length - 1]) ? [sets[sets.length - 1]] : []));
  if (w.h !== w.a) return w.h > w.a;
  const last = sets[sets.length - 1];
  if (!last || last[0] === last[1]) return null;
  return last[0] > last[1];
}
const isDone = ([h, a]) => Math.max(h, a) >= 6 && (Math.abs(h - a) >= 2 || Math.max(h, a) === 7);
// A court's line from the winner's side (or the leader's, unfinished):
// "6-4, 7-6(5)".
export function lineText(entry, homeWon) {
  if (!entry?.s?.length) return '';
  const side = homeWon ?? leader(entry.s) ?? true;
  return entry.s.map(x => setText(x, side)).join(', ');
}

// What the commissioner types for a court, from the winner's side (or the
// home side for a match stopped unfinished, marked "unf"): "6-4, 3-6, 7-6(5)".
// Returns { sets: [[w, l, tb?]…], u } or { error }.
export function parseLine(text) {
  let t = String(text || '').trim().toLowerCase();
  if (!t) return null;
  let u = false;
  if (/\b(unf|unfinished|dnf)\b\.?$/.test(t)) { u = true; t = t.replace(/\b(unf|unfinished|dnf)\b\.?$/, '').trim(); }
  const sets = [];
  for (const tok of t.split(/[,;\s]+/).filter(Boolean)) {
    const m = /^(\d{1,2})[-–](\d{1,2})(?:\((\d{1,2})\))?$/.exec(tok);
    if (!m) return { error: `"${tok}" isn't a set score (like 6-4 or 7-6(5)).` };
    sets.push(m[3] != null ? [+m[1], +m[2], +m[3]] : [+m[1], +m[2]]);
  }
  if (!sets.length) return null;
  return { sets, u };
}
// Parsed sets from one side (winner's, or home's) to [home, away] order.
export const toHomeAway = (sets, homeSide) => sets.map(([w, l, tb]) => (homeSide ? [w, l] : [l, w]).concat(tb != null ? [tb] : []));

// ---------- tennis ----------

// The scoreline boxes of a dual: the doubles point's three matches, then
// singles 1 to 6. `court` is the line-score column, `sub` the doubles match.
export const SLOTS = [
  ...[0, 1, 2].map(k => ({ key: `D${k + 1}`, name: `Doubles ${k + 1}`, court: 0, sub: k })),
  ...[1, 2, 3, 4, 5, 6].map(c => ({ key: `S${c}`, name: `Singles ${c}`, court: c })),
];
export const slotEntry = (score, sl) => (sl.sub != null ? score?.[0]?.d?.[sl.sub] : score?.[sl.court]) || null;
// Entries by slot back to a game's `score` (null when none was typed).
export function toScore(entries) {
  if (!entries.some(Boolean)) return null;
  const score = Array(7).fill(null);
  SLOTS.forEach((sl, i) => {
    if (sl.sub != null) { score[0] ||= { d: [null, null, null] }; score[0].d[sl.sub] = entries[i]; }
    else score[sl.court] = entries[i];
  });
  if (!score[0].d.some(Boolean)) score[0] = null;
  return score;
}
// A finished set: 6-0 to 6-4, 7-5 or 7-6 (a tiebreak's loser's points
// optional). An unfinished one: anything short of that.
const doneSet = ([h, a]) => { const w = Math.max(h, a), l = Math.min(h, a); return (w === 6 && l <= 4) || (w === 7 && (l === 5 || l === 6)); };
const partSet = ([h, a]) => h <= 6 && a <= 6 && !doneSet([h, a]);
// Check one box's sets ([home, away]): returns { winner: 'home'|'away'|null
// (unfinished) } or { error }.
export function checkEntry(sl, sets, u) {
  const single = sl.sub != null;
  for (const [i, x] of sets.entries()) {
    const last = i === sets.length - 1;
    if (x[2] != null && !(Math.max(x[0], x[1]) === 7 && Math.min(x[0], x[1]) === 6)) return { error: 'a tiebreak score in brackets goes only with 7-6' };
    if (!doneSet(x) && !(u && last && partSet(x))) return { error: `${x[1]}-${x[0]} isn't a finished set (6-4, 7-5 or 7-6)` };
  }
  const done = u ? sets.slice(0, -1).concat(doneSet(sets[sets.length - 1]) ? [sets[sets.length - 1]] : []) : sets;
  const w = setsWon(done), need = single ? 1 : 2;
  if (u) {
    if (w.h >= need || w.a >= need) return { error: 'that match was already won, so it isn\'t unfinished' };
    if (!single && sets.length > 3) return { error: 'a match is best of three sets' };
    return { winner: null };
  }
  if (single && sets.length !== 1) return { error: 'a doubles match is one set' };
  if (Math.max(w.h, w.a) !== need || (done.length > (single ? 1 : 3)) || (!single && Math.min(w.h, w.a) > 1) || (!single && w.h + w.a !== sets.length)) return { error: single ? 'a doubles match is one set' : 'a singles match is best of three sets' };
  return { winner: w.h > w.a ? 'home' : 'away' };
}
// Singles sets and games for a dual, from complete scorelines.
export function totalsFrom(entries) {
  const t = { homeH: 0, awayH: 0, homeE: 0, awayE: 0 };
  SLOTS.forEach((sl, i) => {
    const e = entries[i];
    if (!e || e.u) return;
    for (const [h, a] of e.s) { t.homeE += h; t.awayE += a; if (sl.sub == null) h > a ? t.homeH++ : t.awayH++; }
  });
  return t;
}
export const SETS_IN_LINE = false; // the line score holds 1 or 0 per court
