// College tennis dual match simulator (NCAA Division I format). A dual is
// worth seven points' play, first to four wins:
// - the doubles point: three doubles matches, one set each to 6 (a
//   tiebreak at 6-6); the team that wins two takes the point, and the third
//   is left unfinished once the point is decided;
// - six singles matches, best of three sets (a tiebreak at 6-6), one point
//   each. Once a team has four points the dual is over and the singles still
//   on court stop unfinished (they're left blank).
// Each player's strength comes from the team's ratings: SNG (singles, stored
// as `off`), DBL (doubles and the net game, `pit`) and DEP (depth: how far
// the lineup falls from No. 1 to No. 6, `def`).
//
// The result keeps the field names the rest of the app uses for every game:
// homeLine / awayLine are the courts in order, the doubles point first, then
// singles 1 to 6: 1 for the court's winner, 0 for its loser, null for a
// court stopped unfinished. R is team points, H is singles sets won and E is
// games won (singles and doubles), and `innings` is 7.
// A simulation is only a suggestion — the commissioner reviews and saves it.

import { rng as makeRng } from './util.js?v=20261220190240';

export const OVR_WEIGHTS = { off: 0.4, pit: 0.3, def: 0.3 };
const ovrExact = t => t.off * OVR_WEIGHTS.off + t.pit * OVR_WEIGHTS.pit + t.def * OVR_WEIGHTS.def;
export function ovr(t) { return Math.round(ovrExact(t)); }

export const COURTS = 7, SINGLES = 6, POINTS_TO_WIN = 4;
// The engine's set columns are courts here; SETS stays for code that reads it.
export const SETS = COURTS;
export const courtName = i => (i === 0 ? 'D' : `S${i}`);
const HOLD = 0.62;    // chance the server wins a point between equal players
const TALENT = 160;   // rating points per unit of log-odds on a point (lower = fewer upsets)

// A player's (or doubles team's) strength. Singles: SNG, minus a little more
// for each spot down the lineup the shallower the team (DEP). Doubles: DBL
// and SNG, the top team strongest.
function strength(t, court) {
  if (court === 0) return null;
  const drop = (court - 1) * (2.2 - (t.def - 60) / 40);
  return t.off - drop;
}
const dblStrength = (t, k) => t.pit * 0.7 + t.off * 0.3 - k * (1.8 - (t.def - 60) / 50);

// Chance the server wins a point.
function pointProb(server, recv, serverHome, vol) {
  const x = Math.log(HOLD / (1 - HOLD)) + (server - recv) / TALENT / vol + (serverHome ? 0.01 : 0);
  return 1 / (1 + Math.exp(-x));
}

// A game: true if the server holds.
function game(p, r) {
  let a = 0, b = 0;
  for (;;) {
    if (r() < p) a++; else b++;
    if (a >= 4 && a - b >= 2) return true;
    if (b >= 4 && b - a >= 2) return false;
    if (a + b > 40) return a > b; // never happens; a guard
  }
}
// A tiebreak to 7, won by two; `first` serves the first point, then two each.
// Returns the points { h, a }.
function tiebreak(pH, pA, first, r) {
  let h = 0, a = 0, k = 0;
  for (;;) {
    const srv = (Math.floor((k + 1) / 2) % 2 === 0) ? first : (first === 'home' ? 'away' : 'home');
    const win = srv === 'home' ? r() < pH : r() >= pA;
    win ? h++ : a++; k++;
    if ((h >= 7 || a >= 7) && Math.abs(h - a) >= 2) return { h, a };
    if (k > 60) return { h, a }; // never happens; a guard
  }
}
// A set to 6, a tiebreak at 6-6. pH: home's chance to win a point on its
// serve; pA: away's on its own. Returns { home, away } games, `seq` the games
// in order ('h' or 'a', for stopping a match part way) and, after a
// tiebreak, `tb` the loser's tiebreak points.
function set(pH, pA, first, r) {
  let h = 0, a = 0, srv = first;
  const seq = [];
  for (;;) {
    const hold = game(srv === 'home' ? pH : pA, r);
    if ((srv === 'home') === hold) { h++; seq.push('h'); } else { a++; seq.push('a'); }
    srv = srv === 'home' ? 'away' : 'home';
    if ((h >= 6 || a >= 6) && Math.abs(h - a) >= 2) return { home: h, away: a, seq };
    if (h === 6 && a === 6) {
      const t = tiebreak(pH, pA, srv, r);
      seq.push(t.h > t.a ? 'h' : 'a');
      return t.h > t.a ? { home: 7, away: 6, seq, tb: t.a } : { home: 6, away: 7, seq, tb: t.h };
    }
  }
}
// A court's sets as kept on the game: [home games, away games] or, after a
// tiebreak, [home, away, loser's tiebreak points].
const keep = s => (s.tb != null ? [s.home, s.away, s.tb] : [s.home, s.away]);
// The sets of a match stopped once `frac` of its games were played (the
// dual was decided): whole sets as they were, then the one in progress.
function cut(sets, frac) {
  const all = sets.flatMap(s => s.seq), n = Math.max(1, Math.min(all.length - 1, Math.floor(all.length * frac)));
  const out = [];
  let k = 0;
  for (const s of sets) {
    if (k + s.seq.length <= n) { out.push(keep(s)); k += s.seq.length; continue; }
    const part = s.seq.slice(0, n - k);
    // A set stopped at 6-6 is in its tiebreak: shown as 6-6.
    out.push([part.filter(x => x === 'h').length, part.filter(x => x === 'a').length]);
    break;
  }
  return out;
}

