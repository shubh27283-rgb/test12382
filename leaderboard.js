/* leaderboard: client-side XP & Focus Time ranking with dual dropdowns and privacy masking. */
import { getUser } from "./cloudStore.js";
import { overallPercent } from "./progressEngine.js";

const nn = (v) => (isFinite(v) && v > 0 ? v : 0);

const COHORT_SEEDS = [
  { name: "Cadet Rao", xp: 1420, syl: 74, fc: 64, focus: 510, scope: "competitive" },
  { name: "Mira Nair", xp: 1180, syl: 66, fc: 52, focus: 420, scope: "board" },
  { name: "Rohan Kulkarni", xp: 890, syl: 54, fc: 38, focus: 310, scope: "competitive" },
];

let metricMode = "xp";
let scopeMode = "all";

export function maskName(doc) {
  const optedOut = !!(doc && doc.visibility && doc.visibility.leaderboard === false);
  if (optedOut) return "Anonymous";
  return (doc && doc.profile && doc.profile.displayName) || "Student";
}

export function mount(mountEl) {
  const me = getUser();
  if (!me) {
    mountEl.innerHTML = '<div class="empty">Sign in to see your ranking.</div>';
    return;
  }
  const reviewed = (me.flashcards && me.flashcards.reviewed) || {};
  const fc = Object.keys(reviewed).reduce((n, d) => n + Object.keys(reviewed[d] || {}).length, 0);
  const mineLabel = maskName(me) + " (you)";
  const myScope = (me.profile && (me.profile.stream === "jee" || me.profile.stream === "neet")) ? "competitive" : "board";

  const baseRows = [
    ...COHORT_SEEDS.map((r) => ({ ...r, me: false })),
    {
      name: mineLabel,
      xp: nn(me.stats && me.stats.xp),
      syl: Math.max(0, Math.round(overallPercent(me))),
      fc: nn(fc || (me.stats && me.stats.flashcardsReviewedTotal)),
      focus: nn(me.stats && me.stats.focusMinutesTotal),
      scope: myScope,
      me: true,
    },
  ];

  const filtered = scopeMode === "all" ? baseRows : baseRows.filter((r) => r.scope === scopeMode || r.me);
  const rows = filtered.sort((a, b) => (metricMode === "focus" ? b.focus - a.focus : b.xp - a.xp));

  mountEl.innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
      <select id="lbMetric" class="btn gh sm" aria-label="Leaderboard metric">
        <option value="xp"${metricMode === "xp" ? " selected" : ""}>Sort by XP</option>
        <option value="focus"${metricMode === "focus" ? " selected" : ""}>Sort by Focus Time</option>
      </select>
      <select id="lbScope" class="btn gh sm" aria-label="Leaderboard scope">
        <option value="all"${scopeMode === "all" ? " selected" : ""}>All students</option>
        <option value="board"${scopeMode === "board" ? " selected" : ""}>Board cohort</option>
        <option value="competitive"${scopeMode === "competitive" ? " selected" : ""}>JEE / NEET</option>
      </select>
    </div>
    <p class="hint" style="margin-bottom:10px">Local demo cohort (no cloud leaderboard DB yet) · Respects your Account privacy setting.</p>
    ${rows
      .map(
        (r, i) => `<div class="lb-row${r.me ? " me" : ""}">
          <span class="rk">#${i + 1}</span>
          <div style="flex:1"><b>${r.name}</b>
          <span style="color:var(--muted);font-size:11.5px;display:block">${r.syl}% syllabus · ${r.fc} cards · ${r.focus} min focus</span></div>
          <span style="font-family:var(--fd);font-weight:800">${metricMode === "focus" ? r.focus + " min" : r.xp + " XP"}</span>
        </div>`
      )
      .join("")}
  `;

  mountEl.querySelector("#lbMetric").onchange = (e) => { metricMode = e.target.value; mount(mountEl); };
  mountEl.querySelector("#lbScope").onchange = (e) => { scopeMode = e.target.value; mount(mountEl); };
}

export function unmount() {}
