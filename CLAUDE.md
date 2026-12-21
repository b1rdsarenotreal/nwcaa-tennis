# NWCAA Tennis

The tennis dynasty of the NWCAA (National Women's Collegiate Athletic
Association), the owner's alternate 2030 where women's athletic departments
formed their own association. One league (every NWCAA sport is women's):
the 75 founding schools with tennis in the nine conferences. There was no
AAU tennis app: it started as a copy of NWCAA Beach Volleyball (itself from
NWCAA Volleyball, Dec. 2026) and plays college dual matches; the NWCAA
Dynasty hub (nwcaa-dynasty) reads its save.

**It is not synced with NWCAA Beach Volleyball or the AAU apps.** Changes
here aren't ported there, or theirs here, unless the owner asks.

## NWCAA specifics

- One side: `league.side` is always 'women'; `js/store.js` has one save
  (IndexedDB `nwcaa-tennis`, key `nwcaa-tennis-league`). `league.sport` is
  'tennis' (the hub's tag and sport id).
- Starting teams (`js/data.js`): the founding list from the hub's
  `js/directory.js`, all nine conferences. Every rating is an estimate (no
  AAU source); only eight coaches and 14 home courts are filled in (the
  rest start open: hire on the Coaches page).
- The commissioner's founding-list changes (`js/founding.js`): the hub's
  Membership page keeps changes in IndexedDB `nwcaa-realignment`, key
  'directory'. `loadFounding` reads it at boot and whenever the tab
  comes back into view (never creating the database); `seedTeams`/`conferencesFor` put it on top of data.js (moves,
  looks, new schools at `NEW_SCHOOL_RATING`, schools out with no conference
  or no tennis). `alignmentId()` is `ALIGNMENT` plus its fingerprint,
  so an unstarted dynasty picks up later changes (`applyAlignment`; schools
  the list brought in and later deleted leave again, `league.foundingJoined`).
- Pick lists (`js/nwcaa-schools.js`): `NWCAA_SCHOOLS` (every founding school
  with its sports), `NWCAA_CONFERENCES`, `NWCAA_PROGRAMS` (arena and coach
  of each tennis school (from data.js's SITES and COACHES)). Realignment plans come from the hub
  (`nwcaa-realignment`, key 'plan'); a school joins if it plays tennis
  (its `sports`, here or in the plan's `info`).
- Brackets from the hub's editor: IndexedDB `nwcaa-brackets`
  (`js/custom-bracket.js` is a verbatim copy of the hub's `bracket-core.js`).
- The look: the hub's (plum `--board`, coral `--optic`, Big Shoulders
  Display, Barlow Condensed, Figtree, pill menu; the "NWCAA" section at the
  end of `css/styles.css`), the NWCAA wordmark `img/nwcaa-word.svg`.
  The national tournament is the "NWCAA National Tournament".
- "Logos from an AAU Dynasty backup" (Settings) still works: it reads the
  owner's AAU Dynasty file for logos.

## Tennis adaptations to keep in mind

- A dual (`js/sim.js`): the doubles point (three one-set doubles matches,
  the first team to win two takes it) and six singles matches, best of three
  sets with tiebreaks at 6-6; the first team to four points wins and the
  singles still on court stop (the order singles finish is random, three-
  setters later). Game fields keep the MCS names: `homeLine`/`awayLine` are
  the seven courts (`courtName`: D, S1 to S6), 1 for the winner, 0 for the
  loser, null for a stopped court; `homeR`/`awayR` team points; `homeH`/
  `awayH` singles sets won; `homeE`/`awayE` games won. A record's `rs`/`ra`
  are team points (shown as points).
- Scorelines (`js/scoreline.js`, the owner's ask, Dec. 2026): a dual keeps
  every court's set scores in `g.score` (`[{ d: [three doubles matches] },
  …six singles]`, each `{ s: [[home, away, tiebreak loser's points?]…], u }`,
  `u` for a match stopped once the dual was won). The simulator writes them;
  the score editor takes them in boxes (the owner's ask, Dec. 2026: a small
  scoreboard per court, the team logos down the side, a box per set, Tab
  going down a set and then up to the next, as in the other score boxes; a tiebreak's loser's points in brackets in the 6's box, "6(5)";
  an "unf." tick for a stopped match), a finished match filling its column;
  the box score prints
  them from the winner's side ("SC d. PRIN 6-2, 6-4"). Hand entries without
  them have no `g.score`; the hub ignores it.
- Ratings are stored as `off`, `pit`, `def` and shown as SNG (singles), DBL
  (doubles) and DEP (depth: how far the lineup falls from No. 1 to No. 6).
  OVR = 0.4/0.3/0.3.
- Score entry (`editGame` in `js/ui.js`): seven columns (D, S1–S6), 1/0 per
  court or both blank for a stopped court; the doubles point is required and
  the winner must have exactly four points. Sets and games are estimated when
  blank.
- Win chances: `winProbability`, a logistic fit (`WP_SLOPE`, `WP_HOME`).
- Season: spring. Week 1 is the week of the second Friday in January of the
  year after the season's year (`gameDate`; the hub's `START.janFri2`).
  `nonConf: 'mixed'` (invitationals or two-match series), then conference
  duals (everyone home and away, up to 18).
- National tournament: 32 teams in eight regionals of four at the top seed's
  courts, the winners to the finals (the "National Championships") at Taube
  Family Tennis Stadium, Stanford (`ncaa: { regionals: 8, perRegional: 4,
  wsSize: 8 }`).
- Records: the dual records are games won, singles sets won, sweeps and
  combined games (`js/views-records.js`; `js/records.js` keeps `homeE`).
- The AAU look (Nov. 2026, ported from AAU Field Hockey, built to match the
  owner's mockups): a two-row top bar (brand row, then the menu); scoreboard
  cards (`gameCard`: the conference's color bar and logo, a row per team with
  the points in each set and the final, the loser faded); standings with the conference
  list down the side (`st-*`), each conference in its colors (`confVars`,
  `confHead`; conference W-L, GB), All conferences compact, the last 5 (postseason
  included) opening the poll's match pop-up; the poll as a board (`pb-*`)
  beside movers, receiving votes and dropped out, under the No. 1 team's
  card; the team page header in the team's colors with title banners and a
  numbers strip (`teamHero`) and schedule boxes (`ts2-*`: one regular-season
  box, conference logo on conference matchs, a box per tournament, a venue
  column, the result opening the box score); Postseason → Full bracket
  (`renderBoard`). Now in the NWCAA colors and fonts (above); it was navy and gold, Oswald, Saira Condensed,
  Inter.
- On-screen text says "match", not "game".
- Match cards (`gameCard` in `js/ui.js`, design D, the owner's pick, Dec. 2026):
  a conference match's top strip is filled with the conference's color, its
  logo and "<Name> Conference"; any other match's strip is plain with the
  event. Square team logos, the poll rank, and under each name the record
  (`recordLine`: overall, then the conference record once conference play
  has begun). Set points with each set's winner darker and a modest sets-won
  number (the owner: the score line shouldn't outsize the rest); the status
  is just FINAL, however many sets.
- Invitationals: no team plays a match outside its event in the middle of
  it, away or at home (the owner's rule, Nov. 2026). In a three-team event
  the host sits out the middle day and rests; teams sitting out the first
  or last day may play a match elsewhere that day.
- Travel partners (`js/partners.js`, the owner's ask, Nov. 2026): in a
  conference of four or more, nearby schools travel as a pair (picked by
  distance, `autoPartners`; the commissioner can re-pair them or turn them
  off in Standings → Commissioner: `settings.partners[conf]`,
  `settings.partnersOff[conf]`). A pair visits a pair for a weekend: each
  visitor plays one host on the first day and the other on the second.
  Partners meet on their pair's open weekend (or a rivalry weekend); a
  school without a partner (the odd one out, or any the commissioner sets:
  `settings.partnerSolos[conf]`; every school's partner is a menu) plays
  both schools of a pair in a weekend, or one match against another school on
  its own. No team is away more than two conference weekends in a row, or
  home more than three (the owner's rule, Nov. 2026: hosts and the order of
  weekends are searched for it). A partner match can't share a weekend with
  a school on its own (three schools need three days).
  `partnerRounds` builds everyone-once, everyone-twice or in between (second
  meetings left out by whole weekends where it can), with hosts chosen so
  each team is home for half (one off at most when meetings aren't all
  doubled); when it can't (an 8-team single round robin, for one), the
  conference gets the plain round robin. `season.partnerConfs` lists the
  conferences scheduled in pairs.
  Partners carry from year to year (the owner's ask, Dec. 2026): building a
  schedule keeps the distance pairs it used (`keepPartners`,
  `settings.partnersKept[conf]`), and the next season reuses them while the
  same schools are left to pair; a school joining or leaving pairs the
  conference again. Renaming a school or conference carries its partners
  (`renamePartnerTeam`; `renameConference` moves the conference's settings).
- Conference home and away (`js/homeaway.js`, the owner's rule, Nov. 2026):
  no team plays more than two conference weekends in a row away (`MAX_AWAY`)
  or three at home (`MAX_HOME`); a week without a conference match ends a
  run. `generateSchedule` draws the season (`drawSchedule`), then
  `spreadConfHomes` trades hosts between a pair's two meetings, turns around
  triangles of single meetings or a single meeting (every team within one
  match or series of half), and trades two conference weeks when every team
  plays on the same days in both. A pair meeting twice keeps one at each
  school. Travel-partner conferences are left alone (they're built that
  way). A once-a-year pair swaps hosts from last year unless the rule needs
  otherwise.
- Seeds on screen in the national tournament (`shownSeed` in
  `js/postseason.js`, the owner's rule, Nov. 2026): every team keeps its
  regional seed all the way through, so a 1 seed is still a 1 at the finals,
  whatever regional it came from. National seeds (`shownNationalSeed`) show
  only where they're named (a regional's top seeds) and with no regionals.
- Regionals avoid first-round matchups between conference rivals
  (`avoidConferenceMatchups` in `js/postseason.js`, the owner's rule): after
  the serpentine, teams on one seed line trade regionals (lowest lines
  first), then, as a last resort, a team moves one seed line; the top line
  never moves. `pods(field, n, season)` applies it, so bracketology, the
  selection preview and the announced field agree. Bracketology and the
  preview show each regional's first-round matchups.
- Realignment from NWCAA Dynasty (`js/realign.js`, Nov. 2026): the hub's
  Realignment page leaves a plan in IndexedDB `nwcaa-realignment` (read
  when the app loads or comes back into view, never created here); the
  Offseason page shows it (`realignBanner`) with a review where each move,
  join and leave can be unticked (`realignModal`). Only teams in the NWCAA's
  all-sports conferences move; schools join only if they play this sport
  (`NWCAA_PROGRAMS`), at `JOIN_RATING` (60) with their venue and logo; new
  conferences get their logo; empty ones can be retired. Applied or skipped
  is kept in `league.realign[planId]`.
- Recruiting, the transfer portal and the coaching search (`js/recruiting.js`,
  ported from the owner's MCS Dynasty, Nov. 2026): every team carries
  recruiting classes and transfers (`t.units`; a class adds 35% as freshmen,
  70% as sophomores, all of it after that, and graduates after four). Each
  offseason (`syncRecruiting`) every school signs a class (program prestige,
  coach, last season's record, hotbed states, its current level
  `LEVEL_PULL` so the AAU's Division I to III spread holds, and luck; stars
  by rank), players enter the portal and land at programs that fit, and
  ratings move `REC.pull` toward what the pipeline supports; development
  points (`devPoints`, `DEV_DRIFT`, the coach) are placed on top. The
  commissioner can set a class's stars or send a transfer elsewhere
  (`draft.recruit`). An open job gets a shortlist (`coachShortlist`:
  step-up head coaches, available coaches, unnamed assistants and a
  small-school winner; `hireUnnamed`, pedigree in `coach.seed`, `prestigeOf`).
  Saves from before, and new dynasties, get past classes
  (`backfillRecruiting`, `recruitVersion` 1). The team page shows the roster
  pipeline.
  Every season keeps its recruiting (`season.recruiting`: each class's
  stars, rank and value, and the portal moves with their reasons, saved as
  the season starts): History → Recruiting shows any season's class
  rankings and portal, the top classes by season and the most top-10
  classes, and a team's Program history has a Recruiting card (the owner's
  ask, Nov. 2026).
- The KPI (`kpi` in `js/standings.js`, the owner's ask, Nov. 2026): every
  match is worth -1 to +1 by opponent strength, site and margin
  (`KPI_MARGIN`), averaged. It has a Rankings tab, and Settings can make it
  the selection index (`settings.index` 'kpi', `usesKpi`; `rating()` then
  returns it, the committee keeping its tiers). Otherwise it's a Tier 2
  criterion of the committee (`kpiRank` in `committeeSheet`, the owner's ask). Volleyball's ranking code goes through `rating(season)` and `indexName(season)` for this (the RPI unless the KPI is picked).
- Custom conference tournaments (Dec. 2026, the owner's ask): brackets
  built in NWCAA Dynasty's bracket editor (IndexedDB `nwcaa-brackets`, read
  by `js/bracket-library.js`, never created here; schema and resolver in
  `js/custom-bracket.js`, a verbatim copy of the hub's
  `js/bracket-core.js`) show under "Bracket editor" in each conference's
  format pick (Standings → Commissioner, Postseason) when they fit the
  conference. Picking one copies it into `settings.customBrackets`
  (format 'custom:<id>', size fixed to the bracket's teams); the event is
  `kind: 'custom'` (pools, `final`, `flipOf`, `series`), drawn by
  `customBracketView` as pool tables and day columns. A game marked for
  the higher seed's home field (`node.homeField`) is hosted by that school
  in `advanceEvent`; series winners and re-seeded places are resolved by
  `js/custom-bracket.js` (Dec. 2026).

## Before every commit

- `python3 tools/stamp.py`
- `sh tools/check.sh`
- `node tests/logic.test.mjs`
- `python3 tests/ui_test.py` (Playwright; Chromium is preinstalled)
