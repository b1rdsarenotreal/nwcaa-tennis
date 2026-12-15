// Starting league: the NWCAA's 75 founding schools with women's tennis, in the
// 2030 season after women's athletic departments formed their own association.
// Schools, colors and conferences are the commissioner's founding list (the
// NWCAA Dynasty hub's js/directory.js, Dec. 2026); realign in the offseason, or
// before the first dual from each team page.
//
// Ratings: SNG (singles), DBL (doubles and the net game) and DEP (depth: how far
// the lineup falls from No. 1 to No. 6), 40-99, stored internally as off / pit /
// def. There was no AAU tennis app, so every rating is an estimate of the
// program's usual level: Texas and North Carolina 92, UCLA and Texas A&M 90,
// Duke and Virginia 89 ... Delaware State 48. Minnesota Duluth is a Division II
// program in real life.

import { DEFAULT_LOGOS } from './logo-import.js?v=20261214174523';
import { foundingChanges, playsHere } from './founding.js?v=20261214174523';
// For the tests: the same module instance the app uses.
export { setFounding } from './founding.js?v=20261214174523';

export const START_YEAR = 2030;

// The NWCAA's conferences. Pac-10, Big Ten and WAC logos are the ones the
// owner picked for the AAU apps (linked); the rest are drawn for this
// dynasty (img/conf/, tools/nwcaa_conf_logos.py).
export const CONF_LOGO_LINKS = {
  wac: 'https://content.sportslogos.net/logos/153/4669/full/western_athletic_conference_logo_primary_19922010.png',
  bigten: 'https://content.sportslogos.net/logos/153/4661/full/big_ten_conference_logo_primary_20115933.png',
  pac10: 'https://content.sportslogos.net/logos/153/4945/full/pacific-10_conference_logo_wordmark_1995_sportslogosnet-1134.png',
};
const L = f => CONF_LOGO_LINKS[f] || `img/conf/${f}.svg`;
export const CONFERENCES = {
  "Pac-10": { abbr: "PAC", color: "#00539F", altColor: "#FFB81C", logo: L('pac10') },
  "Big 12": { abbr: "B12", color: "#C8102E", altColor: "#FFFFFF", logo: L('big12') },
  "SEC": { abbr: "SEC", color: "#0B2240", altColor: "#C99700", logo: L('sec') },
  "Big Ten": { abbr: "B1G", color: "#0088CE", altColor: "#FFFFFF", logo: L('bigten') },
  "ACC": { abbr: "ACC", color: "#013CA6", altColor: "#FFFFFF", logo: L('acc') },
  "Big East": { abbr: "BE", color: "#C4003E", altColor: "#FFFFFF", logo: L('bigeast') },
  "Northeast Conference": { abbr: "NEC", color: "#2E7D32", altColor: "#FFFFFF", logo: L('nec') },
  "Conference-USA": { abbr: "CUSA", color: "#6B2C91", altColor: "#FFFFFF", logo: L('cusa') },
  "WAC": { abbr: "WAC", color: "#008080", altColor: "#FFFFFF", logo: L('wac') },
};

