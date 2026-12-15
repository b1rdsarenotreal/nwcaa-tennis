// Logic tests: run with `node tests/logic.test.mjs`
import assert from 'node:assert/strict';
import { ALIGNMENT, alignmentId, newLeague, currentSeason, simGames, startNextSeason, beginOffseason, draftWarnings, applyResult, estimateHE, migrateLeague, addConference, rebuildSchedule, weekName } from '../js/league.js';
import { simulateGame, winProbability, simulatedWinRate, ovr } from '../js/sim.js';
import { DAY_ORDER, generateSchedule, confRounds, confSeriesCounts, eventSizes, confTarget, DEFAULT_REG_WEEKS } from '../js/schedule.js';
import { records, rpi, confStandings, isFinal, winnerOf, INDEPENDENT } from '../js/standings.js';
import { regionalSeed, gameVenue, postseasonFinish, postseasonDetail, mcwsPlaces, wsTeams, ncaaProblems, fieldSize, DEFAULT_NCAA, confirmField, setConfHost } from '../js/postseason.js';
import { recordBook } from '../js/records.js';
import { readAauLogos, applyAauLogos } from '../js/logo-import.js';
import { seedTeams, splitOvr, COACHES, CONFERENCES, NEW_SCHOOL_RATING, setFounding, conferencesFor } from '../js/data.js';
import { existsSync } from 'node:fs';
import { rng } from '../js/util.js';

const t0 = Date.now();
let n = 0;
const check = (name, fn) => { fn(); n++; };

