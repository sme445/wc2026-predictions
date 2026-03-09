// ── TEAMS ─────────────────────────────────────────────────────────────────────
export const TEAMS = [
  "Algeria","Argentina","Australia","Belgium","Brazil","Cameroon","Canada",
  "Chile","Colombia","Costa Rica","Croatia","Denmark","Ecuador","Egypt",
  "El Salvador","England","France","Germany","Ghana","Haiti","Iceland",
  "Indonesia","Iran","Japan","Kenya","Mexico","Morocco","Netherlands",
  "New Zealand","Nigeria","Norway","Panama","Poland","Portugal","Qatar",
  "Saudi Arabia","Senegal","Serbia","Slovenia","South Africa","South Korea",
  "Spain","Switzerland","Tunisia","Uruguay","USA","Wales","Venezuela"
].sort();

// ── GROUPS ────────────────────────────────────────────────────────────────────
// WC 2026: 48 teams, 12 groups of 4
export const GROUPS = {
  A: ["Qatar", "Ecuador", "Senegal", "Netherlands"],
  B: ["England", "Iran", "USA", "Wales"],
  C: ["Argentina", "Saudi Arabia", "Mexico", "Poland"],
  D: ["France", "Australia", "Denmark", "Tunisia"],
  E: ["Spain", "Costa Rica", "Germany", "Japan"],
  F: ["Belgium", "Canada", "Morocco", "Croatia"],
  G: ["Brazil", "Serbia", "Switzerland", "Cameroon"],
  H: ["Portugal", "Ghana", "Uruguay", "South Korea"],
  I: ["Colombia", "Algeria", "Chile", "New Zealand"],
  J: ["Nigeria", "Egypt", "South Africa", "Iceland"],
  K: ["Kenya", "Indonesia", "Slovenia", "Norway"],
  L: ["Mexico", "Haiti", "Panama", "El Salvador"],
};

// ── FIXTURES ──────────────────────────────────────────────────────────────────
function makeGroupFixtures() {
  const fixtures = [];
  let id = 1;
  const startDate = new Date("2026-06-11");
  const times = ["15:00", "18:00", "21:00"];

  Object.entries(GROUPS).forEach(([group, teams], gi) => {
    const pairs = [];
    for (let i = 0; i < teams.length; i++)
      for (let j = i + 1; j < teams.length; j++)
        pairs.push([teams[i], teams[j]]);

    pairs.forEach((pair, pi) => {
      const d = new Date(startDate);
      d.setDate(d.getDate() + Math.floor((gi * 6 + pi) / 4));
      fixtures.push({
        id: `G${String(id++).padStart(3, "0")}`,
        stage: "Group",
        group,
        home: pair[0],
        away: pair[1],
        date: d.toISOString().split("T")[0],
        time: times[pi % 3],
      });
    });
  });
  return fixtures;
}

export const GROUP_FIXTURES = makeGroupFixtures();

export const KNOCKOUT_FIXTURES = [
  // Round of 32 (16 matches — top 2 from each group + 8 best 3rd place)
  ...Array.from({ length: 16 }, (_, i) => ({
    id: `R32_${String(i + 1).padStart(2, "0")}`,
    stage: "Round of 32",
    home: "TBD", away: "TBD",
    date: `2026-06-${29 + Math.floor(i / 4)}`,
    time: ["15:00","18:00","21:00","00:00"][i % 4],
  })),
  // Round of 16
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `R16_${String(i + 1).padStart(2, "0")}`,
    stage: "Round of 16",
    home: "TBD", away: "TBD",
    date: `2026-07-0${3 + Math.floor(i / 2)}`,
    time: ["18:00","21:00"][i % 2],
  })),
  // Quarter-Finals
  ...Array.from({ length: 4 }, (_, i) => ({
    id: `QF_0${i + 1}`,
    stage: "Quarter-Final",
    home: "TBD", away: "TBD",
    date: `2026-07-${10 + Math.floor(i / 2)}`,
    time: ["18:00","21:00"][i % 2],
  })),
  // Semi-Finals
  { id: "SF_01", stage: "Semi-Final", home: "TBD", away: "TBD", date: "2026-07-14", time: "21:00" },
  { id: "SF_02", stage: "Semi-Final", home: "TBD", away: "TBD", date: "2026-07-15", time: "21:00" },
  // Third Place
  { id: "3PL",   stage: "Third Place", home: "TBD", away: "TBD", date: "2026-07-18", time: "18:00" },
  // Final
  { id: "FIN",   stage: "Final", home: "TBD", away: "TBD", date: "2026-07-19", time: "21:00" },
];

export const ALL_FIXTURES = [...GROUP_FIXTURES, ...KNOCKOUT_FIXTURES];

// ── SCORING ───────────────────────────────────────────────────────────────────
export const SCORING = {
  exactScore: 3,
  correctResult: 1,
  tournamentWinner: 10,
  goldenBoot: 10,
};

export const PRIZE_SPLITS = [0.6, 0.3, 0.1];

export function scoreForMatch(pred, result) {
  if (!pred || !result) return 0;
  const ph = parseInt(pred.home), pa = parseInt(pred.away);
  const rh = parseInt(result.home), ra = parseInt(result.away);
  if (isNaN(ph) || isNaN(pa) || isNaN(rh) || isNaN(ra)) return 0;
  if (ph === rh && pa === ra) return SCORING.exactScore;
  const pRes = ph > pa ? "H" : ph < pa ? "A" : "D";
  const rRes = rh > ra ? "H" : rh < ra ? "A" : "D";
  return pRes === rRes ? SCORING.correctResult : 0;
}

export function calcLeaderboard(participants, predictions, results, tournamentWinner, goldenBoot) {
  return (participants || []).map(p => {
    let pts = 0;
    const breakdown = {};
    ALL_FIXTURES.forEach(f => {
      const s = scoreForMatch(predictions?.[p.id]?.matches?.[f.id], results?.[f.id]);
      pts += s;
      breakdown[f.id] = s;
    });
    let twPts = 0, gbPts = 0;
    const tw = predictions?.[p.id]?.tournamentWinner;
    const gb = predictions?.[p.id]?.goldenBoot;
    if (tw && tournamentWinner && tw.toLowerCase() === tournamentWinner.toLowerCase()) { twPts = SCORING.tournamentWinner; pts += twPts; }
    if (gb && goldenBoot && gb.toLowerCase() === goldenBoot.toLowerCase()) { gbPts = SCORING.goldenBoot; pts += gbPts; }
    return { ...p, pts, breakdown, twPts, gbPts };
  }).sort((a, b) => b.pts - a.pts);
}