// [school, conference, abbr, mascot, color, altColor, OVR]
// OVR is split into three ratings a few points apart (see seedTeams).
const T = [
  ["Stanford", "Pac-10", "STAN", "Cardinal", "#8C1515", "#FFFFFF", 88],
  ["California", "Pac-10", "CAL", "Golden Bears", "#003262", "#FDB515", 82],
  ["UCLA", "Pac-10", "UCLA", "Bruins", "#2D68C4", "#F2A900", 90],
  ["USC", "Pac-10", "USC", "Trojans", "#990000", "#FFC72C", 85],
  ["Oregon", "Pac-10", "ORE", "Ducks", "#154733", "#FEE123", 70],
  ["Arizona", "Pac-10", "ARIZ", "Wildcats", "#0C234B", "#AB0520", 74],
  ["Arizona State", "Pac-10", "ASU", "Sun Devils", "#8C1D40", "#FFC627", 76],
  ["Utah", "Pac-10", "UTAH", "Utes", "#CC0000", "#FFFFFF", 72],
  ["BYU", "Pac-10", "BYU", "Cougars", "#002E5D", "#FFFFFF", 72],
  ["Texas", "Big 12", "TEX", "Longhorns", "#BF5700", "#FFFFFF", 92],
  ["Texas A&M", "Big 12", "TAMU", "Aggies", "#500000", "#FFFFFF", 90],
  ["Oklahoma", "Big 12", "OU", "Sooners", "#841617", "#FDF9D8", 86],
  ["Nebraska", "Big 12", "NEB", "Cornhuskers", "#E41C38", "#FFFFFF", 70],
  ["Arkansas", "SEC", "ARK", "Razorbacks", "#9D2235", "#FFFFFF", 78],
  ["Ohio State", "Big Ten", "OSU", "Buckeyes", "#BB0000", "#666666", 86],
  ["Michigan", "Big Ten", "MICH", "Wolverines", "#00274C", "#FFCB05", 85],
  ["Wisconsin", "Big Ten", "WIS", "Badgers", "#C5050C", "#FFFFFF", 70],
  ["Minnesota", "Big Ten", "MINN", "Golden Gophers", "#7A0019", "#FFCC33", 70],
  ["Iowa", "Big Ten", "IOWA", "Hawkeyes", "#000000", "#FFCD00", 68],
  ["Northwestern", "Big Ten", "NU", "Wildcats", "#4E2A84", "#FFFFFF", 78],
  ["Notre Dame", "Big Ten", "ND", "Fighting Irish", "#0C2340", "#C99700", 78],
  ["Penn State", "Big Ten", "PSU", "Nittany Lions", "#041E42", "#FFFFFF", 72],
  ["Maryland", "ACC", "MD", "Terrapins", "#E03A3E", "#FFD520", 66],
  ["Florida", "SEC", "FLA", "Gators", "#0021A5", "#FA4616", 85],
  ["Florida State", "ACC", "FSU", "Seminoles", "#782F40", "#CEB888", 80],
  ["Georgia", "SEC", "UGA", "Bulldogs", "#BA0C2F", "#000000", 88],
  ["LSU", "SEC", "LSU", "Tigers", "#461D7C", "#FDD023", 78],
  ["Tennessee", "SEC", "TENN", "Lady Vols", "#FF8200", "#58595B", 84],
  ["Alabama", "SEC", "ALA", "Crimson Tide", "#9E1B32", "#FFFFFF", 80],
  ["Auburn", "SEC", "AUB", "Tigers", "#0C2340", "#E87722", 80],
  ["Kentucky", "SEC", "UK", "Wildcats", "#0033A0", "#FFFFFF", 78],
  ["Louisville", "ACC", "LOU", "Cardinals", "#AD0000", "#000000", 72],
  ["South Carolina", "SEC", "SC", "Gamecocks", "#73000A", "#000000", 80],
  ["Clemson", "ACC", "CLEM", "Tigers", "#F56600", "#522D80", 74],
  ["North Carolina", "ACC", "UNC", "Tar Heels", "#7BAFD4", "#13294B", 92],
  ["Duke", "ACC", "DUKE", "Blue Devils", "#00539B", "#FFFFFF", 89],
  ["Virginia", "ACC", "UVA", "Cavaliers", "#232D4B", "#F84C1E", 89],
  ["NC State", "ACC", "NCST", "Wolfpack", "#CC0000", "#000000", 84],
  ["Boston College", "Big East", "BC", "Eagles", "#98002E", "#BC9B6A", 70],
  ["UConn", "Big East", "CONN", "Huskies", "#000E2F", "#FFFFFF", 62],
  ["Villanova", "Big East", "NOVA", "Wildcats", "#00205B", "#13B5EA", 62],
  ["Creighton", "Big East", "CREI", "Bluejays", "#005CA9", "#FFFFFF", 64],
  ["Marquette", "Big East", "MARQ", "Golden Eagles", "#003366", "#FFCC00", 62],
  ["Gonzaga", "WAC", "GONZ", "Bulldogs", "#041E42", "#C8102E", 66],
  ["Dayton", "Big East", "DAY", "Flyers", "#CE1141", "#004B8D", 60],
  ["Princeton", "Northeast Conference", "PRIN", "Tigers", "#E77500", "#000000", 76],
  ["Harvard", "Northeast Conference", "HARV", "Crimson", "#A51C30", "#FFFFFF", 76],
  ["Colgate", "Northeast Conference", "COLG", "Raiders", "#821019", "#FFFFFF", 58],
  ["Delaware", "Northeast Conference", "DEL", "Blue Hens", "#00539F", "#FFD200", 58],
  ["James Madison", "Conference-USA", "JMU", "Dukes", "#450084", "#CBB677", 68],
  ["Old Dominion", "Conference-USA", "ODU", "Monarchs", "#003057", "#7C878E", 72],
  ["Liberty", "Conference-USA", "LIB", "Flames", "#002D62", "#C41230", 64],
  ["Florida Gulf Coast", "Conference-USA", "FGCU", "Eagles", "#00285E", "#009CDE", 66],
  ["Rice", "Conference-USA", "RICE", "Owls", "#00205B", "#C1C6C8", 74],
  ["South Dakota State", "Conference-USA", "SDST", "Jackrabbits", "#0033A0", "#FFD100", 60],
  ["Minnesota Duluth", "Conference-USA", "UMD", "Bulldogs", "#7A0019", "#FFCC33", 52],
  ["Hawaii", "WAC", "HAW", "Rainbow Wahine", "#024731", "#FFFFFF", 66],
  ["Long Beach State", "WAC", "LBSU", "Beach", "#000000", "#FFC72A", 66],
  ["Pepperdine", "WAC", "PEPP", "Waves", "#00205B", "#EE7623", 84],
  ["Loyola Marymount", "WAC", "LMU", "Lions", "#AB0C2F", "#00205B", 70],
  ["San Diego State", "WAC", "SDSU", "Aztecs", "#A6192E", "#000000", 72],
  ["UC Santa Barbara", "WAC", "UCSB", "Gauchos", "#003660", "#FEBC11", 70],
  ["UC Irvine", "WAC", "UCI", "Anteaters", "#0064A4", "#FFD200", 64],
  ["San Jose State", "WAC", "SJSU", "Spartans", "#0055A2", "#E5A823", 62],
  ["Baylor", "Big 12", "BU", "Bears", "#154734", "#FFB81C", 80],
  ["TCU", "Big 12", "TCU", "Horned Frogs", "#4D1979", "#FFFFFF", 84],
  ["Texas Tech", "Big 12", "TTU", "Red Raiders", "#CF4044", "#000000", 78],
  ["Kansas State", "Big 12", "KSU", "Wildcats", "#512888", "#D1D1D1", 70],
  ["Denver", "Conference-USA", "DEN", "Pioneers", "#8B2332", "#8B6F4B", 70],
  ["Long Island", "Northeast Conference", "LIU", "Sharks", "#69B3E7", "#FFC72C", 55],
  ["California Baptist", "Conference-USA", "CBU", "Lancers", "#002554", "#A37400", 56],
  ["San Francisco", "WAC", "SFU", "Dons", "#FDBB30", "#00543C", 72],
  ["Delaware State", "Northeast Conference", "DSU", "Hornets", "#CC2131", "#3A9BD9", 48],
  ["Wagner", "Northeast Conference", "WAG", "Seahawks", "#00483A", "#B9BBBD", 55],
  ["Cincinnati", "Big East", "CINCY", "Bearcats", "#E00122", "#000000", 66],
];

