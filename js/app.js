// App shell: loading the dynasty, the top bar, and page routing.

import { loadLeague, saveLeague, currentSide } from './store.js?v=20261214170029';
import { loadLogoTable } from './logos.js?v=20261214170029';
import { loadFounding } from './founding.js?v=20261214170029';
import { newLeague, afterChange, migrateLeague } from './league.js?v=20261214170029';
import { ctx, app, cache, persist, esc, seasonLabel } from './ui.js?v=20261214170029';
import { renderHome, renderSchedule, renderStandings, renderRankings, renderPostseason, resetSeasonUi } from './views-season.js?v=20261214170029';
import { renderRecords } from './views-records.js?v=20261214170029';
import { renderTeams, renderTeamPage, renderConferences, renderConferencePage, renderHistory, renderSettings, renderOffseason, renderCoaches, renderCoachPage } from './views-league.js?v=20261214170029';

const VIEWS = { home: 'Home', schedule: 'Schedule', standings: 'Standings', rankings: 'Rankings', postseason: 'Postseason', offseason: 'Offseason', teams: 'Teams', coaches: 'Coaches', conferences: 'Conferences', history: 'History', records: 'Records', settings: 'Settings' };
const SUBVIEWS = { team: 'teams', conference: 'conferences', coach: 'coaches' };
const RENDER = {
  home: renderHome, schedule: renderSchedule, standings: renderStandings, rankings: renderRankings, postseason: () => renderPostseason(routeArg()),
  offseason: renderOffseason, teams: renderTeams, coaches: renderCoaches, conferences: renderConferences, history: renderHistory, records: renderRecords, settings: renderSettings,
  team: () => renderTeamPage(routeArg()), coach: () => renderCoachPage(routeArg()), conference: () => renderConferencePage(routeArg()),
};

function currentView() { const v = location.hash.replace(/^#\/?/, '').split('/')[0]; return VIEWS[v] || SUBVIEWS[v] ? v : 'home'; }
function routeArg() { return decodeURIComponent(location.hash.replace(/^#\/?/, '').split('/').slice(1).join('/')); }

function renderChrome() {
  const L = ctx.league;
  document.getElementById('league-name').textContent = L.name.replace(/^NWCAA\s+/i, ''); // the NWCAA wordmark comes first
  // One dynasty: every NWCAA sport is a women's sport, so there is no switch.
  const side = 'women';
  const sw = document.getElementById('side-switch');
  sw.hidden = true; sw.innerHTML = '';
  document.body.dataset.side = side;
  document.title = L.name;
  const v = currentView();
  const offOpen = L.seasons[L.currentYear].phase === 'complete';
  document.getElementById('nav').innerHTML = Object.entries(VIEWS).filter(([k]) => k !== 'offseason' || offOpen || v === 'offseason').map(([k, label]) => `<a href="#/${k}" class="${k === v || SUBVIEWS[v] === k ? 'active' : ''}">${label}</a>`).join('');
  const years = Object.keys(L.seasons).map(Number).sort((a, b) => b - a);
  const picker = document.getElementById('season-picker');
  picker.innerHTML = `<select aria-label="Season">${years.map(y => `<option value="${y}" ${y === L.viewYear ? 'selected' : ''}>${seasonLabel(y)}${y === L.currentYear ? '' : ' (past)'}</option>`).join('')}</select>`;
  picker.querySelector('select').onchange = e => { L.viewYear = Number(e.target.value); resetSeasonUi(); persist(); render(); };
}

export function render() {
  cache.reset();
  renderChrome();
  try { RENDER[currentView()](); }
  catch (e) { console.error(e); app.innerHTML = `<div class="empty">Something went wrong drawing this page: ${esc(e.message)}</div>`; }
}

let lastView = null;
window.addEventListener('hashchange', () => { const v = currentView(); render(); if (v !== lastView) window.scrollTo(0, 0); lastView = v; });

async function boot() {
  ctx.render = render;
  const side = currentSide();
  // The commissioner's founding list from NWCAA Dynasty (js/founding.js),
  // before a new league is made or an unstarted one is checked against it.
  await loadFounding();
  let league = await loadLeague(side);
  if (!league || !league.seasons) {
    league = newLeague({ side });
    await saveLeague(league);
  }
  league.side = 'women';
  migrateLeague(league);
  if (league.migrated) { delete league.migrated; await saveLeague(league); }
  if (!league.seasons[league.viewYear]) league.viewYear = league.currentYear;
  ctx.league = league;
  afterChange(league.seasons[league.currentYear]);
  render();
  // Back from NWCAA Dynasty (its Membership page): read the founding list
  // again, and a dynasty whose first season hasn't started takes the changes.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || !ctx.league) return;
    await loadFounding();
    const L = ctx.league;
    migrateLeague(L);
    if (L.migrated) { delete L.migrated; await saveLeague(L); afterChange(L.seasons[L.currentYear]); render(); }
  });
  // Logos load in the background; redraw once they're in.
  loadLogoTable().then(() => render());
}

boot().catch(e => {
  console.error(e);
  app.innerHTML = `<div class="empty">The dynasty couldn't load: ${esc(e.message)}. Your saved league hasn't been changed. Try reloading the page.</div>`;
});