check('the NWCAA\'s 75 tennis programs in the founding conferences', () => {
  const T = seedTeams(), confs = conferencesFor();
  assert.equal(Object.keys(T).length, 75);
  const sizes = {};
  for (const t of Object.values(T)) sizes[t.conference] = (sizes[t.conference] || 0) + 1;
  assert.deepEqual(sizes, {'Pac-10': 9, 'Big 12': 8, 'SEC': 9, 'Big Ten': 8, 'ACC': 8, 'Big East': 7, 'WAC': 10, 'Northeast Conference': 7, 'Conference-USA': 9});
  assert.ok(Object.values(T).every(t => confs[t.conference]), 'every team is in a starting conference');
  assert.ok(Object.values(T).every(t => t.city && t.color && t.mascot), 'cities, colors, mascots');
  for (const t of Object.values(T)) assert.ok(Math.abs(ovr(t) - (t.off * 0.4 + t.pit * 0.3 + t.def * 0.3)) < 1);
  const coaches = Object.values(T).map(t => t.coach).filter(Boolean);
  assert.equal(new Set(coaches).size, coaches.length, 'every coach is a different person');
  for (const c of Object.keys(CONFERENCES)) if (CONFERENCES[c].logo) assert.ok((/^https:\/\//.test(CONFERENCES[c].logo) || existsSync(new URL(`../${CONFERENCES[c].logo}`, import.meta.url))), `${c} logo`);
  const L = newLeague();
  assert.equal(L.sport, 'tennis', 'NWCAA Dynasty finds the save by its sport');
  assert.equal(L.name, 'NWCAA Tennis');
});

check('the commissioner\'s founding-list changes from NWCAA Dynasty', () => {
  const before = newLeague(), sb = currentSeason(before);
  const gone = Object.keys(sb.teams)[0], moved = Object.keys(sb.teams)[1], other = Object.values(sb.teams).find(t => t.conference !== sb.teams[moved].conference).conference;
  setFounding({ schools: {
    [gone]: { conference: null, sports: ['tennis'] },
    'Nova Southeastern': { abbr: 'NSU', mascot: 'Sharks', color: '#003893', altColor: '#ffffff', city: 'Fort Lauderdale, Fla.', conference: 'Sun Coast', sports: ['tennis'] },
    [moved]: { conference: other, sports: ['tennis'] },
  }, conferences: { 'Sun Coast': { abbr: 'SUN', color: '#ff8800' } } });
  try {
    const t = seedTeams();
    assert.ok(!t[gone], 'out: no conference');
    assert.equal(t['Nova Southeastern'].conference, 'Sun Coast');
    assert.equal(t['Nova Southeastern'].off, NEW_SCHOOL_RATING);
    assert.equal(t[moved].conference, other);
    assert.notEqual(alignmentId(), ALIGNMENT);
    const L = newLeague(), s = currentSeason(L);
    assert.ok(L.conferences['Sun Coast'] && s.teams['Nova Southeastern'] && !s.teams[gone]);
    migrateLeague(before);
    assert.equal(before.alignment, alignmentId());
    assert.ok(sb.teams['Nova Southeastern'] && !sb.teams[gone] && sb.teams[moved].conference === other);
    assert.ok(!sb.games.some(g => g.home === gone || g.away === gone));
  } finally { setFounding(null); }
});
check('the commissioner\'s founding-list changes from NWCAA Dynasty', () => {
  const before = newLeague(), sb = currentSeason(before);
  const gone = Object.keys(sb.teams)[0], moved = Object.keys(sb.teams)[1], other = Object.values(sb.teams).find(t => t.conference !== sb.teams[moved].conference).conference;
  setFounding({ schools: {
    [gone]: { conference: null, sports: ['tennis'] },
    'Nova Southeastern': { abbr: 'NSU', mascot: 'Sharks', color: '#003893', altColor: '#ffffff', city: 'Fort Lauderdale, Fla.', conference: 'Sun Coast', sports: ['tennis'] },
    [moved]: { conference: other, sports: ['tennis'] },
  }, conferences: { 'Sun Coast': { abbr: 'SUN', color: '#ff8800' } } });
  try {
    const t = seedTeams();
    assert.ok(!t[gone], 'out: no conference');
    assert.equal(t['Nova Southeastern'].conference, 'Sun Coast');
    assert.equal(t['Nova Southeastern'].off, NEW_SCHOOL_RATING);
    assert.equal(t[moved].conference, other);
    assert.notEqual(alignmentId(), ALIGNMENT);
    const L = newLeague(), s = currentSeason(L);
    assert.ok(L.conferences['Sun Coast'] && s.teams['Nova Southeastern'] && !s.teams[gone]);
    migrateLeague(before);
    assert.equal(before.alignment, alignmentId());
    assert.ok(sb.teams['Nova Southeastern'] && !sb.teams[gone] && sb.teams[moved].conference === other);
    assert.ok(!sb.games.some(g => g.home === gone || g.away === gone));
  } finally { setFounding(null); }
});
check('an unstarted saved dynasty picks up the founding list', () => {
  const L = newLeague(), s0 = currentSeason(L);
  // An older save: an old conference, a missing team.
  delete L.alignment;
  L.conferences.Old = { abbr: 'OLD', color: '#1F4A8C' };
  s0.teams.Texas.conference = 'Old';
  delete s0.teams.Stanford;
  migrateLeague(L);
  assert.equal(L.alignment, ALIGNMENT);
  assert.equal(s0.teams.Texas.conference, 'Big 12');
  assert.equal(s0.teams.Stanford?.conference, 'Pac-10');
  assert.ok(!L.conferences.Old && L.conferences.WAC.logo);
  // Not once matches are played.
  const L2 = newLeague(); delete L2.alignment; const s2 = currentSeason(L2);
  simGames(s2, g => g.week === 1, { max: 1 });
  s2.teams.Texas.conference = 'Big Ten'; migrateLeague(L2);
  assert.equal(s2.teams.Texas.conference, 'Big Ten');
});

check('the commissioner\'s founding-list changes from NWCAA Dynasty', () => {
  const before = newLeague(), sb = currentSeason(before);
  setFounding({ schools: {
    Rice: { conference: null, sports: ['tennis'] },
    Wagner: { conference: 'Northeast Conference', sports: ['w-soccer'] },
    'Nova Southeastern': { abbr: 'NSU', mascot: 'Sharks', color: '#003893', altColor: '#ffffff', city: 'Fort Lauderdale, Fla.', conference: 'Sun Coast', sports: ['tennis', 'tennis'] },
    Texas: { conference: 'SEC', abbr: 'TEX', mascot: 'Longhorns', color: '#BF5700', altColor: '#FFFFFF', sports: ['tennis'] },
  }, conferences: { 'Sun Coast': { abbr: 'SUN', color: '#ff8800' } } });
  try {
    const t = seedTeams();
    assert.ok(!t.Rice && !t.Wagner, 'out: no conference, or not this sport');
    assert.equal(t['Nova Southeastern'].conference, 'Sun Coast');
    assert.equal(t['Nova Southeastern'].off, NEW_SCHOOL_RATING);
    assert.equal(t.Texas.conference, 'SEC');
    assert.notEqual(alignmentId(), ALIGNMENT);
    const L = newLeague(), s = currentSeason(L);
    assert.ok(L.conferences['Sun Coast'] && s.teams['Nova Southeastern'] && !s.teams.Rice);
    assert.ok(s.games.some(g => g.home === 'Nova Southeastern' || g.away === 'Nova Southeastern'));
    // A league made before the change picks it up while unstarted.
    migrateLeague(before);
    assert.equal(before.alignment, alignmentId());
    assert.ok(sb.teams['Nova Southeastern'] && !sb.teams.Rice && sb.teams.Texas.conference === 'SEC');
    assert.ok(!sb.games.some(g => g.home === 'Rice' || g.away === 'Rice'));
  } finally { setFounding(null); }
});

check('nobody leaves an invitational mid-weekend to play elsewhere', () => {
  const O = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  for (const side of ['women', 'men']) for (let y = 0; y < 12; y++) {
    const s = currentSeason(newLeague({ side }));
    const games = generateSchedule(s, 500 + y), by = {};
    for (const g of games) for (const t of [g.home, g.away]) (by[`${t}|${g.week}`] ||= []).push(g);
    for (const [k, list] of Object.entries(by)) {
      const ev = list.filter(g => g.tourney);
      if (!ev.length) continue;
      const lo = Math.min(...ev.map(g => O[g.day])), hi = Math.max(...ev.map(g => O[g.day]));
      for (const g of list) assert.ok(g.tourney || !(O[g.day] > lo && O[g.day] < hi), `${side} ${k}: ${g.away} at ${g.home} on ${g.day} in the middle of ${ev[0].label}`);
    }
  }
});

check('logos from an AAU Dynasty backup', () => {
  const L = newLeague(), s0 = currentSeason(L);
  // An older save keeps a logo the commissioner set (none of the beach
  // schools had an AAU Dynasty logo, so none are filled in).
  delete L.logoSet; s0.teams.Hawaii.logoOverride = 'https://example.com/mine.png';
  migrateLeague(L);
  assert.equal(s0.teams.Hawaii.logoOverride, 'https://example.com/mine.png');
  // An AAU Dynasty backup: its school and conference logos win.
  const backup = { schools: [{ id: 'tex', name: 'University of Texas at Austin', short: 'Texas', logo: 'data:image/png;base64,AAAA' }, { id: 'x', name: 'Nowhere U', short: 'Nowhere', logo: 'https://e.com/n.png' }, { id: 'yale', short: 'Yale' }],
    conferences: { c1: { name: 'Big East', logo: 'https://e.com/be.png' } } };
  const found = readAauLogos(backup);
  assert.deepEqual(Object.keys(found.schools).sort(), ['Nowhere', 'Nowhere U', 'Texas', 'University of Texas at Austin']);
  const got = applyAauLogos(L, found);
  assert.deepEqual(got, { teams: ['Texas'], conferences: ['Big East'] });
  assert.equal(s0.teams.Texas.logoOverride, 'data:image/png;base64,AAAA');
  assert.equal(L.conferences['Big East'].logo, 'https://e.com/be.png');
  assert.throws(() => readAauLogos({ seasons: {} }));
});

check('duals: the doubles point and six singles, first to four, the rest stopped', () => {
  const r = rng(3);
  for (let i = 0; i < 2000; i++) {
    const h = { off: 50 + r() * 45, pit: 50 + r() * 45, def: 50 + r() * 45 }, a = { off: 50 + r() * 45, pit: 50 + r() * 45, def: 50 + r() * 45 };
    const g = simulateGame(h, a, {}, { seed: i });
    assert.equal(g.homeLine.length, 7);
    assert.ok(g.homeLine[0] + g.awayLine[0] === 1, 'the doubles point is always decided');
    assert.equal(Math.max(g.home.R, g.away.R), 4, 'the winner has four points');
    let hw = 0, aw = 0;
    g.homeLine.forEach((x, k) => {
      const y = g.awayLine[k];
      if (x == null) { assert.equal(y, null, 'a stopped court is blank for both'); return; }
      assert.equal(x + y, 1); x ? hw++ : aw++;
    });
    assert.equal(hw, g.home.R); assert.equal(aw, g.away.R);
    assert.ok(g.home.E > 0 && g.away.E > 0, 'games');
  }
});

check('win chances match the simulator', () => {
  for (const gap of [0, 10, 20]) {
    const H = { off: 70 + gap / 2, pit: 70 + gap / 2, def: 70 + gap / 2 }, A = { off: 70 - gap / 2, pit: 70 - gap / 2, def: 70 - gap / 2 };
    const sim = simulatedWinRate(H, A, { neutral: true }, {}, 1500), est = winProbability(H, A, { neutral: true });
    assert.ok(Math.abs(sim - est) < 0.05, `gap ${gap}: sim ${sim} vs formula ${est}`);
  }
  assert.ok(winProbability({ off: 70, pit: 70, def: 70 }, { off: 70, pit: 70, def: 70 }, {}) > 0.5, 'home court helps');
});

check('hand-entered scores get sets and games', () => {
  const L = newLeague(), s = currentSeason(L);
  const g = s.games[0];
  const e = estimateHE(s, g, [1, 1, 0, 1, null, 1, null], [0, 0, 1, 0, null, 0, null]);
  assert.ok(e.home.H >= 6 && e.home.E > e.away.E);
});

const league = newLeague();
const s = currentSeason(league);
const reg = s.games.filter(g => g.type === 'regular');

check('schedule: non-conference duals, then conference play two a week', () => {
  assert.ok(reg.every(g => g.week >= 1 && g.week <= s.regWeeks));
  // Conference rivals only meet in conference play.
  assert.ok(reg.every(g => g.confGame || s.teams[g.home].conference !== s.teams[g.away].conference || s.teams[g.home].conference === INDEPENDENT));
  // No doubleheaders: nobody plays twice on one day.
  const day = new Set();
  for (const g of reg) for (const t of [g.home, g.away]) { const k = `${t}|${g.week}|${g.day}`; assert.ok(!day.has(k), `two duals: ${k}`); day.add(k); }
  // Every member of a conference plays the same number of conference duals:
  // everyone home and away.
  const conf = {};
  for (const g of reg.filter(g => g.confGame)) for (const t of [g.home, g.away]) conf[t] = (conf[t] || 0) + 1;
  for (const c of Object.keys(league.conferences).filter(c => c !== INDEPENDENT)) {
    const counts = Object.values(s.teams).filter(t => t.conference === c).map(t => conf[t.school] || 0);
    if (counts.length) assert.equal(new Set(counts).size, 1, `${c}: ${counts}`);
  }
  assert.equal(conf.USC, 16); // 9-team Pac-10: everyone twice
  assert.equal(conf.Hawaii, 18); // 10-team WAC: 18
  assert.equal(conf.UConn, 12); // 7-team Big East
  const tot = {};
  for (const g of reg) for (const t of [g.home, g.away]) tot[t] = (tot[t] || 0) + 1;
  const v = Object.values(tot);
  console.log(`  ${Math.min(...v)}–${Math.max(...v)} duals per team`);
  assert.ok(Math.max(...v) <= 30 && Math.min(...v) >= 12, `${Math.min(...v)}–${Math.max(...v)}`);
});

check('conference round robins are fair at every size', () => {
  for (let k = 2; k <= 20; k++) {
    const names = Array.from({ length: k }, (_, i) => `t${i}`);
    const rounds = confRounds(names, 22, rng(k));
    const c = Object.values(confSeriesCounts(rounds, names));
    assert.equal(new Set(c).size, 1, `${k} teams`);
    assert.equal(c[0], Math.min(2 * (k - 1), 18), `${k} teams: everyone twice or 18`);
    assert.ok(rounds.length <= 22);
    // Half at home; a pair that meets twice has one home each.
    const home = {}, pair = {};
    for (const p of rounds) for (const [h, a] of p) if (h && a) { home[h] = (home[h] || 0) + 1; (pair[[h, a].sort().join()] ||= []).push(h); }
    for (const t of names) assert.equal(home[t] || 0, c[0] / 2, `${k} teams: ${t} hosts half`);
    for (const hs of Object.values(pair)) { assert.ok(hs.length <= 2); if (hs.length === 2) assert.notEqual(hs[0], hs[1]); }
    // Nobody meets a team a second time before meeting everyone once.
    if (c[0] >= k - 1) for (const t of names) assert.equal(Object.keys(pair).filter(p => p.split(',').includes(t)).length, k - 1);
  }
  assert.deepEqual(eventSizes(57, 17).reduce((a, b) => a + b), 57);
});

check('a game is at the home team\'s arena; week names', () => {
  const g = reg.find(x => !x.neutral);
  assert.equal(gameVenue(s, g).stadium, s.teams[g.home].stadium);
  assert.equal(weekName(1, s), 'Week 1');
});

check('national tournament format: eight regionals of four, then eight at the finals site', () => {
  assert.deepEqual(s.settings.ncaa, { regionals: 8, perRegional: 4, wsSize: 8 });
  assert.equal(fieldSize(s.settings.ncaa), 32);
  assert.deepEqual(ncaaProblems(s.settings.ncaa, 75), []);
  assert.equal(s.settings.mcwsVenue, 'Taube Family Tennis Stadium');
});

simGames(s, g => g.type === 'regular');
check('regular season results', () => {
  assert.ok(reg.every(isFinal));
  const recs = records(s), r = rpi(s);
  assert.ok(Object.values(recs).every(x => x.w + x.l >= 12));
  assert.ok(Object.values(r).every(x => x.rpi > 0 && x.rpi < 1));
  assert.equal(confStandings(s, 'Pac-10').length, 9);
  assert.ok(Object.keys(s.polls).length >= 8, 'weekly polls');
});

simGames(s, undefined, { autoLock: true });
check('postseason: 32 teams, regionals on campus, then the finals site', () => {
  const p = s.post;
  assert.equal(s.phase, 'complete');
  assert.equal(p.field.length, 32);
  assert.equal(p.regionals.length, 8);
  for (const ev of p.regionals) { assert.equal(ev.seeds.length, 4); assert.ok(ev.champion); }
  const fin = s.games.filter(g => g.type === 'mcws');
  assert.equal(fin.length, 7, 'quarterfinals, semifinals, final');
  assert.ok(fin.every(g => isFinal(g) && g.neutral));
  assert.ok(p.champion && p.runnerUp && p.champion !== p.runnerUp);
  assert.equal(postseasonFinish(s, p.champion), 'National champion');
  assert.ok(s.polls.final, 'final poll');
});

check('record book', () => {
  const B = recordBook(league);
  assert.ok(B.games.length > 150 && B.games.every(g => g.homeLine.length === 7));
  assert.ok(B.programs.some(x => x.titles === 1));
});

check('offseason and the next season', () => {
  beginOffseason(league);
  assert.ok(Array.isArray(draftWarnings(league)));
  addConference(league, 'Pacific Coast', { abbr: 'PAC', color: '#123456' });
  for (const t of ['UCLA', 'USC', 'Stanford', 'California', 'Hawaii', 'Pepperdine']) league.draft.teams[t].conference = 'Pacific Coast';
  const s2 = startNextSeason(league);
  assert.equal(s2.year, 2031);
  const conf = s2.games.filter(g => g.confGame && s2.teams[g.home].conference === 'Pacific Coast');
  assert.ok(conf.length > 0);
  const c = {};
  for (const g of conf) for (const t of [g.home, g.away]) c[t] = (c[t] || 0) + 1;
  assert.equal(new Set(Object.values(c)).size, 1, 'the new conference plays a fair schedule');
  rebuildSchedule(s2, s);
  assert.ok(s2.games.some(g => g.type === 'regular'));
});

check('a saved league loads again', () => {
  const copy = JSON.parse(JSON.stringify(league));
  migrateLeague(copy);
  assert.equal(copy.currentYear, 2031);
});

console.log(`${n} checks ok in ${Date.now() - t0} ms`);

// ---- Regionals keep conference rivals apart in the first round ----
{
  const P = await import('../js/postseason.js');
  const lg = newLeague({ side: 'women' }), s = currentSeason(lg);
  simGames(s, g => g.type === 'regular' || g.type === 'conf', { max: 15000 });
  if (!s.post?.field) P.proposeField(s);
  const cfg = P.ncaaConfig(s);
  if (cfg.regionals) {
    const field = [...s.post.field].sort((a, b) => a.seed - b.seed);
    const plain = P.pods(field, cfg.regionals), fixed = P.pods(field, cfg.regionals, s);
    assert.ok(P.confClashes(fixed, s).length <= P.confClashes(plain, s).length, 'never more first-round rivals than the plain serpentine');
    assert.deepEqual(fixed.map(t => t[0]), plain.map(t => t[0]), 'the top line stays put');
    assert.deepEqual(fixed.flat().sort(), plain.flat().sort(), 'same teams');
    P.lockField(s);
    assert.deepEqual(s.post.regionals.map(ev => ev.seeds), fixed, 'the announced regionals match the preview');
  }
  console.log('conference matchups ok');
}

// A realignment from NWCAA Dynasty's Realignment page: moves, a school that
// plays this sport joining, a new conference with its logo; applied once.
{
  const store = {};
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: k => delete store[k] };
  const R = await import('../js/realign.js');
  const { NWCAA_SCHOOLS: SCH, NWCAA_PROGRAMS: PROG } = await import('../js/nwcaa-schools.js');
  const LG = await import('../js/league.js');
  const assert2 = (await import('node:assert/strict')).default;
  const d = LG.newLeague({ side: 'women' });
  d.draft = { year: d.currentYear + 1, teams: structuredClone(d.seasons[d.currentYear].teams), removed: {}, moves: [] };
  const T = d.draft.teams, names = Object.keys(T);
  // Every founding school with volleyball is in; a school new to the NWCAA
  // with volleyball (from the plan's info) joins.
  const mover = names[0], joiner = 'Nova Southeastern';
  assert2.ok(Object.keys(PROG.women).every(x => T[x] && SCH[x]));
  const schools = Object.fromEntries(names.map(n => [n, T[n].conference]));
  schools[mover] = 'Greater South Conference';
  if (joiner) schools[joiner] = 'Greater South Conference';
  store['nwcaa-realignment'] = JSON.stringify({ id: 't1', saved: new Date().toISOString(), schools, conferences: { 'Greater South Conference': { abbr: 'GSC', color: '#14284B', logo: 'img/conf/gsc.svg' } }, joins: [joiner], left: [], info: { [joiner]: { abbr: 'NSU', mascot: 'Sharks', color: '#003893', altColor: '#ffffff', city: 'Fort Lauderdale, Fla.', sports: ['tennis'] } } });
  const r = R.realignmentFor(d);
  assert2.equal(r.moves.length, 1); assert2.deepEqual(r.newConfs, ['Greater South Conference']);
  R.applyRealignment(d, r, new Set([mover, ...(joiner ? [joiner] : [])]));
  assert2.equal(T[mover].conference, 'Greater South Conference');
  assert2.equal(d.conferences['Greater South Conference'].logo, 'img/conf/gsc.svg');
  if (joiner) assert2.equal(T[joiner].conference, 'Greater South Conference');
  assert2.equal(R.realignmentFor(d), null, 'applied once');
  console.log('realignment ok' + (joiner ? ` (${joiner} joins)` : ''));
}

// Travel partners: in conferences of four or more, a team that plays two
// conference games away in a weekend plays its two hosts, who are partners;
// every team plays the same number of conference games; partners can be
// changed by hand and turned off.
{
  const assert3 = (await import('node:assert/strict')).default;
  const LG = await import('../js/league.js'), SCH = await import('../js/schedule.js'), PT = await import('../js/partners.js');
  for (const side of ['women', 'men']) {
    let s; try { s = LG.currentSeason(LG.newLeague({ side })); } catch { continue; }
    const games = SCH.generateSchedule(s, 21).filter(g => g.confGame);
    assert3.ok(s.partnerConfs.length > 0, `${side}: some conferences travel in pairs`);
    const byConf = {};
    for (const [t, x] of Object.entries(s.teams)) if (!x.conference.startsWith('Indep')) (byConf[x.conference] ||= []).push(t);
    for (const [c, list] of Object.entries(byConf)) {
      if (list.length < 4) continue;
      const p = PT.partnersOf(s, c, list), mate = {}, used = s.partnerConfs.includes(c);
      for (const [a, b] of p.pairs) { mate[a] = b; mate[b] = a; }
      const mine = games.filter(g => list.includes(g.home));
      const cnt = {}, trips = {};
      for (const g of mine) { for (const t of [g.home, g.away]) cnt[t] = (cnt[t] || 0) + 1; (trips[`${g.away}|${g.week}`] ||= []).push(g.home); }
      assert3.equal(new Set(Object.values(cnt)).size, 1, `${side} ${c}: even conference schedules`);
      // Never more than two conference weekends in a row away from home.
      if (used) for (const t of list) {
        const wk = {};
        for (const g of mine) if (g.home === t || g.away === t) (wk[g.week] ||= []).push(g.home === t);
        let run = 0, prev = null;
        for (const w of Object.keys(wk).map(Number).sort((x, y) => x - y)) {
          run = (prev != null && w - prev > 1) ? 0 : run; prev = w;
          run = wk[w].every(h => !h) ? run + 1 : 0;
          assert3.ok(run <= 2, `${side} ${c}: ${t} away three conference weekends in a row`);
        }
      }
      for (const [k, hosts] of Object.entries(trips)) if (used && hosts.length === 2) assert3.equal(mate[hosts[0]], hosts[1], `${side} ${c}: ${k} visits ${hosts.join(' and ')}, not a pair`);
    }
  }
  const s = LG.currentSeason(LG.newLeague({}));
  const c = Object.values(s.teams)[0].conference, list = Object.keys(s.teams).filter(t => s.teams[t].conference === c);
  const [a, b] = PT.partnersOf(s, c, list).pairs[0], [x] = PT.partnersOf(s, c, list).pairs[1];
  s.settings.partners = { [c]: [[a, x]] };
  assert3.ok(PT.partnersOf(s, c, list).pairs.some(q => q.includes(a) && q.includes(x)), 'a hand-set pair is kept');
  // Two schools set to travel alone: still an even conference schedule.
  s.settings.partners = {}; s.settings.partnerSolos = { [c]: [a, b] };
  assert3.deepEqual(PT.partnersOf(s, c, list).solos.slice(0, 2), [a, b]);
  {
    const g2 = SCH.generateSchedule(s, 5).filter(g => g.confGame && list.includes(g.home)), cnt = {};
    for (const g of g2) for (const t of [g.home, g.away]) cnt[t] = (cnt[t] || 0) + 1;
    assert3.equal(new Set(Object.values(cnt)).size, 1, 'even with two schools alone');
  }
  s.settings.partnersOff = { [c]: true };
  assert3.equal(PT.partnersOf(s, c, list), null, 'turned off');
  console.log('travel partners ok');
}

// Conference home and away (the owner's rule, Nov. 2026): no team plays more
// than two conference weekends in a row away, or three at home, this season
// or the next (when once-a-year pairs swap hosts).
{
  const LG = await import('../js/league.js');
  const SC = await import('../js/schedule.js');
  const { homeAwayRuns, MAX_AWAY, MAX_HOME } = await import('../js/homeaway.js');
  const assert3 = (await import('node:assert/strict')).default;
  for (const side of ['women', 'men']) {
    const s = LG.currentSeason(LG.newLeague({ side }));
    let prev = null, over = 0, teams = 0;
    for (let y = 0; y < 3; y++) {
      const games = SC.generateSchedule(s, 900 + y, prev);
      const runs = homeAwayRuns(games, s.teams);
      const bad = Object.entries(runs).filter(([, v]) => v.away > MAX_AWAY || v.home > MAX_HOME);
      if (!prev) assert3.equal(bad.length, 0, `${side}: ${bad.map(([t, v]) => `${t} ${v.away} away, ${v.home} home`).join('; ')}`);
      over += bad.length; teams += Object.keys(runs).length;
      // A pair that meets twice still plays once at each school.
      const hosts = {};
      for (const g of games) if (g.type === 'regular' && g.confGame && !g.neutral) { const k = [g.home, g.away].sort().join('|'); (hosts[k] ||= new Set()).add(g.home); }
      const twice = {};
      for (const g of games) if (g.type === 'regular' && g.confGame && !g.neutral) { const k = [g.home, g.away].sort().join('|'); (twice[k] ||= new Set()).add(g.week); }
      for (const [k, w] of Object.entries(twice)) if (w.size > 1) assert3.equal(hosts[k].size, 2, `${k} meets twice, once at each school`);
      prev = { games };
    }
    // With last year's hosts swapped, the rule holds for nearly every team.
    assert3.ok(over <= Math.ceil(teams * 0.02), `${side}: ${over} of ${teams} teams over the limit`);
  }
  console.log('conference home and away ok');
}

// Recruiting, the transfer portal, the coaching shortlist, past classes and
// the KPI (from MCS Dynasty, Nov. 2026).
{ const LG = await import('../js/league.js'), RC = await import('../js/recruiting.js'), ST = await import('../js/standings.js');
  const Lr = LG.newLeague(), y0 = Lr.currentYear, s0 = Lr.seasons[y0];
  const n0 = Object.keys(s0.teams).length;
  assert.ok(Object.values(s0.teams).every(t => t.units?.length === 4 && t.units.every(u => u.kind === 'class' && u.rank)), 'a new dynasty starts with four ranked classes on every team');
  assert.deepEqual(Object.values(s0.teams).map(t => t.units.find(u => u.year === y0).rank).sort((a, b) => a - b), Array.from({ length: n0 }, (_, i) => i + 1));
  LG.simGames(s0, undefined, { autoLock: true });
  assert.equal(s0.phase, 'complete');
  // The KPI: every game -1 to +1, averaged; a Rankings tab and a Settings option.
  const K = ST.kpi(s0);
  const played = Object.keys(s0.teams).filter(t => K[t].games);
  assert.ok(played.length === n0 && played.every(t => K[t].kpi >= -1 && K[t].kpi <= 1 && K[t].best >= K[t].worst));
  const top = played.find(t => K[t].rank === 1), bottom = played.find(t => K[t].rank === n0);
  assert.ok(K[top].kpi > 0.2 && K[bottom].kpi < 0, `KPI spreads teams out (${K[top].kpi.toFixed(3)} to ${K[bottom].kpi.toFixed(3)})`);
  const was = s0.settings.index;
  s0.settings.index = 'kpi';
  assert.equal(ST.indexName(s0), 'KPI');
  assert.equal(ST.rating(s0)[top].rank, 1);
  s0.settings.index = was;
  { const PS = await import('../js/postseason.js'); assert.equal(PS.committeeSheet(s0).stat[top].kpiRank, 1); assert.ok(PS.COMMITTEE_TIERS[1].items.some(([k]) => k === 'kpi'), 'the KPI is a Tier 2 criterion'); }
  // The offseason: classes, the portal and development on top.
  const d = LG.beginOffseason(Lr);
  assert.ok(d.plan && Object.keys(d.plan.classes).length === n0, 'every team signs a class');
  assert.ok(Object.values(d.teams).every(t => t.dev.recruit && Math.abs(t.dev.recruit.total) <= 30));
  const vac = Object.keys(d.teams).sort()[0];
  d.teams[vac].coachId = null;
  const sl = LG.coachShortlist(Lr, vac);
  assert.ok(sl.length >= 3 && sl.some(c => c.kind === 'unnamed'), 'an open job gets a shortlist');
  const cand = sl.find(c => c.kind === 'unnamed'), id = LG.hireUnnamed(Lr, vac, cand, 'Pat Example');
  assert.equal(d.teams[vac].coachId, id);
  assert.equal(LG.prestigeOf(Lr, LG.coachResumes(Lr), id), cand.prestige, 'an unnamed hire starts at their pedigree');
  const s1 = LG.startNextSeason(Lr);
  assert.ok(Object.values(s1.teams).every(t => t.units.some(u => u.year === y0 + 1 && u.kind === 'class') && t.units.every(u => RC.lastYear(u) >= y0 + 1)), 'the new class in, the seniors out');
  assert.ok(s1.recruiting?.classes && Array.isArray(s1.recruiting.portal));
  assert.ok(s1.recruiting.portal.every(e => e.reason && e.to), 'each season keeps its portal moves');
  // An older save gets its past classes, ranked, from the season before.
  const old = JSON.parse(JSON.stringify(Lr));
  for (const se of Object.values(old.seasons)) { delete se.recruiting; for (const t of Object.values(se.teams)) delete t.units; }
  delete old.recruitVersion;
  LG.migrateLeague(old);
  for (const se of Object.values(old.seasons)) assert.ok(Object.values(se.teams).every(t => t.units?.length >= 4) && se.recruiting?.past);
  const c1 = Object.values(old.seasons[y0 + 1].teams).map(t => t.units.find(u => u.year === y0 + 1));
  assert.ok(c1.every(u => u && !u.legacy && u.rank >= 1), 'later classes come from the season before');
  console.log(`  recruiting ok: KPI ${top} ${K[top].kpi.toFixed(3)}, ${d.plan.entries.filter(e => e.to).length} transfers`);
}

// Custom brackets from AAU Dynasty's bracket editor (the owner's ask, Dec. 2026):
// pool play to semifinals, and double elimination with an if-necessary game.
{ const LG = await import('../js/league.js'), PS = await import('../js/postseason.js'), CB = await import('../js/custom-bracket.js'), ST = await import('../js/standings.js');
  const L = LG.newLeague(), s = LG.currentSeason(L);
  const confs = [...new Set(Object.values(s.teams).map(t => t.conference))].map(c => [c, Object.values(s.teams).filter(t => t.conference === c).length]).sort((a, b) => b[1] - a[1]);
  const nPool = confs[0][1] >= 8 ? 8 : 6, nDe = Math.min(6, confs[1][1]);
  const pool = CB.finish({ ...CB.poolPlayTemplate({ teams: nPool, pools: 2, advance: 'semis' }), id: 'b-pool' }, 'Pool play');
  const de = CB.finish({ ...CB.doubleElimTemplate({ teams: nDe }), id: 'b-de' }, 'Double elimination');
  assert.equal(CB.validate(pool).errors.length + CB.validate(de).errors.length, 0);
  s.settings.customBrackets = { [pool.id]: pool, [de.id]: de };
  s.settings.confFormat ||= {};
  s.settings.confFormat[confs[0][0]] = 'custom:b-pool';
  s.settings.confFormat[confs[1][0]] = 'custom:b-de';
  LG.simGames(s, g => g.type === 'regular');
  const evP = s.post.confT[confs[0][0]], evD = s.post.confT[confs[1][0]];
  assert.equal(evP.kind, 'custom'); assert.equal(evP.seeds.length, nPool); assert.equal(evD.kind, 'custom'); assert.equal(evD.seeds.length, nDe);
  LG.simGames(s, g => g.type === 'conf');
  for (const ev of [evP, evD]) {
    assert.ok(ev.champion && ev.seeds.includes(ev.champion), `${ev.bracketName} crowns a champion`);
    assert.ok(PS.runnerUp(ev) && PS.runnerUp(ev) !== ev.champion, 'and a runner-up');
    const games = s.games.filter(g => g.event === ev.id);
    assert.ok(games.every(g => ST.isFinal(g)));
    for (const g of games) assert.equal(g.day, ev.nodes.find(n => n.key === g.node).day, 'games on the bracket\'s days');
  }
  const perPool = pool.pools.reduce((a, p) => a + p.seeds.length * (p.seeds.length - 1) / 2, 0);
  assert.equal(s.games.filter(g => g.event === evP.id && evP.nodes.find(n => n.key === g.node).pool).length, perPool, 'a round robin in each pool');
  const sf = s.games.find(g => g.event === evP.id && g.node === 'SF1');
  const stA = CB.poolStandings(evP, 'A'), stB = CB.poolStandings(evP, 'B');
  assert.deepEqual(new Set([sf.home, sf.away]), new Set([stA.teams[0].team, stB.teams[1].team]), 'A1 v B2');
  const ifn = s.games.find(g => g.event === evD.id && g.node === 'IF'), ch = s.games.find(g => g.event === evD.id && g.node === 'CH');
  assert.equal(!!ifn, ST.winnerOf(ch) !== evD.nodes.find(n => n.code === 'W-Final').winner, 'the if-necessary game only when needed');
  console.log('  custom brackets ok');
}

// Travel partners carry from year to year while a conference doesn't change
// (the owner's ask, Dec. 2026), and follow a renamed school or conference.
{ const LG = await import('../js/league.js'), P = await import('../js/partners.js');
  const L = LG.newLeague(), s = LG.currentSeason(L);
  const conf = Object.keys(s.settings.partnersKept || {}).find(c => (s.settings.partnersKept[c].pairs || []).length >= 2);
  assert.ok(conf, 'the schedule keeps the pairs it used');
  const list = Object.values(s.teams).filter(t => t.conference === conf).map(t => t.school);
  const before = JSON.stringify(P.partnersOf(s, conf, list).pairs);
  const next = LG.newSeason(s.year + 1, s.teams, s.settings);
  assert.equal(JSON.stringify(P.partnersOf(next, conf, list).pairs), before, 'the same pairs next season');
  const t0 = list[0], city = s.teams[t0].city;
  s.teams[t0].city = s.teams[list[list.length - 1]].city; // distances change, the kept pairs don't
  assert.equal(JSON.stringify(P.partnersOf(s, conf, list).pairs), before);
  s.teams[t0].city = city;
  const fewer = list.slice(1), p2 = P.partnersOf(s, conf, fewer); // a school leaves: paired again
  assert.ok(p2.pairs.flat().every(t => fewer.includes(t)) && p2.pairs.flat().length + p2.solos.length === fewer.length);
  LG.renameTeam(L, s, t0, `${t0} X`);
  LG.renameConference(L, conf, `${conf} Y`);
  assert.ok(s.settings.partnersKept[`${conf} Y`] && !s.settings.partnersKept[conf], 'kept pairs follow the conference');
  const list2 = list.map(t => (t === t0 ? `${t0} X` : t));
  assert.equal(JSON.stringify(P.partnersOf(s, `${conf} Y`, list2).pairs), before.replaceAll(JSON.stringify(t0), JSON.stringify(`${t0} X`)), 'and the renamed school');
  console.log('  travel partners carry over ok');
}

// Regional hosts (the owner's rule, Dec. 2026): early rounds at the highest
// seed in each group, the last two rounds the week after at the highest seed
// left in the region.
{ const LG = await import('../js/league.js'), PS = await import('../js/postseason.js'), ST = await import('../js/standings.js');
  let renamed = 0;
  for (const per of [16, 12, 8]) {
    const L = LG.newLeague({ side: 'women' }), s = LG.currentSeason(L);
    s.settings.ncaa = { ...(s.settings.ncaa || {}), regionals: 4, perRegional: per, wsSize: 4 };
    LG.simGames(s, () => true, { autoLock: true });
    assert.equal(s.phase, 'complete');
    const W = PS.postWeeks(s), rounds = Math.ceil(Math.log2(per));
    for (const ev of s.post.regionals) {
      assert.ok(ev.podHosts, 'the rule is on for a new field');
      const games = s.games.filter(g => g.event === ev.id), seedOf = t => ev.seeds.indexOf(t);
      const round = g => +/^R(\d+)-/.exec(g.node)[1], last = Math.max(...games.map(round));
      const at = g => PS.gameVenue(s, g).host;
      const stage = games.filter(g => round(g) >= last - 1), early = games.filter(g => round(g) < last - 1);
      const entrants = [...new Set(stage.filter(g => round(g) === last - 1).flatMap(g => [g.home, g.away]))];
      const best = entrants.reduce((b, t) => (seedOf(t) < seedOf(b) ? t : b));
      for (const g of stage) { assert.equal(at(g), best, `${per}: last two rounds at the highest seed left`); assert.equal(g.week, W.regional2); }
      for (const g of early) {
        assert.equal(g.week, W.regional);
        const host = at(g);
        if (rounds === 3) assert.equal(host, seedOf(g.home) < seedOf(g.away) ? g.home : g.away, 'first round at the higher seed');
        else assert.ok(seedOf(host) <= Math.min(seedOf(g.home), seedOf(g.away)), `${per}: early rounds at the group's highest seed`);
      }
      // A region whose last two rounds moved after an upset is named for the new host, matches included.
      if (best !== ev.seeds[0]) { renamed++; assert.ok(ev.name.includes(best) || ev.name.includes(s.teams[best].city.split(',')[0]), `${ev.name} named for ${best}`); }
      for (const g of games) assert.ok(g.label.startsWith(`${ev.name} · `), `${g.label} carries ${ev.name}`);
      if (rounds === 4) { // four groups: each early match's host is the best seed of its group
        const hosts = new Set(early.map(at)); assert.ok(hosts.size <= 4, 'four group hosts');
      }
    }
  }
  console.log(`  regional hosts ok (${renamed} regions renamed after an upset)`);
}

// (The regional-host upset test lives in NWCAA Volleyball: beach has no regionals by default.)

// Custom brackets with home fields, series and re-seeding (the owner's ask,
// Dec. 2026): first round at the higher seed's field, re-seeded best-of-three
// semifinals, then the final at the host site.
{ const LG = await import('../js/league.js'), CB = await import('../js/custom-bracket.js'), ST = await import('../js/standings.js');
  const L = LG.newLeague({ side: 'women' }), s = LG.currentSeason(L);
  s.settings.ncaa = { regionals: 4, perRegional: 4, wsSize: 4, podHosts: true }; LG.rebuildSchedule?.(s, null); // beach's default has no regionals
  const confs = [...new Set(Object.values(s.teams).map(t => t.conference))].map(c => [c, Object.values(s.teams).filter(t => t.conference === c).length]).sort((a, b) => b[1] - a[1]);
  const conf = confs[0][0], n = Math.min(8, confs[0][1]);
  const br = CB.finish({ ...CB.singleElimTemplate({ teams: n, reseed: true, best: [1, 3, 1], sites: ['home'] }), id: 'b-ser' }, 'Series');
  assert.deepEqual(CB.validate(br).errors, []);
  s.settings.customBrackets = { [br.id]: br }; s.settings.confFormat = { ...(s.settings.confFormat || {}), [conf]: 'custom:b-ser' };
  LG.simGames(s, g => g.type === 'regular');
  LG.simGames(s, g => g.type === 'conf');
  const ev = s.post.confT[conf], games = s.games.filter(g => g.event === ev.id), seedOf = t => ev.seeds.indexOf(t);
  assert.ok(ev.champion, 'a champion');
  const r1 = games.filter(g => /^R1-/.test(g.node));
  for (const g of r1) assert.ok(!g.neutral && seedOf(g.home) < seedOf(g.away), 'first round at the higher seed\'s field');
  const sf = games.filter(g => /^R2-/.test(g.node));
  for (const k of [...new Set(ev.nodes.filter(x => x.series).map(x => x.series))]) {
    const sg = games.filter(g => ev.nodes.find(x => x.key === g.node)?.series === k), w = {};
    sg.forEach(g => (w[ST.winnerOf(g)] = (w[ST.winnerOf(g)] || 0) + 1));
    assert.equal(Math.max(...Object.values(w)), 2, `${k}: best of three`);
    assert.equal(sg.length, Object.keys(w).length === 1 ? 2 : 3, `${k}: game 3 only after a split`);
  }
  if (n === 8 && sf.length) {
    const left = r1.map(g => ST.winnerOf(g)).sort((a, b) => seedOf(a) - seedOf(b));
    const g1 = sf.find(g => g.node === 'R2-1-G1');
    assert.deepEqual([g1.home, g1.away].sort((a, b) => seedOf(a) - seedOf(b)), [left[0], left[3]], 're-seeded: best left v worst left');
  }
  console.log('  custom brackets with series, re-seeding and home fields ok');
}

// Teams with the same poll points share a rank (the owner's ask, Dec. 2026).
{ const P = await import('../js/polls.js');
  const poll = { ranks: [['A', 100], ['B', 90], ['C', 90], ['D', 80], ['E', 80], ['F', 80], ['G', 70]].map(([team, pts]) => ({ team, pts })) };
  assert.deepEqual(P.pollTies(poll.ranks).map(P.tieLabel), ['1', 'T-2', 'T-2', 'T-4', 'T-4', 'T-4', '7']);
  assert.deepEqual(P.pollRankMap(poll), { A: 1, B: 2, C: 2, D: 4, E: 4, F: 4, G: 7 });
  console.log('  tied poll ranks ok');
}

// Scorelines (js/scoreline.js, the owner's ask, Dec. 2026): the simulator
// keeps every court's set scores and they agree with the line score, sets
// and games; typed scorelines parse, check and print like a box score.
{
  const SL = await import('../js/scoreline.js');
  const A = { off: 80, pit: 78, def: 76 }, B = { off: 77, pit: 79, def: 72 };
  for (let seed = 1; seed <= 300; seed++) {
    const r = simulateGame(A, B, {}, { seed });
    const entries = SL.SLOTS.map(sl => SL.slotEntry(r.score, sl));
    assert.ok(entries.every(Boolean), 'every court has a scoreline');
    const tot = SL.totalsFrom(entries);
    assert.equal(tot.homeE, r.home.E); assert.equal(tot.awayE, r.away.E);
    assert.equal(tot.homeH, r.home.H); assert.equal(tot.awayH, r.away.H);
    let dh = 0, da = 0;
    SL.SLOTS.forEach((sl, i) => {
      const e = entries[i], c = SL.checkEntry(sl, e.s, !!e.u);
      assert.ok(!c.error, `${sl.key} ${JSON.stringify(e)}: ${c.error}`);
      if (sl.sub != null) { if (c.winner === 'home') dh++; if (c.winner === 'away') da++; return; }
      if (e.u) assert.equal(r.homeLine[sl.court], null);
      else assert.equal(r.homeLine[sl.court], c.winner === 'home' ? 1 : 0);
    });
    assert.equal(Math.max(dh, da), 2); assert.equal(r.homeLine[0], dh > da ? 1 : 0);
  }
  const p = SL.parseLine('6-4, 6-7(5), 7-5');
  assert.deepEqual(SL.toHomeAway(p.sets, false), [[4, 6], [7, 6, 5], [5, 7]]);
  assert.equal(SL.checkEntry(SL.SLOTS[3], SL.toHomeAway(p.sets, false), false).winner, 'away');
  assert.equal(SL.lineText({ s: [[4, 6], [7, 6, 5], [5, 7]] }, false), '6-4, 6-7(5), 7-5');
  assert.ok(SL.checkEntry(SL.SLOTS[3], [[6, 5]], false).error);
  assert.ok(SL.checkEntry(SL.SLOTS[0], [[6, 4], [6, 2]], false).error, 'a doubles match is one set');
  assert.equal(SL.checkEntry(SL.SLOTS[5], [[6, 4], [2, 3]], true).winner, null);
  assert.ok(SL.parseLine('6-4, x').error);
  console.log('  scorelines ok');
}
