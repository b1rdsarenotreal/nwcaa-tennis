// Shared UI state and pieces used by every page: the league, saving,
// team labels and logos, game cards, and the game editor.

import { saveLeague } from './store.js?v=20261220190240';
import { logoFor } from './logos.js?v=20261220190240';
import { LOGO_ALIASES } from './data.js?v=20261220190240';
import { ovr, winProbability, COURTS, courtName, POINTS_TO_WIN } from './sim.js?v=20261220190240';
import { records, isFinal, winnerOf, sameConf } from './standings.js?v=20261220190240';
import { latestPoll, pollRankMap } from './polls.js?v=20261220190240';
import { afterChange, applyResult, clearResult, simResult, deleteGame, weekName, estimateHE } from './league.js?v=20261220190240';
import { regWeeksOf, shownSeed, regionalSeed, mcwsVenue, gameVenue } from './postseason.js?v=20261220190240';
import { DAY_ORDER } from './schedule.js?v=20261220190240';
import { esc } from './util.js?v=20261220190240';
import { SLOTS, slotEntry, toScore, checkEntry, totalsFrom, parseLine, toHomeAway, lineText, setsWon, leader, SETS_IN_LINE } from './scoreline.js?v=20261220190240';

// Logo files in this app (img/conf/) carry this release's version, like the
// scripts do, so a redrawn logo shows right away instead of a cached copy.
const RELEASE = (() => { try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch { return ''; } })();
const assetUrl = u => (RELEASE && /^img\//.test(u || '') ? `${u}${u.includes('?') ? '&' : '?'}v=${RELEASE}` : u);

// Seasons are academic years: the 2030 season is "2030–31". Years stay
// numbers in the data; this is only how they read on screen.
export const seasonLabel = y => (Number.isFinite(+y) && y !== '' && y != null ? `${y}–${String((+y + 1) % 100).padStart(2, '0')}` : String(y ?? ''));
// A span of seasons: "2030–31" for one, "2030–35" for 2030–31 through 2034–35.
export const seasonSpan = (a, b) => (a === b ? seasonLabel(a) : `${a}–${String((+b + 1) % 100).padStart(2, '0')}`);

export { esc };
export const ctx = { league: null, render: () => {} };
export const app = document.getElementById('app');
export const modal = document.getElementById('modal');
export const S = () => ctx.league.seasons[ctx.league.viewYear];
export const $ = (sel, root = app) => root.querySelector(sel);
export const $$ = (sel, root = app) => [...root.querySelectorAll(sel)];
export const sum = a => a.reduce((s, x) => s + (Number(x) || 0), 0);
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_NAMES = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };

let saveTimer;
export function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(() => saveLeague(ctx.league), 200); }
export function flushSave() { clearTimeout(saveTimer); return saveLeague(ctx.league); }

// Save and redraw after a change to results.
export function changed({ progress = true } = {}) {
  if (progress) afterChange(S());
  cache.reset();
  persist();
  ctx.render();
}

export function toast(msg, error = false) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast show' + (error ? ' error' : '');
  clearTimeout(t._t); t._t = setTimeout(() => (t.className = 'toast'), error ? 5000 : 2600);
}

// Per-render caches.
export const cache = {
  _recs: null, _ranks: null,
  reset() { this._recs = null; this._ranks = null; this._at = {}; this._series = null; this._tg = null; },
  recs() { return (this._recs ||= records(S())); },
  ranks() { return (this._ranks ||= pollRankMap(latestPoll(S()))); },
  // Ranks as they stood when a game in `week` was played: the most recent
  // poll released before that week (week 1 uses the preseason poll).
  // Games in weeks with no earlier poll yet use the latest one.
  _at: {},
  ranksAt(week) {
    const s = S();
    const key = Object.keys(s.polls || {}).filter(k => k !== 'final').map(Number).filter(w => w < week).sort((a, b) => b - a)[0];
    if (key === undefined) return this.ranks();
    return (this._at[key] ||= pollRankMap(s.polls[key]));
  },
};

// ---------- teams and logos ----------

export function teamInfo(name) {
  const s = S();
  if (s.teams[name]) return s.teams[name];
  const ys = Object.keys(ctx.league.seasons).map(Number).sort((a, b) => b - a);
  for (const y of ys) if (ctx.league.seasons[y].teams[name]) return ctx.league.seasons[y].teams[name];
  return null;
}
export const teamNames = () => Object.keys(S().teams).sort((a, b) => a.localeCompare(b));
export const teamHref = name => `#/team/${encodeURIComponent(name)}`;
export const confHref = c => `#/conference/${encodeURIComponent(c)}`;

function initials(name) { return name.replace(/[^A-Za-z0-9 &–-]/g, '').split(/[\s&–-]+/).filter(Boolean).map(w => w[0]).join('').slice(0, 3).toUpperCase(); }

export function logoImg(t, size = 18) {
  if (!t) return `<span class="dot" style="background:#999"></span>`;
  const url = logoFor(t, LOGO_ALIASES);
  const badge = `<span class="tbadge" style="width:${size}px;height:${size}px;font-size:${Math.max(7, size * 0.38)}px;background:${esc(t.color)};color:${esc(readableOn(t.color, t.altColor))}">${esc(t.abbr || initials(t.school))}</span>`;
  if (!url) return badge;
  return `<span class="logo" style="width:${size}px;height:${size}px"><img src="${esc(url)}" alt="" width="${size}" height="${size}" loading="lazy" onerror="this.parentNode.outerHTML=this.parentNode.dataset.fb" ></span>`.replace('class="logo"', `class="logo" data-fb="${esc(badge)}"`);
}