// Home courts: [court, city]. Every one can be edited on the team page.
export const SITES = {
  "Stanford": ["Taube Family Tennis Stadium", "Stanford, Calif."],
  "California": ["", "Berkeley, Calif."],
  "UCLA": ["Los Angeles Tennis Center", "Los Angeles, Calif."],
  "USC": ["", "Los Angeles, Calif."],
  "Oregon": ["", "Eugene, Ore."],
  "Arizona": ["", "Tucson, Ariz."],
  "Arizona State": ["", "Tempe, Ariz."],
  "Utah": ["", "Salt Lake City, Utah"],
  "BYU": ["", "Provo, Utah"],
  "Texas": ["Texas Tennis Center", "Austin, Texas"],
  "Texas A&M": ["Mitchell Tennis Center", "College Station, Texas"],
  "Oklahoma": ["Headington Family Tennis Center", "Norman, Okla."],
  "Nebraska": ["", "Lincoln, Neb."],
  "Arkansas": ["", "Fayetteville, Ark."],
  "Ohio State": ["Ty Tucker Tennis Center", "Columbus, Ohio"],
  "Michigan": ["Varsity Tennis Center", "Ann Arbor, Mich."],
  "Wisconsin": ["", "Madison, Wis."],
  "Minnesota": ["", "Minneapolis, Minn."],
  "Iowa": ["", "Iowa City, Iowa"],
  "Northwestern": ["", "Evanston, Ill."],
  "Notre Dame": ["", "Notre Dame, Ind."],
  "Penn State": ["", "University Park, Pa."],
  "Maryland": ["", "College Park, Md."],
  "Florida": ["Linder Stadium at Ring Tennis Complex", "Gainesville, Fla."],
  "Florida State": ["", "Tallahassee, Fla."],
  "Georgia": ["Dan Magill Tennis Complex", "Athens, Ga."],
  "LSU": ["", "Baton Rouge, La."],
  "Tennessee": ["Barksdale Stadium", "Knoxville, Tenn."],
  "Alabama": ["", "Tuscaloosa, Ala."],
  "Auburn": ["", "Auburn, Ala."],
  "Kentucky": ["", "Lexington, Ky."],
  "Louisville": ["", "Louisville, Ky."],
  "South Carolina": ["", "Columbia, S.C."],
  "Clemson": ["", "Clemson, S.C."],
  "North Carolina": ["Chapel Hill Tennis Club", "Chapel Hill, N.C."],
  "Duke": ["Ambler Tennis Stadium", "Durham, N.C."],
  "Virginia": ["Boar's Head Sports Club", "Charlottesville, Va."],
  "NC State": ["", "Raleigh, N.C."],
  "Boston College": ["", "Chestnut Hill, Mass."],
  "UConn": ["", "Storrs, Conn."],
  "Villanova": ["", "Villanova, Pa."],
  "Creighton": ["", "Omaha, Neb."],
  "Marquette": ["", "Milwaukee, Wis."],
  "Gonzaga": ["", "Spokane, Wash."],
  "Dayton": ["", "Dayton, Ohio"],
  "Princeton": ["", "Princeton, N.J."],
  "Harvard": ["", "Cambridge, Mass."],
  "Colgate": ["", "Hamilton, N.Y."],
  "Delaware": ["", "Newark, Del."],
  "James Madison": ["", "Harrisonburg, Va."],
  "Old Dominion": ["", "Norfolk, Va."],
  "Liberty": ["", "Lynchburg, Va."],
  "Florida Gulf Coast": ["", "Fort Myers, Fla."],
  "Rice": ["", "Houston, Texas"],
  "South Dakota State": ["", "Brookings, S.D."],
  "Minnesota Duluth": ["", "Duluth, Minn."],
  "Hawaii": ["", "Honolulu, Hawaii"],
  "Long Beach State": ["", "Long Beach, Calif."],
  "Pepperdine": ["Ralphs-Straus Tennis Center", "Malibu, Calif."],
  "Loyola Marymount": ["", "Los Angeles, Calif."],
  "San Diego State": ["", "San Diego, Calif."],
  "UC Santa Barbara": ["", "Santa Barbara, Calif."],
  "UC Irvine": ["", "Irvine, Calif."],
  "San Jose State": ["", "San Jose, Calif."],
  "Baylor": ["", "Waco, Texas"],
  "TCU": ["", "Fort Worth, Texas"],
  "Texas Tech": ["", "Lubbock, Texas"],
  "Kansas State": ["", "Manhattan, Kansas"],
  "Denver": ["", "Denver, Colorado"],
  "Long Island": ["", "Long Island, New York"],
  "California Baptist": ["", "Riverside, Calif."],
  "San Francisco": ["", "San Francisco, Calif."],
  "Delaware State": ["", "Dover, Delaware"],
  "Wagner": ["", "Staten Island, New York"],
  "Cincinnati": ["", "Cincinnati, Ohio"],
};

