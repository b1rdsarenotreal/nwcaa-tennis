# NWCAA Tennis

A commissioner-style college tennis dynasty for the **NWCAA**, the National
Women's Collegiate Athletic Association. It's 2030: women's athletic
departments have formed their own association, for fair resources and
treatment. This dynasty covers the **75 founding schools with tennis** in
the NWCAA's nine conferences: dual matches court by court, standings, the
RPI and KPI, a voters' poll, conference play, the **NWCAA National
Championships**, coaches, recruiting and the transfer portal, the offseason
and a record book.

There was no AAU tennis app, so it's built on NWCAA Beach Volleyball's
engine (from NWCAA Volleyball) with college tennis's dual format. NWCAA
Dynasty (the hub at `../nwcaa-dynasty/`) reads this dynasty's save from the
browser.

Open `index.html` through any static web server (GitHub Pages works: Settings
→ Pages → Deploy from a branch → `main`, `/ (root)`). The dynasty saves in the
browser; **Settings → Download backup** keeps a copy.

## Ratings

**SNG** (singles), **DBL** (doubles and the net game) and **DEP** (depth:
how far the lineup falls from No. 1 to No. 6), 40 to 99; **OVR = 40/30/30**.
Every rating is an estimate of the program's usual level: Texas and North
Carolina 92, UCLA and Texas A&M 90, Duke and Virginia 89 … Delaware State 48.
Only a few head coaches and home courts are filled in; the rest start open
(hire on the Coaches page, set courts on each team page).

## Duals

- **The doubles point:** three doubles matches, one set each (a tiebreak at
  6-6); the team that wins two takes the point.
- **Six singles matches**, best of three sets, one point each.
- **The first team to four points wins**; singles still on court stop there.
- **Match cards and box scores** show each court (D, S1–S6) with the court's
  winner darker, stopped courts blank, then team points, singles sets and
  games.
- **Entering a score:** 1 for each court's winner and 0 for its loser,
  blank for courts stopped after the clinch. Sets and games left blank are
  estimated.

## The season

Week 1 is the week of the second Friday in January. Non-conference
invitationals or two-match series first, then conference duals home and
away. The national tournament: 32 teams in eight regionals of four at the
top seed's courts, then the eight winners at Taube Family Tennis Stadium.
The rest (polls, recruiting, the coaching carousel, realignment, custom
conference brackets) works as in the other NWCAA apps.
