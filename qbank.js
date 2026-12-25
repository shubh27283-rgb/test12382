/* qbank: MCQ/PYQ practice + Long-Answer Framework (no-DB safe fallback). */
import { getUser, update } from "./cloudStore.js";
import { awardOnceXp } from "./schema.js";
import { toast } from "./toast.js";

const FALLBACK_QUESTIONS = [
  {
    id: "pyq-042-dipole",
    subject: "Physics (042)",
    subjectCode: "042",
    chapter: "Electric Charges & Fields",
    year: "CBSE PYQ",
    tag: "5M Derivation + Framework",
    q: "Derive the electric field at a point on the axial line of an electric dipole and identify the exam-hall pitfall.",
    options: [
      "E = 2kp / (r² - a²)² along dipole moment p",
      "E = kp / r³ opposite to dipole moment p",
      "E = 2kp / r³ perpendicular to the axis",
      "E = kq / r² along the axial line",
    ],
    answerIndex: 0,
    framework: [
      "Define charges (+q, -q), separation 2a, and point P at distance r from the centre.",
      "Write E₊ and E₋ with explicit direction vectors along the axis.",
      "Combine magnitudes and simplify using (r² - a²)² (state r ≫ a approximation for E ≈ 2kp/r³).",
      "Box final vector direction + SI units (N/C) and note sign-convention trap.",
    ],
  },
];

let qs = [], unmountFns = [], currentIdx = 0;

function filterForUser(data, user) {
  const chosen = (user && user.profile && Array.isArray(user.profile.subjects)) ? user.profile.subjects : [];
  if (!chosen.length) return data;
  const matched = data.filter((q) => {
    const code = q.subjectCode || (String(q.subject || "").match(/\((\d{3})\)/) || [])[1];
    return !code || chosen.includes(code);
  });
  return matched.length ? matched : data;
}

export async function mount(mountEl) {
  unmount();
  try {
    const res = await fetch("./questions.json");
    const data = res.ok ? await res.json() : [];
    const baseList = Array.isArray(data) && data.length ? data : FALLBACK_QUESTIONS.slice();
    qs = filterForUser(baseList, getUser());
  } catch {
    qs = FALLBACK_QUESTIONS.slice();
  }
  currentIdx = 0;
  render(mountEl, qs[currentIdx]);

  const onKey = (e) => {
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= 4) answer(mountEl, n - 1);
  };
  document.addEventListener("keydown", onKey);
  unmountFns.push(() => document.removeEventListener("keydown", onKey));
}

function render(mountEl, q) {
  const steps = Array.isArray(q.framework) && q.framework.length
    ? q.framework
    : FALLBACK_QUESTIONS[0].framework;

  mountEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
      <span class="hint" style="margin:0">${q.subject || "—"} · ${q.chapter || "—"} · ${q.year || "—"}${q.tag ? " · " + q.tag : ""}</span>
      <span class="chip">MCQ &amp; PYQ Zone</span>
    </div>
    <div class="ffq" style="font-family:var(--fd);font-size:17px;margin-bottom:12px">${q.q}</div>
    <div>${q.options.map((o, i) => `<button class="qopt" data-i="${i}">${i + 1}. ${o}</button>`).join("")}</div>
    <details style="margin-top:14px;border:1px solid var(--border);border-radius:12px;padding:12px 14px;background:var(--soft)" open>
      <summary style="font-weight:700;cursor:pointer">Long-Answer Framework</summary>
      <ol style="margin:8px 0 0 18px;display:grid;gap:6px;font-size:13.5px">
        ${steps.map((s) => `<li>${s}</li>`).join("")}
      </ol>
    </details>
  `;
  mountEl.querySelectorAll(".qopt").forEach((b) => {
    b.onclick = () => answer(mountEl, +b.dataset.i);
  });
}

async function answer(mountEl, i) {
  const q = qs[currentIdx];
  if (!q) return;
  mountEl.querySelectorAll(".qopt").forEach((b, j) => {
    b.disabled = true;
    if (j === q.answerIndex) b.classList.add("ok");
    else if (j === i) b.classList.add("bad");
  });
  const correct = i === q.answerIndex;
  let xpRes = { awarded: 0, reason: "NONE" };
  await update((u) => {
    u.qbank = u.qbank || { attemptedIds: [], correctIds: [], pyqAccuracyBySubject: {} };
    if (!u.qbank.attemptedIds.includes(q.id)) u.qbank.attemptedIds.push(q.id);
    if (correct) {
      if (!u.qbank.correctIds.includes(q.id)) u.qbank.correctIds.push(q.id);
      xpRes = awardOnceXp(u, { key: "mcq:" + q.id, bucket: "xpClaimedMcqs", amount: 10 });
    }
    const acc = u.qbank.pyqAccuracyBySubject;
    acc[q.subject] = acc[q.subject] || { a: 0, c: 0 };
    acc[q.subject].a += 1;
    if (correct) acc[q.subject].c += 1;
  });
  if (correct) {
    if (xpRes.awarded > 0) toast("Correct · +10 XP");
    else if (xpRes.reason === "ALREADY_CLAIMED") toast("Correct (XP already claimed)");
    else toast("Correct · XP paused briefly (rate limit)");
  } else {
    toast("Not quite — check the framework");
  }
  setTimeout(() => {
    currentIdx = (currentIdx + 1) % qs.length;
    render(mountEl, qs[currentIdx]);
  }, 900);
}

export function unmount() {
  unmountFns.forEach((f) => { try { f(); } catch {} });
  unmountFns = [];
}