export function simulateGame(homeTeam, awayTeam, game_ = {}, { seed, volatility = 1 } = {}) {
  const r = makeRng(seed);
  const neutral = !!game_.neutral;
  const homeLine = Array(COURTS).fill(null), awayLine = Array(COURTS).fill(null);
  const games = { home: 0, away: 0 }, sets = { home: 0, away: 0 };
  const probs = (hs, as) => [pointProb(hs, as, !neutral, volatility), pointProb(as, hs, false, volatility)];
  // The scoreline of every court (`score`): the doubles point's three
  // matches (`d`), then each singles match's sets (`s`); `u` marks a match
  // stopped unfinished.
  const score = Array.from({ length: COURTS }, () => null);
  // The doubles point: three one-set matches; once a team has won two, the
  // third stops where it is.
  const dw = { home: 0, away: 0 }, dbl = [];
  for (const k of [0, 1, 2].sort(() => r() - 0.5)) {
    const form = () => (r() - 0.5) * 6;
    const [pH, pA] = probs(dblStrength(homeTeam, k) + form(), dblStrength(awayTeam, k) + form());
    const s = set(pH, pA, r() < 0.5 ? 'home' : 'away', r);
    if (dw.home === 2 || dw.away === 2) { dbl[k] = { s: cut([s], 0.45 + r() * 0.5), u: true }; continue; }
    games.home += s.home; games.away += s.away;
    dw[s.home > s.away ? 'home' : 'away']++;
    dbl[k] = { s: [keep(s)] };
  }
  score[0] = { d: dbl };
  const pts = { home: 0, away: 0 };
  const dWin = dw.home === 2 ? 'home' : 'away';
  homeLine[0] = dWin === 'home' ? 1 : 0; awayLine[0] = dWin === 'away' ? 1 : 0;
  pts[dWin]++;
  // Singles: all six play; they finish in a random order and the dual ends
  // at four points, the rest stopped where they were.
  const results = [];
  for (let c = 1; c <= SINGLES; c++) {
    const form = () => (r() - 0.5) * 8;
    const [pH, pA] = probs(strength(homeTeam, c) + form(), strength(awayTeam, c) + form());
    const w = { home: 0, away: 0 }, g = { home: 0, away: 0 }, list = [];
    let first = r() < 0.5 ? 'home' : 'away';
    while (w.home < 2 && w.away < 2) {
      const s = set(pH, pA, first, r);
      list.push(s);
      g.home += s.home; g.away += s.away;
      w[s.home > s.away ? 'home' : 'away']++;
      first = first === 'home' ? 'away' : 'home';
    }
    results.push({ c, w, g, list, at: r() * (w.home + w.away === 3 ? 1.6 : 1) }); // three-setters finish later
  }
  results.sort((a, b) => a.at - b.at);
  let clinchAt = null;
  for (const x of results) {
    if (pts.home >= POINTS_TO_WIN || pts.away >= POINTS_TO_WIN) { // clinched: the rest stop
      score[x.c] = { s: cut(x.list, Math.min(0.97, clinchAt / x.at)), u: true };
      continue;
    }
    const win = x.w.home > x.w.away ? 'home' : 'away';
    homeLine[x.c] = win === 'home' ? 1 : 0; awayLine[x.c] = win === 'away' ? 1 : 0;
    pts[win]++;
    games.home += x.g.home; games.away += x.g.away;
    sets.home += x.w.home; sets.away += x.w.away;
    score[x.c] = { s: x.list.map(keep) };
    if (pts.home >= POINTS_TO_WIN || pts.away >= POINTS_TO_WIN) clinchAt = x.at;
  }
  return {
    homeLine, awayLine,
    home: { R: pts.home, H: sets.home, E: games.home },
    away: { R: pts.away, H: sets.away, E: games.away },
    innings: COURTS, runRule: false, score,
  };
}

// Sets and games for a score entered by hand, from the courts won: a singles
// win is about two sets and 12 games, a loss about half a set and 7 games;
// the doubles point about 9 games for the team that won it, 6 for the other.
export function estimateHitsErrors(homeTeam, awayTeam, game_, homeLine, awayLine, { seed } = {}) {
  const r = makeRng(seed ?? 1);
  const one = (mine, theirs) => {
    let H = 0, E = 0;
    for (let i = 1; i < COURTS; i++) {
      if (mine[i] == null || mine[i] === '' || theirs[i] == null || theirs[i] === '') continue;
      if (Number(mine[i]) > Number(theirs[i])) { H += 2; E += 12 + Math.round(r() * 2); } else { H += r() < 0.35 ? 1 : 0; E += 6 + Math.round(r() * 3); }
    }
    E += Number(mine[0]) > Number(theirs[0]) ? 9 + Math.round(r() * 3) : 6 + Math.round(r() * 3);
    return { H, E };
  };
  return { home: one(homeLine, awayLine), away: one(awayLine, homeLine) };
}

// Home team's chance to win the dual: a logistic fit to simulated duals (see
// tests).
export const WP_SLOPE = 0.15, WP_HOME = 0.05;
export function winProbability(homeTeam, awayTeam, game_ = {}, { volatility = 1 } = {}) {
  const d = ovrExact(homeTeam) - ovrExact(awayTeam);
  const x = (WP_SLOPE * d) / volatility + (game_.neutral ? 0 : WP_HOME);
  return 1 / (1 + Math.exp(-x));
}

// Slower check of the formula above by simulating the matchup.
export function simulatedWinRate(homeTeam, awayTeam, game = {}, opts = {}, n = 2000) {
  let wins = 0;
  for (let i = 0; i < n; i++) { const res = simulateGame(homeTeam, awayTeam, game, { ...opts, seed: i * 7919 + 1 }); if (res.home.R > res.away.R) wins++; }
  return wins / n;
}