// Pick the alt color for text on the primary color if it contrasts; else white or black.
export function readableOn(bg, alt) {
  const lum = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return 0.5; const n = parseInt(m[1], 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const lb = lum(bg);
  if (alt && ratio(lb, lum(alt)) >= 3) return alt;
  return ratio(lb, 1) >= ratio(lb, 0) ? '#ffffff' : '#000000';
}

export function team(name, { rank = true, record = false, seed = null, link = true, size = 18, abbrAlt = false, ranks = null } = {}) {
  if (!name) return '<span class="muted">TBD</span>';
  const t = teamInfo(name);
  const rk = (ranks || cache.ranks())[name];
  // Seed in parentheses, then the poll ranking, both right before the name.
  const r = (seed ? `<span class="rank seed" title="Seed">(${seed})</span>` : '') + (rank && rk ? `<span class="rank" title="Poll ranking">${rk}</span>` : '');
  let rec = '';
  if (record && S().teams[name]) { const x = cache.recs()[name]; rec = ` <span class="muted small">${x.w}-${x.l}</span>`; }
  // abbrAlt: also carry the abbreviation, shown instead when the card is narrow.
  const text = abbrAlt && t?.abbr ? `<span class="tn-full">${esc(name)}</span><span class="tn-abbr">${esc(t.abbr)}</span>` : esc(name);
  const label = t && link ? `<a class="team-link" href="${teamHref(name)}" title="${esc(name)}">${text}</a>` : text;
  return `<span class="team">${logoImg(t, size)}${r}${label}${rec}</span>`;
}

export function teamOptions(selected, { blank = true, list = teamNames(), blankLabel = '—' } = {}) {
  return (blank ? `<option value="">${esc(blankLabel)}</option>` : '') + list.map(t => `<option ${t === selected ? 'selected' : ''}>${esc(t)}</option>`).join('');
}

// ---------- conferences ----------

export function confInfo(c) { return ctx.league.conferences[c] || { abbr: initials(c), color: '#555555' }; }
export function confColor(c) { return confInfo(c).color || '#555555'; }
export function confLogo(c, size = 24) {
  const info = confInfo(c);
  const badge = `<span class="conf-badge" style="width:${size}px;height:${size}px;font-size:${Math.max(8, size * 0.34)}px;background:${esc(info.color)}">${esc(info.abbr || initials(c))}</span>`;
  if (!info.logo) return badge;
  return `<span class="conf-logo" style="width:${size}px;height:${size}px"><img src="${esc(assetUrl(info.logo))}" alt="" onerror="this.parentNode.classList.add('broken')">${badge}</span>`;
}

// Read an image file and shrink it to at most `max` pixels, as a data URL.
export function imageFileToDataUrl(file, max = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('Pick an image file (PNG, JPG, SVG, GIF or WebP).'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not a readable image.'));
      img.onload = () => {
        const w = img.naturalWidth || max, h = img.naturalHeight || max, k = Math.min(1, max / Math.max(w, h));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/png'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ---------- game cards ----------

// Seed shown on a postseason game: the conference tournament seed, the
// regional seed, kept through the whole national tournament.
export function seedOf(g, t) {
  const s = S();
  if (g.type === 'conf') { const ev = Object.values(s.post?.confT || {}).find(e => e.id === g.event); const i = ev ? ev.seeds.indexOf(t) : -1; return i >= 0 ? i + 1 : null; }
  if (!['regional', 'super', 'mcws'].includes(g.type)) return null;
  return g.type === 'regional' ? regionalSeed(s, t) : shownSeed(s, t);
}

export function resultText(g) {
  const w = winnerOf(g), l = w === g.home ? g.away : g.home;
  return `${w} ${Math.max(g.homeR, g.awayR)}, ${l} ${Math.min(g.homeR, g.awayR)}`;
}

// A team's color for a solid block (the rank on poll rows and game cards):
// its main color, or the alternate when the main one is white.
export function teamBlock(name) {
  const t = teamInfo(name) || {};
  const bg = /^#[0-9a-f]{6}$/i.test(t.color || '') && t.color.toLowerCase() !== '#ffffff' ? t.color : (t.altColor || '#2c3e50');
  return `background:${esc(bg)};color:${esc(readableOn(bg))}`;
}

// A team's record as of a game: through it once it's final, going into it
// before that. Conference games add the conference record: 30-5 (7-0).
export function recordAt(t, g) {
  const s = S();
  cache._tg ||= {};
  const list = (cache._tg[t] ||= s.games.filter(x => isFinal(x) && (x.home === t || x.away === t)).sort((a, b) => a.week - b.week || a.order - b.order || a.id - b.id));
  const key = x => [x.week, x.order, x.id];
  const before = (a, b) => { const A = key(a), B = key(b); for (let k = 0; k < 3; k++) if (A[k] !== B[k]) return A[k] < B[k]; return false; };
  let w = 0, l = 0, cw = 0, cl = 0;
  for (const x of list) {
    if (x !== g && !before(x, g)) continue;
    const won = winnerOf(x) === t;
    won ? w++ : l++;
    if (x.type === 'regular' && x.confGame) won ? cw++ : cl++;
  }
  return `${w}-${l}${g.type === 'regular' && g.confGame ? ` (${cw}-${cl})` : ''}`;
}

// What a game is: the event, the label and where a series stands.
function gameTag(g, short = false) {
  const parts = [];
  if (g.tourney) parts.push(esc(g.label));
  else if (g.label) parts.push(esc(g.label));
  else if (g.type === 'regular' && !g.confGame) parts.push('Non-conference');
  const ser = seriesStatus(g, 30);
  if (ser) parts.push(ser);
  return parts.join(' · ');
}
function gameConf(s, g) {
  if (g.type === 'regular' && g.confGame) return s.teams[g.home]?.conference || null;
  if (g.type === 'conf') return g.event.replace(/^ct-/, '');
  return null;
}
const gameStatus = g => (isFinal(g) ? 'Final' : g.day);
const venueText = (s, g) => { const v = gameVenue(s, g); return v.stadium || v.city ? [v.stadium, (v.city || '').split(',')[0]].filter(Boolean).join(', ') : ''; };
function favorite(s, g) {
  if (!(g.home && g.away && s.teams[g.home] && s.teams[g.away])) return '';
  const wp = winProbability(s.teams[g.home], s.teams[g.away], g, { volatility: s.settings.volatility });
  const fav = wp >= 0.5 ? g.home : g.away;
  return `${esc(s.teams[fav].abbr)} ${Math.round(Math.max(wp, 1 - wp) * 100)}%`;
}

// One team's row on a game card or box score: the logo in a box, the poll
// rank and name (the seed in parentheses in the postseason) and the score.
// The winner's row takes a faint wash of its color, strongest at the score.
// Set-by-set points for a played match on a schedule card: each set's points,
// bold where this team won the set.
function setCells(mine, theirs) {
  if (!mine?.length) return '';
  return `<span class="ga-sets" title="Each court: the doubles point, then singles 1 to 6">${mine.map((x, i) => `<span class="${Number(x) > Number(theirs?.[i]) ? 'won' : ''}">${x ?? ''}</span>`).join('')}</span>`;
}
function teamRow(g, t, R, { big = false, record = false, sets = false } = {}) {
  const fin = isFinal(g), w = fin ? winnerOf(g) : null;
  const ranks = fin ? cache.ranksAt(g.week) : cache.ranks();
  const seed = seedOf(g, t), poll = showsRank(g.type) ? ranks[t] : null;
  const info = teamInfo(t);
  const cls = fin ? (w === t ? 'win' : 'loss') : '';
  const wc = w === t && /^#[0-9a-f]{6}$/i.test(info?.color || '') && info.color.toLowerCase() !== '#ffffff' ? info.color : w === t ? info?.altColor : null;
  const sub = big ? `<span class="ga-sub">${esc(info?.mascot || '')}${info?.mascot ? ' · ' : ''}${recordAt(t, g)}</span>` : '';
  const rec = record && !big ? `<span class="ga-rec">${recordAt(t, g)}</span>` : '';
  return `<div class="ga-line ${cls}"${wc ? ` style="--wc:${esc(wc)}"` : ''}>
    <a class="ga-logo" href="${t ? teamHref(t) : '#'}" title="${esc(t || '')}">${logoImg(info, big ? 30 : 24)}</a>
    <span class="ga-name">${poll ? `<span class="ga-rk" title="Poll ranking">${poll}</span>` : ''}<a class="team-link" href="${t ? teamHref(t) : '#'}">${seed ? `<span class="ga-seed" title="Seed">(${seed})</span> ` : ''}${esc(t || 'TBD')}</a>${sub}</span>${rec}
    ${sets && fin ? (t === g.home ? setCells(g.homeLine, g.awayLine) : setCells(g.awayLine, g.homeLine)) : ''}<span class="ga-score">${fin ? R : ''}</span><span class="ga-caret">${w === t ? '◀' : ''}</span></div>`;
}
function gameTop(s, g, close = false, short = !close) {
  const conf = gameConf(s, g);
  return `<div class="ga-top">${conf ? `<a class="ga-conf" href="${confHref(conf)}" title="${esc(conf)}${g.type === 'conf' ? ' Tournament' : ' match'}">${confLogo(conf, 18)}</a>` : ''}<span class="ga-tag">${gameTag(g, short)}</span>
    <b class="ga-status ${isFinal(g) ? '' : 'up'}">${gameStatus(g)}</b>${close ? '<button class="ga-x" data-x aria-label="Close">✕</button>' : ''}</div>`;
}

// A game card: the event and status on top, a slim row per team (like the
// poll), and the field with a box score link (or the favorite and a sim
// button before the game) underneath.
export function gameCard(g) {
  // The scoreboard card (design D, the owner's pick, Dec. 2026): a strip
  // across the top in the conference's color with its logo and name on a
  // conference match (a plain strip with the event on any other), the status
  // at its right; a row per team (logo, poll rank or seed, name, and under it
  // the record, overall and in conference; the points of each set, the set's
  // winner darker, and the sets won; the loser's row fades); the court, the
  // favorite and Sim (or Box score) underneath.
  const s = S(), fin = isFinal(g);
  const where = venueText(s, g);
  const conf = gameConf(s, g);
  const confName = c => (/conference/i.test(c) ? c : `${c} Conference`);
  const tag = conf ? (g.type === 'conf' ? gameTag(g, true) || `${esc(conf)} Tournament` : esc(confName(conf))) : gameTag(g, true) || 'Non-conference';
  // Always at least three set columns, so an upcoming match (no sets yet)
  // keeps the same rows as a finished one.
  const n = Math.max(3, g.homeLine?.length || 0, g.awayLine?.length || 0);
  const w = fin ? winnerOf(g) : null;
  const ranks = fin ? cache.ranksAt(g.week) : cache.ranks();
  const row = (t, line, other, R) => {
    const info = teamInfo(t), seed = seedOf(g, t), poll = showsRank(g.type) ? ranks[t] : null;
    const cls = fin ? (w === t ? 'win' : w ? 'loss' : '') : '';
    const cell = i => {
      if (!fin || !line || i >= line.length || line[i] === null) return '<span class="sc-q"></span>';
      return `<span class="sc-q${line[i] > (other?.[i] ?? -1) ? ' won' : ''}">${line[i]}</span>`;
    };
    return `<div class="sc-row ${cls}" style="--n:${n}">
      <a class="sc-logo" href="${t ? teamHref(t) : '#'}" title="${esc(t || '')}">${logoImg(info, 30)}</a>
      <span class="sc-who"><span class="sc-name">${poll ? `<span class="sc-rk" title="Poll ranking">${poll}</span>` : ''}${seed ? `<span class="sc-seed" title="Seed">${seed}</span>` : ''}<a class="team-link" href="${t ? teamHref(t) : '#'}">${esc(t || 'TBD')}</a></span>${t && s.teams[t] ? `<span class="sc-rec">${recordLine(t, g)}</span>` : ''}</span>
      ${Array.from({ length: n }, (_, i) => cell(i)).join('')}
      <span class="sc-score">${fin ? R : ''}</span></div>`;
  };
  let right;
  if (fin) right = '<span class="sc-link">Box score</span>';
  else {
    const fav = favorite(s, g);
    right = `${fav ? `<span class="ga-fav" title="Win probability">${fav}</span>` : ''}${s.teams[g.home] && s.teams[g.away] ? `<button class="btn sm sc-sim" data-simgame="${g.id}" title="Simulate this match and save the result">Sim</button>` : ''}`;
  }
  return `<div class="game sc ${fin ? 'final' : 'upcoming'}${conf ? ' conf-game' : ''}" style="--cc:${esc(conf ? confColor(conf) : '#24103d')}" data-game="${g.id}" tabindex="0">
    <div class="sc-top">${conf ? `<a class="sc-conf" href="${confHref(conf)}" title="${esc(conf)}${g.type === 'conf' ? ' Tournament' : ' match'}">${confLogo(conf, 22)}</a>` : ''}<span class="sc-tag">${tag}</span><span class="sc-status">${fin ? esc(gameStatus(g)).toUpperCase() : esc(String(g.day || '')).toUpperCase()}</span></div>
    <div class="sc-body">${row(g.away, g.awayLine, g.homeLine, g.awayR)}${row(g.home, g.homeLine, g.awayLine, g.homeR)}</div>
    <div class="sc-foot"><span class="sc-where">${esc(where)}</span>${right}</div></div>`;
}

// A team's record through this match (it included, once played): overall,
// then in conference with the conference's short name.
function recordLine(t, g) {
  const s = S(), team = s.teams[t];
  cache._tg ||= {};
  const list = (cache._tg[t] ||= s.games.filter(x => isFinal(x) && (x.home === t || x.away === t)).sort((a, b) => a.week - b.week || a.order - b.order || a.id - b.id));
  const key = x => [x.week, x.order, x.id];
  const before = (a, b) => { const A = key(a), B = key(b); for (let k = 0; k < 3; k++) if (A[k] !== B[k]) return A[k] < B[k]; return false; };
  let w = 0, l = 0, cw = 0, cl = 0;
  for (const x of list) {
    if (x !== g && !before(x, g)) continue;
    const won = winnerOf(x) === t;
    won ? w++ : l++;
    if (x.type === 'regular' && x.confGame) won ? cw++ : cl++;
  }
  // The conference record once the team's conference play has begun (or
  // on a conference match), so September cards don't all read 0-0.
  const c = team?.conference, showConf = c && (cw + cl > 0 || (g.type === 'regular' && g.confGame));
  return `${w}-${l}${showConf ? ` · ${cw}-${cl} ${esc(confInfo(c).abbr || c)}` : ''}`;
}

// Each court's (or pair's) scoreline, as a box score prints it: "UCLA d.
// USC 6-4, 7-6(5)", from the winner's side (the owner's ask, Dec. 2026).
// Nothing for a result saved without them.
function scorelines(g) {
  if (!g.score) return '';
  const ab = t => esc(teamInfo(t)?.abbr || t);
  const rows = SLOTS.map(sl => {
    const e = slotEntry(g.score, sl);
    if (!e?.s?.length) return '';
    const w = e.u ? null : (x => (x.h > x.a ? g.home : g.away))(setsWon(e.s));
    const lead = w ?? (leader(e.s) === false ? g.away : g.home);
    const other = lead === g.home ? g.away : g.home;
    const who = w ? `<b>${ab(w)}</b> d. ${ab(other)}` : `${ab(lead)} vs ${ab(other)}`;
    return `<tr${e.u ? ' class="unf"' : ''}><th title="${esc(sl.name)}">${esc(sl.key)}</th><td class="sl-who">${who}</td><td class="sl-sets">${esc(lineText(e, w ? w === g.home : null))}${e.u ? ' <span class="muted">unf.</span>' : ''}</td></tr>`;
  }).join('');
  return rows ? `<div class="bx-sec"><div class="bx-lbl">Scores</div><table class="bx-sl"><tbody>${rows}</tbody></table></div>` : '';
}

// The read-only box score for a played game; "Edit score" opens the editor.
function boxScore(g) {
  const s = S();
  const n = Math.max(g.homeLine.length, g.awayLine.length), w = winnerOf(g);
  const cell = (arr, i) => (i < arr.length ? (arr[i] === null ? '' : arr[i]) : '');
  const row = (t, arr, R, H, E) => `<tr class="${w === t ? 'win' : ''}"><th><span class="bx-chip" style="${teamBlock(t)}">${esc(teamInfo(t)?.abbr || t)}</span></th>${Array.from({ length: n }, (_, i) => `<td>${cell(arr, i)}</td>`).join('')}<td class="bx-r">${R}</td><td>${H ?? ''}</td><td>${E ?? ''}</td></tr>`;
  const v = gameVenue(s, g);
  const kind = g.tourney ? g.label : g.type === 'regular' ? (g.confGame ? `${s.teams[g.home]?.conference || 'Conference'} match` : 'Non-conference match') : (g.label || '').split(' · ')[0];
  const key = g.series || (g.type === 'mcws' && /^F\d/.test(g.node || '') ? `${g.event}-finals` : null);
  const set = key ? s.games.filter(x => (x.series || (x.type === 'mcws' && /^F\d/.test(x.node || '') ? `${x.event}-finals` : null)) === key).sort((a, b) => a.week - b.week || a.order - b.order || a.id - b.id) : [];
  const chip = x => {
    const cur = x === g ? ' cur' : '';
    if (!isFinal(x)) return `<span class="bx-sg${cur}"><b>${esc(x.day)}</b><span>Not played</span></span>`;
    const xw = winnerOf(x), xi = Math.max(x.homeLine.length, x.awayLine.length);
    return `<button class="bx-sg${cur}" data-sg="${x.id}"><b>${esc(x.day)}</b><span>${esc(teamInfo(xw)?.abbr || xw)} ${Math.max(x.homeR, x.awayR)}-${Math.min(x.homeR, x.awayR)}</span></button>`;
  };
  return `<div class="bx">${gameTop(s, g, true)}
    <div class="bx-teams">${teamRow(g, g.away, g.awayR, { big: true })}${teamRow(g, g.home, g.homeR, { big: true })}</div>
    <div class="bx-sec"><div class="table-wrap"><table class="bx-ls"><thead><tr><th></th>${Array.from({ length: n }, (_, i) => `<th title="${i ? `Singles ${i}` : 'The doubles point'}">${courtName(i)}</th>`).join('')}<th class="bx-r" title="Team points">Pts</th><th title="Singles sets won">Sets</th><th title="Games won">Gms</th></tr></thead>
      <tbody>${row(g.away, g.awayLine, g.awayR, g.awayH, g.awayE)}${row(g.home, g.homeLine, g.homeR, g.homeH, g.homeE)}</tbody></table></div></div>
    ${scorelines(g)}
    <div class="bx-sec bx-info">
      <div><span class="bx-lbl">Where</span><b>${esc(v.stadium || v.host || 'Neutral site')}</b>${v.city ? `<span>${esc(v.city)}</span>` : ''}</div>
      <div><span class="bx-lbl">When</span><b>${esc(DAY_NAMES[g.day] || g.day)} · ${esc(weekName(g.week, s))}</b>${kind ? `<span>${esc(kind)}</span>` : ''}</div>
      ${set.length > 1 ? `<div class="bx-wide"><span class="bx-lbl">Series</span><div class="bx-series">${set.map(chip).join('')}</div></div>` : ''}
    </div>
    <div class="bx-foot"><button class="btn" id="bx-sim" title="Simulate this match again and save the new result">🎲 Re-simulate</button><button class="btn" id="bx-clear">Clear result</button><span class="spacer"></span><button class="btn primary" id="bx-edit">Edit score</button></div></div>`;
}

// ---------- series tally ----------
// Weekend series (and the Final Four Championship Series): where it stands after
// this game, or going into it if it hasn't been played.
function seriesKey(g) {
  if (g.series) return g.series;
  if (g.type === 'mcws' && /^F\d/.test(g.node || '')) return `${g.event}-finals`;
  return null;
}
export function seriesStatus(g, maxChars = 31) {
  const key = seriesKey(g);
  if (!key) return '';
  const s = S();
  cache._series ||= {};
  const all = (cache._series[key] ||= s.games.filter(x => seriesKey(x) === key).sort((a, b) => a.order - b.order || a.id - b.id));
  const bestOf = g.bestOf || (g.type === 'mcws' && /^F\d/.test(g.node || '') ? 3 : null);
  if (all.length < 2 && !bestOf) return '';
  const idx = all.indexOf(g);
  const fin = isFinal(g);
  const upto = all.slice(0, fin ? idx + 1 : idx).filter(isFinal);
  const wins = {};
  for (const x of upto) { const w = winnerOf(x); wins[w] = (wins[w] || 0) + 1; }
  const wa = wins[g.home] || 0, wb = wins[g.away] || 0;
  const leader = wa > wb ? g.home : g.away, hi = Math.max(wa, wb), lo = Math.min(wa, wb);
  // Full school name when the sentence fits the corner; the abbreviation when it doesn't.
  const fits = t => `${t} leads series 10-10`.length <= maxChars;
  const name = t => (fits(t) ? `<span class="tn-full">${esc(t)}</span><span class="tn-abbr">${esc(teamInfo(t)?.abbr || t)}</span>` : esc(teamInfo(t)?.abbr || t));
  // Weekend and midweek sets play every game; best-of-three series stop at two wins.
  const total = bestOf || all.length;
  const left = total - upto.length;
  const clinched = bestOf ? hi > bestOf / 2 : hi > lo + left;
  const over = bestOf ? clinched : left === 0;
  let text;
  if (!upto.length) text = bestOf ? 'Best of 3' : `Match 1 of ${total}`;
  else if (wa === wb) text = over ? `Series split ${wa}-${wb}` : `Series tied ${wa}-${wb}`;
  else if (clinched) text = `${name(leader)} wins series ${hi}-${lo}`;
  else text = `${name(leader)} leads series ${hi}-${lo}`;
  const prefix = !fin && upto.length ? `Match ${idx + 1} · ` : '';
  const plain = (prefix + text.replace(/<span class="tn-full">([^<]*)<\/span><span class="tn-abbr">[^<]*<\/span>/g, '$1')).replace(/<[^>]+>/g, '');
  return `<span class="series-text" title="${esc(plain)}">${prefix}${text}</span>`;
}

export function bindGameCards(root = app) {
  $$('[data-simgame]', root).forEach(b => (b.onclick = e => {
    e.stopPropagation();
    const g = S().games.find(x => x.id === Number(b.dataset.simgame));
    if (!g || isFinal(g)) return;
    applyResult(g, simResult(S(), g));
    toast(resultText(g));
    changed();
  }));
  $$('.game[data-game], .bgame[data-game]', root).forEach(el => {
    el.onclick = e => { if (!e.target.closest('a, button')) openGame(Number(el.dataset.game)); };
    el.onkeydown = e => { if (e.key === 'Enter') openGame(Number(el.dataset.game)); };
  });
}

// ---------- game editor ----------

// A played game opens as a box score; an unplayed one (or a new one) opens
// the editor.
export function openGame(id, { isNew = false, edit = false } = {}) {
  const s = S(), g = s.games.find(x => x.id === id);
  if (!g) return;
  if (isNew || edit || !isFinal(g)) return editGame(id, { isNew });
  modal.innerHTML = boxScore(g);
  modal.classList.add('bx-modal');
  $$('[data-x]', modal).forEach(b => (b.onclick = () => modal.close()));
  modal.onclose = () => { modal.classList.remove('bx-modal'); ctx.render(); };
  $('#bx-edit', modal).onclick = () => { modal.classList.remove('bx-modal'); editGame(id); };
  $$('[data-sg]', modal).forEach(b => (b.onclick = () => openGame(Number(b.dataset.sg))));
  $('#bx-sim', modal).onclick = () => {
    if (!confirm('Simulate this match again? The new result replaces this one.')) return;
    applyResult(g, simResult(s, g)); toast(resultText(g)); changed();
    openGame(id);
  };
  $('#bx-clear', modal).onclick = () => { clearResult(g); modal.close(); changed(); toast('Result cleared.'); };
  if (!modal.open) modal.showModal();
  $('#bx-edit', modal).focus();
}

function editGame(id, { isNew = false } = {}) {
  const s = S(), g = s.games.find(x => x.id === id);
  if (!g) return;
  let source = g.source;
  // Kills and errors that came from a simulation or an estimate (not typed
  // in) are cleared when the set scores change, so they get estimated again.
  let autoHE = g.source === 'sim' || !!g.heEstimated;
  // Seven courts: the doubles point, then singles 1 to 6; 1 for the court's
  // winner, 0 for its loser, blank for a court stopped once the dual was won.
  const n = COURTS;
  const regular = g.type === 'regular';
  const cellVal = (arr, i) => (isFinal(g) && i < arr.length ? (arr[i] === null ? '' : arr[i]) : '');

  modal.innerHTML = `
    <div class="modal-head"><h2>${esc(g.label || `${weekName(g.week, s)} · ${DAY_NAMES[g.day] || g.day}`)}</h2>${isFinal(g) ? '<button class="btn sm ghost" id="m-back">‹ Box score</button>' : ''}<button class="btn ghost" data-x>✕</button></div>
    <div class="modal-body stack">
      ${(v => v.stadium || v.city ? `<div class="small muted venue-line">${esc([v.stadium, v.city].filter(Boolean).join(' · '))}</div>` : '')(gameVenue(s, g))}
      ${regular ? `<div class="row">
        <label class="field" style="flex:1;min-width:140px">Away <select id="m-away">${teamOptions(g.away)}</select></label>
        <label class="field" style="flex:1;min-width:140px">Home <select id="m-home">${teamOptions(g.home)}</select></label>
        <label class="field" style="width:64px">Week <input type="number" id="m-week" min="1" max="${regWeeksOf(s)}" value="${g.week}"></label>
        <label class="field" style="width:84px">Day <select id="m-day">${DAYS.map(d => `<option ${d === g.day ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
      </div>
      <div class="row"><label class="check"><input type="checkbox" id="m-neutral" ${g.neutral ? 'checked' : ''}> Neutral site</label>
        <label class="check"><input type="checkbox" id="m-conf" ${g.confGame ? 'checked' : ''}> Conference match</label></div>` : ''}
      <div class="table-wrap"><div class="lsgrid" id="m-grid"></div></div>
      <div class="sl-edit"><div class="small muted">Set scores (optional): the games each player or pair won in each set, one box each (Tab goes down, then on to the next set). After a tiebreak, put the loser\x27s points in brackets in the 6\x27s box, like <b>6(5)</b>; tick <b>unf.</b> for a match stopped once the dual was won. A finished match fills its column above.</div><div class="slc-wrap" id="m-lines"></div></div>
      <div class="row"><button class="btn sm" id="m-est" title="Fill sets and games from the courts">🎾 Estimate</button>
        <span class="small muted">For each court enter 1 for its winner and 0 for its loser: the doubles point (D), then singles 1 to 6. The first team to four points wins; leave the courts stopped after that blank. Sets and games left blank are estimated when you save.</span></div>
      <div id="m-preview"></div>
    </div>
    <div class="modal-foot">
      <button class="btn" id="m-sim">🎲 Simulate</button>
      ${isFinal(g) ? '<button class="btn" id="m-clear">Clear result</button>' : ''}
      ${regular ? '<button class="btn danger" id="m-del">Delete match</button>' : ''}
      <span class="spacer"></span>
      <button class="btn" data-x>Cancel</button>
      <button class="btn primary" id="m-save">Save final</button>
    </div>`;

  const cur = () => ({
    home: regular ? $('#m-home', modal).value : g.home,
    away: regular ? $('#m-away', modal).value : g.away,
    neutral: regular ? $('#m-neutral', modal).checked : g.neutral,
  });

  // Set score grid. Values are kept across redraws (adding sets).
  const values = { away: g.awayLine.map((_, i) => cellVal(g.awayLine, i)), home: g.homeLine.map((_, i) => cellVal(g.homeLine, i)), awayH: g.awayH ?? '', awayE: g.awayE ?? '', homeH: g.homeH ?? '', homeE: g.homeE ?? '' };
  const readGrid = () => {
    $$('input[data-inn]', modal).forEach(i => { values[i.dataset.side][Number(i.dataset.inn)] = i.value; });
    for (const k of ['awayH', 'awayE', 'homeH', 'homeE']) { const el = $(`#m-${k}`, modal); if (el) values[k] = el.value; }
  };
  const drawGrid = () => {
    const t = cur();
    const cols = `minmax(110px,1fr) repeat(${n}, 34px) 40px 38px 38px`;
    let h = `<div class="lsrow head" style="grid-template-columns:${cols}"><div></div>${Array.from({ length: n }, (_, i) => `<div>${courtName(i)}</div>`).join('')}<div>Pts</div><div>Sets</div><div>Gms</div></div>`;
    for (const side of ['away', 'home']) {
      h += `<div class="lsrow" style="grid-template-columns:${cols}"><div class="team-cell">${team(t[side], { link: false, rank: false })}</div>
        ${Array.from({ length: n }, (_, i) => `<input type="text" inputmode="numeric" maxlength="2" autocomplete="off" data-side="${side}" data-inn="${i}" value="${esc(values[side][i] ?? '')}" aria-label="${side} ${courtName(i)}">`).join('')}
        <div class="tot" id="m-${side}-R"></div>
        <input type="text" inputmode="numeric" maxlength="2" id="m-${side}H" value="${esc(values[side + 'H'])}" aria-label="${side} singles sets won">
        <input type="text" inputmode="numeric" maxlength="3" id="m-${side}E" value="${esc(values[side + 'E'])}" aria-label="${side} games won"></div>`;
    }
    $('#m-grid', modal).innerHTML = h;
    $$('#m-grid input', modal).forEach(i => (i.oninput = () => {
      source = 'manual';
      if (i.dataset.inn != null) {
        if (autoHE) { autoHE = false; for (const k of ['awayH', 'awayE', 'homeH', 'homeE']) { values[k] = ''; $(`#m-${k}`, modal).value = ''; } }
      } else autoHE = false;
      readGrid(); totals();
    }));
    for (const k of ['awayH', 'awayE', 'homeH', 'homeE']) $(`#m-${k}`, modal).placeholder = 'auto';
    // Tab follows the match: away set 1, home set 1, away set 2, … then kills
    // and errors. Shift+Tab goes back. Each box's number is selected so typing replaces it.
    const order = [];
    for (let i = 0; i < n; i++) order.push($(`input[data-side="away"][data-inn="${i}"]`, modal), $(`input[data-side="home"][data-inn="${i}"]`, modal));
    order.push($('#m-awayH', modal), $('#m-awayE', modal), $('#m-homeH', modal), $('#m-homeE', modal));
    order.forEach((el, idx) => {
      el.onfocus = () => el.select();
      el.onkeydown = e => {
        if (e.key !== 'Tab') return;
        const next = order[idx + (e.shiftKey ? -1 : 1)];
        if (!next) return; // leave the grid normally at either end
        e.preventDefault();
        next.focus();
      };
    });
    totals();
  };
  // Sets won so far, from the set scores typed in.
  const totals = () => {
    let a = 0, h = 0;
    for (let i = 0; i < n; i++) { const x = Number(values.away[i]), y = Number(values.home[i]); if (values.away[i] !== '' && values.home[i] !== '' && x !== y && values.away[i] != null && values.home[i] != null) x > y ? a++ : h++; } // team points
    $('#m-away-R', modal).textContent = a; $('#m-home-R', modal).textContent = h;
  };
  const refresh = () => {
    const t = cur(), prev = $('#m-preview', modal);
    if (t.home && t.away && s.teams[t.home] && s.teams[t.away] && t.home !== t.away) {
      const wp = winProbability(s.teams[t.home], s.teams[t.away], { ...g, home: t.home, away: t.away, neutral: t.neutral }, { volatility: s.settings.volatility });
      const ch = c => s.teams[c]?.color || '#999';
      prev.innerHTML = `<div class="small muted" style="margin-bottom:4px">Before the match: ${esc(t.home)} wins ${Math.round(wp * 100)}%, ${esc(t.away)} ${Math.round((1 - wp) * 100)}% · OVR ${ovr(s.teams[t.away])} vs ${ovr(s.teams[t.home])}</div>
        <div class="wpbar"><div style="width:${(1 - wp) * 100}%;background:${esc(ch(t.away))}"></div><div style="width:${wp * 100}%;background:${esc(ch(t.home))}"></div></div>`;
    } else prev.innerHTML = '';
  };
  drawGrid(); refresh();

  // Set scores, a box per player or pair per set (the owner's ask, Dec.
  // 2026): `cells[i]` keeps what's typed for court box i ({ a: [...], h:
  // [...], u }); `lineVal[i]` is the same as a scoreline, away first
  // ("6-4, 6-7(5) unf"), for `parseLine`. A finished match sets its column
  // above. Kept on the game as `g.score` (js/scoreline.js).
  const setsOf = sl => (sl.sub != null ? 1 : 3);
  const cellsFrom = (e, sl) => {
    const c = { a: Array(setsOf(sl)).fill(''), h: Array(setsOf(sl)).fill(''), u: !!e?.u };
    (e?.s || []).forEach(([h, a, tb], k) => {
      if (k >= c.a.length) return;
      const lo = tb != null ? (h < a ? 'h' : 'a') : null;
      c.a[k] = `${a}${lo === 'a' ? `(${tb})` : ''}`; c.h[k] = `${h}${lo === 'h' ? `(${tb})` : ''}`;
    });
    return c;
  };
  const cells = SLOTS.map(sl => cellsFrom(isFinal(g) ? slotEntry(g.score, sl) : null, sl));
  const BOX = /^(\d{1,2})(?:\((\d{1,2})\))?$/;
  const lineOf = c => {
    const toks = [];
    c.a.forEach((av, k) => {
      const x = String(av).trim(), y = String(c.h[k]).trim();
      if (!x && !y) return;
      const mx = BOX.exec(x), my = BOX.exec(y);
      if (!mx || !my) { toks.push(`${x || '?'}-${y || '?'}`); return; }
      const tb = mx[2] ?? my[2];
      toks.push(`${mx[1]}-${my[1]}${tb != null ? `(${tb})` : ''}`);
    });
    return toks.length ? toks.join(', ') + (c.u ? ' unf' : '') : '';
  };
  const lineVal = cells.map(lineOf);
  // A box's entry ({ s, u } in home-away order) and winner, or an error.
  const readSlot = i => {
    const p = parseLine(lineVal[i]);
    if (!p) return null;
    if (p.error) return { error: p.error };
    const s2 = toHomeAway(p.sets, false), c = checkEntry(SLOTS[i], s2, p.u);
    if (c.error) return { error: c.error };
    return { entry: p.u ? { s: s2, u: true } : { s: s2 }, winner: c.winner };
  };
  // The column a box (or the three doubles boxes together) decides.
  const columnFrom = i => {
    const sl = SLOTS[i];
    if (sl.sub == null) {
      const r2 = readSlot(i);
      if (!r2 || r2.error) return null;
      return { court: sl.court, ...lineCells(sl, r2) };
    }
    const ds = SLOTS.map((x, j) => (x.court === sl.court && x.sub != null ? readSlot(j) : undefined)).filter(x => x !== undefined);
    if (ds.some(x => !x || x.error)) return null;
    const hw = ds.filter(x => x.winner === 'home').length, aw = ds.filter(x => x.winner === 'away').length;
    if (Math.max(hw, aw) !== 2) return null;
    return { court: sl.court, home: hw > aw ? 1 : 0, away: aw > hw ? 1 : 0 };
  };
  // A box's column: sets won (beach) or 1 and 0 (tennis); blank unfinished.
  const lineCells = (sl, r2) => {
    if (r2.winner == null) return { home: null, away: null };
    if (SETS_IN_LINE) { const w = setsWon(r2.entry.s); return { home: w.h, away: w.a }; }
    return { home: r2.winner === 'home' ? 1 : 0, away: r2.winner === 'away' ? 1 : 0 };
  };
  const drawLines = () => {
    const t = cur();
    $('#m-lines', modal).innerHTML = SLOTS.map((sl, i) => {
      const c = cells[i], k = setsOf(sl);
      // Column by column, so Tab goes down (away, then home) and then up and
      // to the next set, as in the other score boxes (the owner's ask, Dec. 2026).
      const box = (side, j) => `<input type="text" autocomplete="off" maxlength="5" data-slot="${i}" data-side="${side}" data-set="${j}" value="${esc(c[side][j])}" aria-label="${esc(sl.name)} ${side === 'a' ? 'away' : 'home'} set ${j + 1}">`;
      const logo = n => `<span class="slc-t" title="${esc(n || '')}">${logoImg(teamInfo(n), 22)}</span>`;
      const cols = Array.from({ length: k }, (_, j) => `<span class="slc-n">${k > 1 ? j + 1 : 'Set'}</span>${box('a', j)}${box('h', j)}`).join('');
      return `<div class="slc" data-slot="${i}" style="--sets:${k}">
        <div class="slc-grid"><b class="slc-n" title="${esc(sl.name)}">${esc(sl.key)}</b>${logo(t.away)}${logo(t.home)}${cols}</div>
        <label class="slc-u"><input type="checkbox" data-slot="${i}" data-unf${c.u ? ' checked' : ''}> unf.</label>
      </div>`;
    }).join('');
    const update = i => {
      lineVal[i] = lineOf(cells[i]); source = 'manual';
      const col = columnFrom(i);
      if (col) { readGrid(); values.home[col.court] = col.home ?? ''; values.away[col.court] = col.away ?? ''; drawGrid(); }
    };
    // A court's red outline waits until the cursor leaves it, so a set
    // half typed in isn't flagged.
    const flag = i => {
      const box = $(`.slc[data-slot="${i}"]`, modal), r2 = readSlot(i);
      box.classList.toggle('bad', !!r2?.error); box.title = r2?.error || '';
    };
    $$('#m-lines input[data-set]', modal).forEach(inp => (inp.oninput = () => {
      const i = Number(inp.dataset.slot);
      cells[i][inp.dataset.side][Number(inp.dataset.set)] = inp.value;
      update(i);
      if (!readSlot(i)?.error) flag(i);
    }));
    $$('#m-lines input[data-unf]', modal).forEach(inp => (inp.onchange = () => {
      const i = Number(inp.dataset.slot);
      cells[i].u = inp.checked; update(i); flag(i);
    }));
    $$('#m-lines .slc', modal).forEach(box => box.addEventListener('focusout', e => {
      if (!box.contains(e.relatedTarget)) flag(Number(box.dataset.slot));
    }));
  };
  drawLines();

  if (regular) {
    const onTeams = () => {
      const t = cur();
      if (t.home && t.away && s.teams[t.home] && s.teams[t.away]) $('#m-conf', modal).checked = sameConf(s.teams, t.home, t.away);
      drawGrid(); refresh();
    };
    $('#m-home', modal).onchange = onTeams; $('#m-away', modal).onchange = onTeams;
    $('#m-neutral', modal).onchange = refresh;
  }
  $$('[data-x]', modal).forEach(b => (b.onclick = () => modal.close()));
  if ($('#m-back', modal)) $('#m-back', modal).onclick = () => openGame(g.id);
  modal.onclose = () => {
    if (isNew && !isFinal(g) && (!g.home || !g.away)) deleteGame(s, g.id);
    ctx.render();
  };

  $('#m-sim', modal).onclick = () => {
    const t = cur();
    if (!t.home || !t.away || t.home === t.away) return toast('Pick two different teams first.', true);
    const res = simResult(s, { ...g, ...t });
    values.away = res.awayLine.map(v => (v === null ? '' : v));
    values.home = res.homeLine.map(v => (v === null ? '' : v));
    Object.assign(values, { awayH: res.away.H, awayE: res.away.E, homeH: res.home.H, homeE: res.home.E });
    source = 'sim'; autoHE = true;
    SLOTS.forEach((sl, i) => { cells[i] = cellsFrom(slotEntry(res.score, sl), sl); lineVal[i] = lineOf(cells[i]); });
    drawLines();
    drawGrid(); refresh();
  };
  if ($('#m-clear', modal)) $('#m-clear', modal).onclick = () => { clearResult(g); modal.close(); changed(); toast('Result cleared.'); };
  if ($('#m-del', modal)) $('#m-del', modal).onclick = () => {
    if (!confirm('Delete this match from the schedule?')) return;
    deleteGame(s, g.id); isNew = false; modal.close(); changed();
  };

  const num = v => /^\d+$/.test(String(v).trim());
  // Check the grid; returns the line scores, or shows what's wrong.
  const readLines = () => {
    readGrid();
    const t = cur();
    if (!t.home || !t.away) return toast('Pick both teams.', true);
    if (t.home === t.away) return toast("A team can't play itself.", true);
    // Each court: 1 for the winner and 0 for the loser, or both blank for a
    // court stopped once the dual was decided. The doubles point is always
    // decided; the winner has exactly four points.
    const blank = v => v == null || String(v).trim() === '';
    const away = values.away.slice(0, n), home = values.home.slice(0, n);
    while (away.length < n) away.push(''); while (home.length < n) home.push('');
    for (const k of ['awayH', 'awayE', 'homeH', 'homeE']) if (values[k] !== '' && !num(values[k])) return toast('Sets and games must be whole numbers.', true);
    const awayLine = [], homeLine = [];
    let hr = 0, ar = 0;
    for (let i = 0; i < n; i++) {
      if (blank(home[i]) && blank(away[i])) {
        if (i === 0) return toast('Enter the doubles point (D): 1 for the team that won it, 0 for the other.', true);
        homeLine.push(null); awayLine.push(null); continue;
      }
      const x = Number(home[i]), y = Number(away[i]);
      if (!num(home[i]) || !num(away[i]) || x + y !== 1 || Math.max(x, y) !== 1) return toast(`${courtName(i)}: enter 1 for the court's winner and 0 for its loser (or leave both blank if it stopped unfinished).`, true);
      homeLine.push(x); awayLine.push(y);
      x ? hr++ : ar++;
    }
    if (Math.max(hr, ar) !== POINTS_TO_WIN) return toast(`The winner has exactly ${POINTS_TO_WIN} points (now ${hr}-${ar}). Leave the courts stopped after the clinch blank.`, true);
    return { t, homeLine, awayLine, hr, ar };
  };
  // Fill kills and errors from the set scores: all four, or only the blank ones.
  const fillHE = (L, onlyBlank) => {
    const e = estimateHE(s, { ...g, ...L.t }, L.homeLine, L.awayLine);
    const est = { awayH: e.away.H, awayE: e.away.E, homeH: e.home.H, homeE: e.home.E };
    let filled = 0;
    for (const k of Object.keys(est)) if (!onlyBlank || values[k] === '') { values[k] = est[k]; filled++; }
    return filled;
  };
  $('#m-est', modal).onclick = () => {
    const L = readLines(); if (!L) return;
    fillHE(L, false); autoHE = true; drawGrid();
    toast('Sets and games estimated. Change any of them before saving.');
  };

  $('#m-save', modal).onclick = () => {
    const L = readLines(); if (!L) return;
    const { t, homeLine, awayLine, hr, ar } = L;
    // The scorelines typed in: each must parse and agree with its column.
    const entries = [];
    for (let i = 0; i < SLOTS.length; i++) {
      const r2 = readSlot(i), sl = SLOTS[i];
      if (r2?.error) return toast(`${sl.name}: ${r2.error}.`, true);
      entries.push(r2 ? r2.entry : null);
      if (!r2) continue;
      const col = columnFrom(i), hv = homeLine[sl.court], av = awayLine[sl.court];
      if (col && ((col.home ?? null) !== (hv ?? null) || (col.away ?? null) !== (av ?? null))) return toast(`${sl.name}: the score doesn't match the ${sl.court === 0 && sl.sub != null ? 'doubles point' : 'column'} above.`, true);
    }
    if (entries.every(Boolean)) Object.assign(values, Object.fromEntries(Object.entries(totalsFrom(entries)).map(([k, x]) => [k, String(x)])));
    const score = toScore(entries);
    const nEst = source !== 'sim' ? fillHE(L, true) : 0, estimated = nEst > 0;
    if (regular) {
      g.home = t.home; g.away = t.away; g.neutral = t.neutral; g.confGame = $('#m-conf', modal).checked;
      g.week = Math.max(1, Math.min(regWeeksOf(s), Number($('#m-week', modal).value) || g.week));
      // Keep the match's place in the day (a tournament's order) unless it
      // moved to another day.
      const day = $('#m-day', modal).value;
      if (day !== g.day) { g.day = day; g.order = DAY_ORDER[day]; }
    }
    applyResult(g, {
      homeLine, awayLine,
      home: { R: hr, H: Number(values.homeH || 0), E: Number(values.homeE || 0) },
      away: { R: ar, H: Number(values.awayH || 0), E: Number(values.awayE || 0) },
      score,
    }, source === 'sim' ? 'sim' : 'manual');
    if (nEst === 4 || (autoHE && source !== 'sim')) g.heEstimated = true; else delete g.heEstimated;
    isNew = false; modal.close(); changed(); toast(estimated ? 'Result saved. Blank sets and games were estimated from the courts.' : 'Result saved.');
  };
  if (!modal.open) modal.showModal();
}

// ---------- compact bracket cards (team, R, H, E) ----------

// Poll rankings show on regular-season and conference tournament games; NCAA
// games show each team's regional seed.
const showsRank = type => type !== 'regional' && type !== 'super' && type !== 'mcws';
// A winner's row in a bracket card: a gradient in the team's color, with
// black or white text, whichever reads better on that color.
function winTint(t) {
  const c = teamInfo(t)?.color;
  if (!/^#[0-9a-f]{6}$/i.test(c || '')) return '';
  const fg = readableOn(c);
  const end = fg === '#ffffff' ? `color-mix(in srgb, ${c} 62%, #000)` : `color-mix(in srgb, ${c} 70%, #fff)`;
  return ` style="--tint:${esc(c)};--tint-end:${end};--tint-fg:${fg}"`;
}
// `top` puts that team on the top row: brackets list the teams in bracket
// order (the slot each came from), not away over home (the owner's rule,
// Nov. 2026). Schedules and box scores keep away over home.
export function compactCard(g, seedFn = () => null, { top = null } = {}) {
  const s = S();
  const fin = isFinal(g);
  const w = fin ? winnerOf(g) : null;
  const inn = Math.max(g.homeLine.length, g.awayLine.length);
  const row = (t, R, H, E) => `<div class="bg-row ${fin ? (w === t ? 'winner win-tint' : 'loser') : ''}"${fin && w === t ? winTint(t) : ''}>
      <span class="bg-team">${team(t, { seed: seedFn(t), size: 16, rank: showsRank(g.type), ranks: fin ? cache.ranksAt(g.week) : null })}</span>
      <span class="bg-n bg-r">${fin ? R : ''}</span></div>`;
  let status = '';
  if (fin) status = `<span class="badge final">Final</span>`;
  else if (s.teams[g.home] && s.teams[g.away]) {
    const wp = winProbability(s.teams[g.home], s.teams[g.away], g, { volatility: s.settings.volatility });
    const fav = wp >= 0.5 ? g.home : g.away;
    status = `<span class="muted">${esc(s.teams[fav].abbr)} ${Math.round(Math.max(wp, 1 - wp) * 100)}%</span><button class="btn sm bg-sim" data-simgame="${g.id}" title="Simulate this match and save the result" aria-label="Simulate this match">🎲</button>`;
  }
  const label = g.label ? g.label.split(' · ').slice(-1)[0] : '';
  return `<div class="bgame" data-game="${g.id}" tabindex="0" title="Click for the set scores">
    <div class="bg-row bg-head"><span class="bg-label">${esc(label)}</span><span class="bg-status">${status}</span></div>
    ${top === g.home
      ? row(g.home, g.homeR, g.homeH, g.homeE) + row(g.away, g.awayR, g.awayH, g.awayE)
      : row(g.away, g.awayR, g.awayH, g.awayE) + row(g.home, g.homeR, g.homeH, g.homeE)}</div>`;
}
export function placeholderCard(label, teams, seedFn = () => null, { faded = false, note = '', ranks = true } = {}) {
  const row = t => {
    let inner;
    if (t === 'BYE') inner = '<span class="muted">Bye</span>';
    else if (t && typeof t === 'object') inner = `<span class="muted slot-ref">${esc(t.text)}</span>`;
    else if (t) inner = team(t, { seed: seedFn(t), size: 16, rank: ranks });
    else inner = '<span class="muted">TBD</span>';
    return `<div class="bg-row"><span class="bg-team">${inner}</span><span class="bg-n"></span></div>`;
  };
  return `<div class="bgame placeholder ${faded ? 'faded' : ''}">
    <div class="bg-row bg-head"><span class="bg-label">${esc(label)}</span><span class="bg-status muted">${esc(note)}</span></div>
    ${row(teams[0])}${row(teams[1])}</div>`;
}