// Names the logo lists may know a school by.
export const LOGO_ALIASES = { 'UConn': 'Connecticut', 'Long Island': 'LIU', 'Hawaii': "Hawai'i" };

// Head coaches: a few programs' head coaches as of 2025-26 (general knowledge);
// the rest start open, to hire on the Coaches page.
// Not found, so the job starts open (hire on the Coaches page):
// California, USC, Oregon, Arizona, Arizona State, Utah, BYU, Oklahoma, Nebraska, Arkansas, Wisconsin, Minnesota, Iowa, Northwestern, Notre Dame, Penn State, Maryland, Florida, Florida State, Georgia, LSU, Tennessee, Alabama, Auburn, Kentucky, Louisville, South Carolina, Clemson, Virginia, NC State, Boston College, UConn, Villanova, Creighton, Marquette, Gonzaga, Dayton, Princeton, Harvard, Colgate, Delaware, James Madison, Old Dominion, Liberty, Florida Gulf Coast, Rice, South Dakota State, Minnesota Duluth, Hawaii, Long Beach State, Pepperdine, Loyola Marymount, San Diego State, UC Santa Barbara, UC Irvine, San Jose State, Baylor, TCU, Texas Tech, Kansas State, Denver, Long Island, California Baptist, San Francisco, Delaware State, Wagner, Cincinnati. By 2030 some will have moved on; rename
// anyone on the Coaches page.
export const COACHES = {
  "Stanford": "Frankie Brennan",
  "UCLA": "Stella Sampras Webster",
  "Texas": "Howard Joffe",
  "Texas A&M": "Mark Weaver",
  "Ohio State": "Melissa Schaub",
  "Michigan": "Ronni Bernstein",
  "North Carolina": "Brian Kalbas",
  "Duke": "Jamie Ashworth",
};

function hashName(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }

export function makeTeam({ school, conference, abbr, mascot = '', coach = '', coachId = null, color = '#555555', altColor = '#dddddd', off = 65, pit = 65, def = 65, stadium, city }) {
  const known = SITES[school] || [];
  return {
    school, conference, abbr: abbr || school.replace(/[^A-Za-z ]/g, '').split(/\s+/).map(w => w[0]).join('').slice(0, 4).toUpperCase(),
    mascot, coach, coachId, color, altColor, off, pit, def, base: { off, pit, def }, logoOverride: null,
    stadium: stadium || known[0] || '', city: city || known[1] || '',
  };
}

// Gives a team its home arena from SITES if it has none yet (older saves).
export function fillSite(t) {
  if (t.stadium !== undefined && t.city !== undefined) return;
  const known = SITES[t.school] || [];
  t.stadium ??= known[0] || '';
  t.city ??= known[1] || '';
}

// OVR → ATK / SRV / DEF: each team leans a little one way (a big attacking
// team, a ball-control team, a blocking team), keeping the same OVR.
export function splitOvr(school, ovr) {
  const h = hashName(school);
  const a = (h % 7) - 3, b = ((h >>> 4) % 5) - 2;
  const off = ovr + a, pit = ovr + b, def = Math.round(ovr - (0.4 * a + 0.3 * b) / 0.3);
  const c = x => Math.max(40, Math.min(99, x));
  return { off: c(off), pit: c(pit), def: c(def) };
}

// One league: every NWCAA sport is a women's sport. `side` stays 'women' so
// the code matches the AAU apps.
export const SIDES = {
  women: { label: "Women's", name: 'NWCAA Tennis' },
  men: { label: "Women's", name: 'NWCAA Tennis' },
};
export const sideOf = () => 'women';

// A school the commissioner adds on NWCAA Dynasty's Membership page starts
// at this rating in each category.
export const NEW_SCHOOL_RATING = 60;

// The starting teams: T, with the commissioner's founding-list changes from
// NWCAA Dynasty on top (js/founding.js): schools moved, restyled, added
// (at NEW_SCHOOL_RATING) or taken out (no conference, or not playing this
// sport).
export function seedTeams() {
  const teams = {};
  for (const [school, conference, abbr, mascot, color, altColor, ovr] of T) {
    teams[school] = makeTeam({ school, conference, abbr, mascot, coach: COACHES[school] || '', color, altColor, ...splitOvr(school, ovr) });
    // The AAU Dynasty's logos win over the automatic logo lists.
    teams[school].logoOverride = DEFAULT_LOGOS[school] || null;
  }
  for (const [school, x] of Object.entries(foundingChanges().schools)) {
    if (!playsHere(x)) { delete teams[school]; continue; }
    const t = teams[school] ||= makeTeam({ school, conference: x.conference, coach: '', off: NEW_SCHOOL_RATING, pit: NEW_SCHOOL_RATING, def: NEW_SCHOOL_RATING });
    t.conference = x.conference;
    for (const k of ['abbr', 'mascot', 'color', 'altColor']) if (x[k]) t[k] = x[k];
    if (x.city && !SITES[school]) t.city = x.city;
    if (x.logo) t.logoOverride = x.logo;
    else t.logoOverride ??= DEFAULT_LOGOS[school] || null;
  }
  return teams;
}
// The conferences: data.js's, with the founding list's new or restyled ones.
export function conferencesFor() {
  const out = JSON.parse(JSON.stringify(CONFERENCES));
  for (const [c, x] of Object.entries(foundingChanges().conferences)) out[c] = { ...(out[c] || {}), abbr: x.abbr || out[c]?.abbr || c.slice(0, 4).toUpperCase(), color: x.color || out[c]?.color || '#5b2a86', altColor: x.altColor || out[c]?.altColor || '#ffffff', ...(x.logo ? { logo: x.logo } : {}) };
  return out;
}
