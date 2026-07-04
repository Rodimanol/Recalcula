 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } }/* RECALCULA v3 — build PWA (generado desde recalcula-v3.jsx) */
const { useState, useEffect } = React;
const { Route, Repeat, ClipboardList, Moon, Settings, Plus, Check, X, Flag, Star, ChevronRight, ChevronDown, Trash2, ArrowRight, Sun, Clock, Pin, Pencil } = window.LucideIcons;

/* ============================================================
   RECALCULA v3 — bitácora de ruta diaria
   Rutinas editables por día · Proyectos → subtareas ≤90'
   Dificultad (P/M/L) · Horario generado con colchones
   Recalcular sin castigo · Calibración personal
   v3: citas sin factor + traslado · hora fija viaja con la
   agenda · replantear a cualquier fecha · aviso de choques ·
   tope también fuera del wizard · rescate 7 días · respaldo JSON
   ============================================================ */

const K_DATA = "recalcula-data";
const dayKey = (d) => `recalcula-day2-${d}`;

const pad = (n) => String(n).padStart(2, "0");
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const addDays = (iso, n) => { const [y, m, dd] = iso.split("-").map(Number); const d = new Date(y, m - 1, dd + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const weekday = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).getDay(); };
const DOW = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
const DOW1 = ["D", "L", "M", "X", "J", "V", "S"];
const MES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const fmtHuman = (iso) => { const [y, m, d] = iso.split("-").map(Number); const dt = new Date(y, m - 1, d); return `${DOW[dt.getDay()]} ${pad(d)} ${MES[m - 1]}`; };
const dayOfYear = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Math.floor((new Date(y, m - 1, d) - new Date(y, 0, 0)) / 86400000); };
const chainage = (iso) => `K0+${String(dayOfYear(iso)).padStart(3, "0")}`;
const fmtMin = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) : ""}` : `${m} min`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const median = (arr) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const toHHMM = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const asChain = (min) => `${pad(Math.floor(min / 60))}+${pad(min % 60)}`;

const CUSHION = 10;
const EST_CHIPS = [15, 30, 45, 60, 90, 120, 180];
const SUB_CHIPS = [15, 30, 45, 60, 90];
const DUR_CHIPS = [15, 30, 45, 60, 90];
const DIFFS = [
  { k: "P", name: "Profunda", hint: "requiere tu mejor energía" },
  { k: "M", name: "Media", hint: "" },
  { k: "L", name: "Ligera", hint: "casi automática" },
];

const seedData = () => ({
  v: 2,
  settings: { wake: "06:00", close: "21:30" },
  routines: [
    { id: uid(), name: "Arranque del día", start: "06:00", dur: 45, days: [0, 1, 2, 3, 4, 5, 6], steps: [{ id: uid(), text: "Diseñar mi día (5 min)" }], log: {}, created: todayStr() },
    { id: uid(), name: "Cierre del día", start: "21:15", dur: 15, days: [0, 1, 2, 3, 4, 5, 6], steps: [{ id: uid(), text: "Cerrar el día en la app (3 min)" }], log: {}, created: todayStr() },
  ],
  projects: [],
  agenda: [],
  calib: [],
});

const migrate = (d) => {
  if (!d) return seedData();
  if (d.v === 2) return d;
  const nd = seedData();
  nd.settings = d.settings || nd.settings;
  nd.agenda = (d.agenda || []).map((a) => ({ ...a, diff: a.diff || "M" }));
  nd.calib = d.calib || [];
  const extra = (d.habits || []).filter((h) => !/Diseñar mi día|Cerrar el día/.test(h.action));
  if (extra.length) nd.routines[0].steps.push(...extra.map((h) => ({ id: uid(), text: h.action })));
  return nd;
};

const computeFactor = (calib) => {
  if (!calib || calib.length < 5) return 1.5;
  const m = median(calib.slice(-30).map((c) => c.a / c.e));
  return Math.round(clamp(m, 1.0, 2.2) * 20) / 20;
};
const corrOf = (est, factor) => Math.ceil((est * factor) / 5) * 5;

/* ---------- generador de horario ---------- */
const routinesFor = (data, iso, skip) =>
  data.routines
    .filter((r) => r.days.includes(weekday(iso)) && !(skip || []).includes(r.id))
    .map((r) => ({ ...r, s: toMin(r.start), e: toMin(r.start) + r.dur }))
    .sort((a, b) => a.s - b.s);

const buildSchedule = (data, day) => {
  const wake = toMin(data.settings.wake);
  const close = toMin(data.settings.close);
  const anchor = clamp(_nullishCoalesce(day.anchor, () => ( wake)), wake, close);
  const items = [];

  const routines = routinesFor(data, day.date, day.skipRoutines);
  routines.forEach((r) => items.push({ kind: "routine", s: r.s, e: r.e, r }));

  const fixedTasks = day.tasks.filter((t) => t.fixed && t.status !== "moved");
  fixedTasks.forEach((t) => items.push({ kind: "fixed", s: toMin(t.fixed) - (t.tb || 0), e: toMin(t.fixed) + t.corr + (t.ta || 0), apptS: toMin(t.fixed), t }));

  // choques entre bloques rígidos (citas y rutinas)
  const rigid = [...items].sort((a, b) => a.s - b.s);
  const conflicts = [];
  for (let i = 1; i < rigid.length; i++)
    if (rigid[i].s < rigid[i - 1].e) conflicts.push([rigid[i - 1], rigid[i]]);

  // huecos libres desde el ancla
  const busy = items.map((i) => [Math.max(i.s, anchor), i.e]).filter(([s, e]) => e > s && e > anchor).sort((a, b) => a[0] - b[0]);
  let gaps = [];
  let cur = anchor;
  busy.forEach(([s, e]) => { if (s > cur) gaps.push({ s: cur, e: s }); cur = Math.max(cur, e); });
  if (cur < close) gaps.push({ s: cur, e: close });
  gaps = gaps.filter((g) => g.e - g.s >= 15).map((g) => ({ ...g, cs: g.s, ce: g.e }));

  const pend = day.tasks.filter((t) => !t.done && t.status !== "moved" && !t.fixed);
  const order = { P: 0, M: 1, L: 2 };
  const early = pend.filter((t) => t.diff !== "L").sort((a, b) => (b.hl ? 1 : 0) - (a.hl ? 1 : 0) || order[a.diff] - order[b.diff]);
  const late = pend.filter((t) => t.diff === "L");
  const overflow = [];

  early.forEach((t) => {
    const g = gaps.find((g) => g.ce - g.cs >= t.corr);
    if (!g) { overflow.push(t); return; }
    items.push({ kind: "flex", s: g.cs, e: g.cs + t.corr, t });
    g.cs += t.corr + CUSHION;
  });
  late.forEach((t) => {
    const gs = [...gaps].reverse();
    const g = gs.find((g) => g.ce - g.cs >= t.corr);
    if (!g) { overflow.push(t); return; }
    items.push({ kind: "flex", s: g.ce - t.corr, e: g.ce, t });
    g.ce -= t.corr + CUSHION;
  });

  items.sort((a, b) => a.s - b.s);
  return { items, overflow, anchor, close, conflicts };
};

/* ============================================================ */
function Recalcula() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [day, setDay] = useState(null);
  const [yPending, setYPending] = useState(null);
  const [tab, setTab] = useState("hoy");
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const [wiz, setWiz] = useState(null);
  const [openR, setOpenR] = useState(null);
  const [, setTick] = useState(0);

  const today = todayStr();
  const factor = data ? computeFactor(data.calib) : 1.5;

  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 60000); return () => clearInterval(t); }, []);

  useEffect(() => {
    (async () => {
      let d = null;
      try { const r = await window.storage.get(K_DATA); d = r && r.value ? JSON.parse(r.value) : null; } catch (e) { d = null; }
      const md = migrate(d);
      setData(md);
      try { await window.storage.set(K_DATA, JSON.stringify(md)); } catch (e) {}
      let dy = null;
      try { const r = await window.storage.get(dayKey(today)); dy = r && r.value ? JSON.parse(r.value) : null; } catch (e) {}
      setDay(dy);
      try {
        const found = [];
        for (let i = 1; i <= 7; i++) {
          const yk = addDays(today, -i);
          const r = await window.storage.get(dayKey(yk));
          const yd = r && r.value ? JSON.parse(r.value) : null;
          if (yd && !yd.closed) {
            const pend = (yd.tasks || []).filter((t) => !t.done && t.status !== "moved");
            if (pend.length) found.push({ date: yk, tasks: pend, dayObj: yd });
          }
        }
        if (found.length) setYPending({ days: found, tasks: found.flatMap((f) => f.tasks) });
      } catch (e) {}
      setLoading(false);
    })();
  }, []);

  const showToast = (msg, ok) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 2600); };
  const saveData = async (next) => { setData(next); try { await window.storage.set(K_DATA, JSON.stringify(next)); } catch (e) { showToast("No se pudo guardar. Reintenta."); } };
  const saveDay = async (next) => { setDay(next); try { await window.storage.set(dayKey(next.date), JSON.stringify(next)); } catch (e) { showToast("No se pudo guardar. Reintenta."); } };

  /* ---------- acciones ---------- */
  const rescueYesterday = async () => {
    if (!yPending) return;
    const items = yPending.tasks.map((t) => ({ id: uid(), title: t.title, date: today, est: t.est, diff: t.diff || "M", time: t.fixed || null, tb: t.tb || 0, ta: t.ta || 0 }));
    await saveData({ ...data, agenda: [...data.agenda, ...items] });
    for (const f of yPending.days) {
      try { await window.storage.set(dayKey(f.date), JSON.stringify({ ...f.dayObj, closed: true, rescued: true })); } catch (e) {}
    }
    setYPending(null);
    showToast(`${items.length} pendiente(s) de días anteriores ya tienen su cuándo`, true);
  };

  const freeMinutes = (extraSpans) => {
    const wake = toMin(data.settings.wake), close = toMin(data.settings.close);
    const from = clamp(nowMin(), wake, close);
    const spans = [...routinesFor(data, today, []).map((r) => [r.s, r.e]), ...(extraSpans || [])]
      .map(([s, e]) => [Math.max(s, from), Math.min(e, close)])
      .filter(([s, e]) => e > s)
      .sort((a, b) => a[0] - b[0]);
    let busy = 0, cur = from;
    spans.forEach(([s, e]) => { if (e > cur) { busy += e - Math.max(s, cur); cur = e; } });
    return Math.max(0, close - from - busy);
  };
  const fixedSpansOf = (tasks) => (tasks || []).filter((t) => t.fixed && t.status !== "moved" && !t.done).map((t) => [toMin(t.fixed) - (t.tb || 0), toMin(t.fixed) + (t.corr || t.est) + (t.ta || 0)]);
  const dayCapInfo = () => {
    if (!day || !day.designed) return null;
    const pendFlex = day.tasks.filter((t) => !t.done && t.status !== "moved" && !t.fixed);
    return { load: pendFlex.reduce((s, t) => s + t.corr + CUSHION, 0), cap: Math.round(freeMinutes(fixedSpansOf(day.tasks)) * 0.7) };
  };

  const startWizard = (prefill) => {
    const starred = data.agenda.find((a) => a.date === today && a.star);
    const base = prefill || starred;
    setWiz({
      step: 1,
      t1: base ? base.title : "", t1est: base && base.est ? base.est : 60, t1diff: "P",
      fromIds: base ? [base.id] : [],
      extras: [], exTitle: "", exEst: 30, exDiff: "M", exFixed: false, exTime: "16:00",
    });
    setTab("hoy");
  };

  const wizLoad = (w) => corrOf(w.t1est, factor) + CUSHION + w.extras.filter((x) => !x.fixed).reduce((s, x) => s + corrOf(x.est, factor) + CUSHION, 0);
  const wizCap = (w) => Math.round(freeMinutes((w ? w.extras : []).filter((x) => x.fixed).map((x) => [toMin(x.time) - (x.tb || 0), toMin(x.time) + x.est + (x.ta || 0)])) * 0.7);

  const finishWizard = async () => {
    const w = wiz;
    const tasks = [{ id: uid(), title: w.t1.trim(), est: w.t1est, corr: corrOf(w.t1est, factor), diff: w.t1diff, fixed: null, done: false, hl: true }];
    w.extras.forEach((x) => tasks.push({ id: uid(), title: x.title, est: x.est, corr: x.fixed ? x.est : corrOf(x.est, factor), diff: x.diff, fixed: x.fixed ? x.time : null, tb: x.fixed ? (x.tb || 0) : 0, ta: x.fixed ? (x.ta || 0) : 0, done: false, subRef: x.subRef || null }));
    const used = [...w.fromIds, ...w.extras.map((x) => x.fromId)].filter(Boolean);
    if (used.length) await saveData({ ...data, agenda: data.agenda.filter((a) => !used.includes(a.id)) });
    await saveDay({ date: today, designed: true, closed: false, tasks, skipRoutines: [], anchor: Math.max(nowMin(), toMin(data.settings.wake)) });
    setWiz(null);
    showToast("Horario del día trazado ✓", true);
  };

  const markSubDone = async (subRef, d = data) => {
    if (!subRef) return d;
    const nd = { ...d, projects: d.projects.map((p) => p.id !== subRef.projectId ? p : { ...p, subs: p.subs.map((s) => (s.id === subRef.subId ? { ...s, done: true } : s)) }) };
    await saveData(nd);
    return nd;
  };

  const completeTask = async (task, mult) => {
    const a = Math.max(5, Math.round(task.est * mult));
    await saveDay({ ...day, anchor: nowMin(), tasks: day.tasks.map((t) => (t.id === task.id ? { ...t, done: true, actual: a } : t)) });
    let nd = task.fixed ? { ...data } : { ...data, calib: [...data.calib, { e: task.est, a, d: today }].slice(-60) };
    if (task.subRef) nd = { ...nd, projects: nd.projects.map((p) => p.id !== task.subRef.projectId ? p : { ...p, subs: p.subs.map((s) => (s.id === task.subRef.subId ? { ...s, done: true } : s)) }) };
    await saveData(nd);
    setSheet(null);
    showToast(task.fixed ? "Hecho ✓" : "Hecho ✓ — calibración registrada", true);
  };

  const replanTask = async (task, date) => {
    await saveDay({ ...day, tasks: day.tasks.map((t) => (t.id === task.id ? { ...t, status: "moved", movedTo: date || "someday" } : t)) });
    await saveData({ ...data, agenda: [...data.agenda, { id: uid(), title: task.title, date: date || null, est: task.est, diff: task.diff, time: task.fixed || null, tb: task.tb || 0, ta: task.ta || 0 }] });
    setSheet(null);
    showToast(date ? "Replanteado ✓ — ya tiene su cuándo" : "A la agenda de Algún día ✓", true);
  };
  const moveToTomorrow = async (task) => replanTask(task, addDays(today, 1));

  const extendTask = async (task) => {
    await saveDay({ ...day, anchor: nowMin(), tasks: day.tasks.map((t) => (t.id === task.id ? { ...t, corr: t.corr + 30 } : t)) });
    showToast("+30 min — horario reacomodado", true);
  };

  const recalcNow = async () => {
    await saveDay({ ...day, anchor: nowMin() });
    showToast("Recalculado desde ahora ✓ — nueva ruta, cero culpa", true);
  };

  const dropTask = async (task) => {
    await saveDay({ ...day, tasks: day.tasks.filter((t) => t.id !== task.id) });
    showToast("Soltada — a veces es lo correcto");
  };

  const addTask = async (title, est, diff, fixed, time, subRef, tb, ta) => {
    const t = { id: uid(), title: title.trim(), est, corr: fixed ? est : corrOf(est, factor), diff, fixed: fixed ? time : null, tb: fixed ? (tb || 0) : 0, ta: fixed ? (ta || 0) : 0, done: false, subRef: subRef || null };
    await saveDay({ ...day, tasks: [...day.tasks, t] });
    setSheet(null);
    showToast("En el horario ✓", true);
  };
  const updateTask = async (id, patch) => {
    await saveDay({ ...day, tasks: day.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
    setSheet(null);
    showToast("Tarea actualizada ✓", true);
  };

  const skipRoutineToday = async (rid) => {
    const sk = day.skipRoutines || [];
    await saveDay({ ...day, skipRoutines: sk.includes(rid) ? sk.filter((x) => x !== rid) : [...sk, rid] });
  };

  /* rutinas */
  const upsertRoutine = async (r) => {
    const exists = data.routines.some((x) => x.id === r.id);
    await saveData({ ...data, routines: exists ? data.routines.map((x) => (x.id === r.id ? r : x)) : [...data.routines, r] });
    setSheet(null);
    showToast("Rutina guardada ✓", true);
  };
  const delRoutine = async (id) => {
    await saveData({ ...data, routines: data.routines.filter((x) => x.id !== id) });
    setSheet(null);
  };
  const toggleStep = async (r, stepId) => {
    const cur = (r.log[today] && r.log[today].steps) || [];
    const steps = cur.includes(stepId) ? cur.filter((x) => x !== stepId) : [...cur, stepId];
    const full = r.steps.length > 0 && steps.length === r.steps.length;
    await saveData({ ...data, routines: data.routines.map((x) => (x.id === r.id ? { ...x, log: { ...x.log, [today]: { steps, full } } } : x)) });
    if (full) showToast(`${r.name} completa ✓`, true);
  };
  const routineStats = (r) => {
    let act = 0, full = 0;
    for (let i = 0; i < 14; i++) {
      const d = addDays(today, -i);
      if (d < (r.created || today)) break;
      if (!r.days.includes(weekday(d))) continue;
      act++;
      if (r.log[d] && r.log[d].full) full++;
    }
    return { pct: act ? Math.round((full / act) * 100) : 0, act };
  };

  /* proyectos */
  const upsertProject = async (p) => {
    const exists = data.projects.some((x) => x.id === p.id);
    await saveData({ ...data, projects: exists ? data.projects.map((x) => (x.id === p.id ? p : x)) : [...data.projects, p] });
  };
  const subToToday = (project, sub) => {
    const item = { title: `${project.name}: ${sub.title}`, est: sub.est, diff: sub.diff, subRef: { projectId: project.id, subId: sub.id } };
    if (!day || !day.designed) { startWizard({ id: null, title: item.title, est: item.est }); return; }
    setSheet({ type: "add", prefill: item });
  };

  /* agenda */
  const addAgenda = async (title, date, diff, time) => {
    await saveData({ ...data, agenda: [...data.agenda, { id: uid(), title: title.trim(), date, diff: diff || "M", est: null, time: time || null, tb: 0, ta: 0 }] });
    showToast(date ? "Capturado con fecha ✓" : "Capturado en Algún día ✓", true);
  };
  const delAgenda = async (id) => saveData({ ...data, agenda: data.agenda.filter((a) => a.id !== id) });
  const setAgendaDate = async (id, date) => saveData({ ...data, agenda: data.agenda.map((a) => (a.id === id ? { ...a, date } : a)) });

  /* cierre */
  const resolvePending = async (task, action, date) => {
    if (action === "drop") { await dropTask(task); return; }
    await replanTask(task, action === "someday" ? null : action === "tomorrow" ? addDays(today, 1) : date);
  };
  const setTomorrowOne = async (title) => {
    const tmr = addDays(today, 1);
    let agenda = data.agenda.map((a) => (a.date === tmr ? { ...a, star: false } : a));
    const ex = agenda.find((a) => a.date === tmr && a.title === title);
    if (ex) agenda = agenda.map((a) => (a.id === ex.id ? { ...a, star: true } : a));
    else agenda = [...agenda, { id: uid(), title, date: tmr, star: true, diff: "P" }];
    await saveData({ ...data, agenda });
  };
  const closeDay = async () => { await saveDay({ ...day, closed: true, closedAt: new Date().toISOString() }); showToast("Tramo cerrado ✓ — a dormir", true); };

  const exportBackup = async () => {
    const out = { app: "recalcula", v: 3, exported: new Date().toISOString(), data };
    try { const r = await window.storage.get(dayKey(today)); out.day = r && r.value ? JSON.parse(r.value) : null; } catch (e) {}
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `recalcula-respaldo-${today}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("Respaldo exportado ✓", true);
  };
  const importBackup = async (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (!obj.data || !obj.data.v) throw new Error("formato");
      await saveData(migrate(obj.data));
      if (obj.day && obj.day.date) { try { await window.storage.set(dayKey(obj.day.date), JSON.stringify(obj.day)); if (obj.day.date === today) setDay(obj.day); } catch (e) {} }
      showToast("Respaldo importado ✓", true);
    } catch (e) { showToast("No se pudo importar ese archivo."); }
  };
  const resetAll = async () => {
    const sd = seedData();
    try { await window.storage.set(K_DATA, JSON.stringify(sd)); await window.storage.delete(dayKey(today)); } catch (e) {}
    setData(sd); setDay(null); setSheet(null);
    showToast("Datos reiniciados");
  };

  /* ============================ UI ============================ */
  if (loading) return (React.createElement('div', { className: "rc-root rc-center" ,}, React.createElement('style', null, CSS), React.createElement('div', { className: "mono faint" ,}, "levantando la bitácora…"  )));

  const pendingToday = day ? day.tasks.filter((t) => !t.done && t.status !== "moved") : [];
  const doneToday = day ? day.tasks.filter((t) => t.done) : [];
  const afterClose = nowMin() >= toMin(data.settings.close);
  const agendaToday = data.agenda.filter((a) => a.date === today);

  const DiffDot = ({ k }) => React.createElement('span', { className: "diff diff-" + k.toLowerCase(), title: DIFFS.find((d) => d.k === k).name,}, k);

  /* ---------- WIZARD ---------- */
  const renderWizard = () => {
    const w = wiz;
    const set = (p) => setWiz({ ...w, ...p });
    const cap = wizCap(w), load = wizLoad(w);
    return (
      React.createElement('div', { className: "pad",}
        , React.createElement('div', { className: "eyebrow",}, "DISEÑO DEL DÍA · PASO "     , w.step, " DE 3"  )
        , w.step === 1 && (React.createElement(React.Fragment, null
          , React.createElement('h1', { className: "h1",}, "¿Cuál es tu tarea #1?"    )
          , React.createElement('p', { className: "sub",}, "Una sola, la que hará valer el día. Irá a tu mejor hueco de la mañana como tarea profunda."                  )
          , React.createElement('input', { className: "input", value: w.t1, placeholder: "Ej.: Adaptar CV para Univalle"    , onChange: (e) => set({ t1: e.target.value }),} )
          , agendaToday.length > 0 && (
            React.createElement('div', { className: "chips",}
              , agendaToday.map((a) => (
                React.createElement('button', { key: a.id, className: "chip" + (w.t1 === a.title ? " on" : ""),
                  onClick: () => set({ t1: a.title, fromIds: [a.id], t1est: a.est || w.t1est }),}
                  , a.star ? "★ " : "", a.title
                )
              ))
            )
          )
          , React.createElement('div', { className: "row-end",}, React.createElement('button', { className: "btn pine" , disabled: !w.t1.trim(), onClick: () => set({ step: 2 }),}, "Seguir " , React.createElement(ChevronRight, { size: 16,} )))
        ))
        , w.step === 2 && (React.createElement(React.Fragment, null
          , React.createElement('h1', { className: "h1",}, "¿Cuánto crees que toma?"   )
          , React.createElement('p', { className: "sub",}, "Tu estimación honesta — yo la corrijo con tu factor ("          , factor, "×).")
          , React.createElement('div', { className: "chips",}, EST_CHIPS.map((m) => React.createElement('button', { key: m, className: "chip" + (w.t1est === m ? " on" : ""), onClick: () => set({ t1est: m }),}, fmtMin(m))))
          , React.createElement('div', { className: "calc mono" ,}, "estimas " , fmtMin(w.t1est), " → reservo "   , React.createElement('b', null, fmtMin(corrOf(w.t1est, factor))), " + colchón"  )
          , React.createElement('div', { className: "row-end",}
            , React.createElement('button', { className: "btn ghost" , onClick: () => set({ step: 1 }),}, "Atrás")
            , React.createElement('button', { className: "btn pine" , onClick: () => set({ step: 3 }),}, "Seguir " , React.createElement(ChevronRight, { size: 16,} ))
          )
        ))
        , w.step === 3 && (React.createElement(React.Fragment, null
          , React.createElement('h1', { className: "h1",}, "Añade el resto del día"    )
          , React.createElement('p', { className: "sub",}, "Con dificultad (el reparto la usa) y hora fija si la tiene. Tu tope planificable hoy: "                , fmtMin(cap), " — el resto es holgura, rutinas y citas."        )
          , agendaToday.filter((a) => !w.fromIds.includes(a.id) && !w.extras.some((x) => x.fromId === a.id)).length > 0 && (React.createElement(React.Fragment, null
            , React.createElement('div', { className: "eyebrow",}, "DE TU AGENDA DE HOY — TOCA PARA SUMAR"        )
            , React.createElement('div', { className: "chips",}
              , agendaToday.filter((a) => !w.fromIds.includes(a.id) && !w.extras.some((x) => x.fromId === a.id)).map((a) => (
                React.createElement('button', { key: a.id, className: "chip sm" , onClick: () => set({ extras: [...w.extras, { title: a.title, est: a.est || 30, diff: a.diff || "M", fixed: !!a.time, time: a.time || "09:00", tb: a.tb || 0, ta: a.ta || 0, fromId: a.id }] }),}, "+ "
                   , a.title, a.time ? " · " + a.time : ""
                )
              ))
            )
          ))
          , React.createElement('div', { className: "capbar" + (load > cap ? " over" : ""),}, React.createElement('div', { className: "fill", style: { width: `${clamp((load / cap) * 100, 0, 100)}%` },} ))
          , React.createElement('div', { className: "mono tiny faint"  ,}, fmtMin(load), " de "  , fmtMin(cap), " planificables" )
          , w.extras.map((x, i) => (
            React.createElement('div', { className: "mini-task", key: i,}
              , React.createElement(DiffDot, { k: x.diff,} )
              , React.createElement('span', { className: "grow",}, x.title, " " , React.createElement('span', { className: "mono tiny faint"  ,}, "· " , fmtMin(x.est), x.fixed ? " · " + x.time : ""))
              , x.fixed && React.createElement(Pin, { size: 13, className: "faint",} )
              , React.createElement('button', { className: "iconbtn", 'aria-label': "Quitar", onClick: () => set({ extras: w.extras.filter((_, j) => j !== i) }),}, React.createElement(X, { size: 15,} ))
            )
          ))
          , React.createElement('div', { className: "add-box",}
            , React.createElement('input', { className: "input", value: w.exTitle, placeholder: "Otra tarea…" , onChange: (e) => set({ exTitle: e.target.value }),} )
            , React.createElement('div', { className: "chips",}, EST_CHIPS.slice(0, 6).map((m) => React.createElement('button', { key: m, className: "chip sm" + (w.exEst === m ? " on" : ""), onClick: () => set({ exEst: m }),}, fmtMin(m))))
            , React.createElement('div', { className: "chips",}, DIFFS.map((d) => React.createElement('button', { key: d.k, className: "chip sm" + (w.exDiff === d.k ? " on" : ""), onClick: () => set({ exDiff: d.k }),}, React.createElement('span', { className: "diff diff-" + d.k.toLowerCase(),}, d.k), " " , d.name)))
            , React.createElement('div', { className: "chips",}
              , React.createElement('button', { className: "chip sm" + (w.exFixed ? " on" : ""), onClick: () => set({ exFixed: !w.exFixed }),}, React.createElement(Pin, { size: 12,} ), " Hora fija"  )
              , w.exFixed && React.createElement('input', { type: "time", className: "input inline" , value: w.exTime, onChange: (e) => set({ exTime: e.target.value }),} )
            )
            , w.exFixed && (
              React.createElement('div', { className: "chips",}
                , React.createElement('span', { className: "tiny faint" ,}, "Traslado:")
                , React.createElement('label', { className: "tiny faint" ,}, "ida " , React.createElement('input', { type: "number", min: "0", step: "5", className: "input inline" , style: { width: 58 }, value: w.exTb || 0, onChange: (e) => set({ exTb: Math.max(0, Number(e.target.value) || 0) }),} ), " min" )
                , React.createElement('label', { className: "tiny faint" ,}, "vuelta " , React.createElement('input', { type: "number", min: "0", step: "5", className: "input inline" , style: { width: 58 }, value: w.exTa || 0, onChange: (e) => set({ exTa: Math.max(0, Number(e.target.value) || 0) }),} ), " min" )
                , React.createElement('span', { className: "tiny faint" ,}, "· cita sin factor: dura lo que dura"       )
              )
            )
            , React.createElement('button', { className: "btn ghost sm"  , disabled: !w.exTitle.trim() || (!w.exFixed && load + corrOf(w.exEst, factor) + CUSHION > cap),
              onClick: () => {
                const ag = agendaToday.find((a) => a.title === w.exTitle.trim());
                set({ extras: [...w.extras, { title: w.exTitle.trim(), est: w.exEst, diff: w.exDiff, fixed: w.exFixed, time: w.exTime, tb: w.exTb || 0, ta: w.exTa || 0, fromId: ag ? ag.id : null }], exTitle: "", exFixed: false, exTb: 0, exTa: 0 });
              },}, React.createElement(Plus, { size: 15,} ), " Añadir" )
            , !w.exFixed && w.exTitle.trim() && load + corrOf(w.exEst, factor) + CUSHION > cap && (
              React.createElement('div', { className: "tiny flagc" ,}, "No cabe con holgura sana — déjala en agenda o quita algo. Esa es la protección."               )
            )
          )
          , React.createElement('div', { className: "row-end",}
            , React.createElement('button', { className: "btn ghost" , onClick: () => set({ step: 2 }),}, "Atrás")
            , React.createElement('button', { className: "btn pine" , onClick: finishWizard,}, "Generar horario "  , React.createElement(Flag, { size: 15,} ))
          )
        ))
      )
    );
  };

  /* ---------- HOY (horario generado) ---------- */
  const renderHoy = () => {
    if (wiz) return renderWizard();
    if (!day || !day.designed) {
      const rts = routinesFor(data, today, []);
      return (
        React.createElement('div', { className: "pad",}
          , yPending && React.createElement('button', { className: "banner flag" , onClick: rescueYesterday,}, React.createElement(Flag, { size: 15,} ), " Quedaron "  , yPending.tasks.length, " pendiente(s) de días anteriores — tocá para darles su cuándo hoy"           )
          , React.createElement('div', { className: "eyebrow",}, "HOY · "  , chainage(today))
          , React.createElement('h1', { className: "h1",}, "El horario de hoy no está trazado"      )
          , React.createElement('p', { className: "sub",}, "Tus rutinas de hoy ya reservan su lugar; el generador reparte el resto por energía, con colchones. El plan es una ruta, no un contrato."                        )
          , rts.map((r) => (
            React.createElement('div', { className: "mini-task", key: r.id,}, React.createElement(Repeat, { size: 14, className: "pinec",} ), React.createElement('span', { className: "grow",}, r.name), React.createElement('span', { className: "mono tiny faint"  ,}, asChain(r.s), " → "  , asChain(r.e)))
          ))
          , React.createElement('button', { className: "btn pine big"  , onClick: () => startWizard(null),}, React.createElement(Sun, { size: 17,} ), " Diseñar mi día"   )
        )
      );
    }
    if (day.closed) {
      const tmr = data.agenda.find((a) => a.date === addDays(today, 1) && a.star);
      return (
        React.createElement('div', { className: "pad",}, React.createElement('div', { className: "closedcard",}, React.createElement(Moon, { size: 26,} )
          , React.createElement('div', { className: "h2",}, "Tramo " , chainage(today), " cerrado" )
          , React.createElement('p', { className: "sub center" ,}, doneToday.length, " hecha(s) · lo pendiente ya tiene fecha."       , React.createElement('br', null ), "Trasnochar cobra intereses: mañana se rinde durmiendo."      )
          , tmr && React.createElement('div', { className: "mono tiny" ,}, "★ Mañana arrancas con: "    , tmr.title)
        ))
      );
    }

    const sch = buildSchedule(data, day);
    const now = nowMin();
    return (
      React.createElement('div', { className: "pad",}
        , yPending && React.createElement('button', { className: "banner flag" , onClick: rescueYesterday,}, React.createElement(Flag, { size: 15,} ), " " , yPending.tasks.length, " pendiente(s) de días anteriores — dales su cuándo"        )
        , afterClose && React.createElement('button', { className: "banner night" , onClick: () => setTab("cierre"),}, React.createElement(Moon, { size: 15,} ), " Pasadas las "   , data.settings.close, " lo que rinde es dormir — ir al cierre"         )
        , React.createElement('div', { className: "row spread" ,}
          , React.createElement('div', { className: "eyebrow", style: { margin: 0 },}, "HORARIO · DESDE "   , asChain(sch.anchor))
          , React.createElement('button', { className: "btn ghost sm"  , onClick: recalcNow,}, React.createElement(Flag, { size: 13,} ), " Recalcular desde ahora"   )
        )
        , sch.conflicts && sch.conflicts.length > 0 && (
          React.createElement('div', { className: "banner flag" , style: { cursor: "default" },}
            , React.createElement(Flag, { size: 15,} ), " " , React.createElement('span', null, "Choque de horario: "   , sch.conflicts.map(([a, b]) => `«${a.t ? a.t.title : a.r.name}» pisa a «${b.t ? b.t.title : b.r.name}»`).join(" · "), " — mueve una de las dos (lápiz)."       )
          )
        )
        , doneToday.length > 0 && (
          React.createElement('div', { className: "donestrip mono tiny"  ,}, "✓ hechas: "  , doneToday.map((t) => t.title).join(" · "))
        )
        , React.createElement('div', { className: "route",}
          , sch.items.map((it, i) => {
            const past = it.e <= now, active = it.s <= now && now < it.e;
            if (it.kind === "routine") {
              const r = data.routines.find((x) => x.id === it.r.id) || it.r;
              const log = (r.log[today] && r.log[today].steps) || [];
              const open = openR === r.id;
              return (
                React.createElement('div', { className: "station" + (active ? " now" : "") + (past ? " past" : ""), key: "r" + r.id,}
                  , React.createElement('div', { className: "node routine" ,} )
                  , React.createElement('div', { className: "block-card routinecard" ,}
                    , React.createElement('div', { className: "block-head", onClick: () => setOpenR(open ? null : r.id),}
                      , React.createElement('div', null
                        , React.createElement('div', { className: "eyebrow",}, React.createElement('span', { className: "mono",}, asChain(it.s), " → "  , asChain(it.e)), " · RUTINA"  )
                        , React.createElement('div', { className: "block-name",}, r.name, active && React.createElement('span', { className: "nowdot",}, " · ahora"  ))
                      )
                      , React.createElement('div', { className: "row",}
                        , r.steps.length > 0 && React.createElement('span', { className: "mono tiny faint"  ,}, log.length, "/", r.steps.length)
                        , open ? React.createElement(ChevronDown, { size: 16,} ) : React.createElement(ChevronRight, { size: 16,} )
                      )
                    )
                    , open && (React.createElement(React.Fragment, null
                      , r.steps.map((s) => (
                        React.createElement('div', { className: "task", key: s.id,}
                          , React.createElement('button', { className: "tickbox" + (log.includes(s.id) ? " on" : ""), 'aria-label': "Paso", onClick: () => toggleStep(r, s.id),}, log.includes(s.id) && React.createElement(Check, { size: 13, strokeWidth: 3,} ))
                          , React.createElement('span', { className: "grow" + (log.includes(s.id) ? " strike" : ""),}, s.text)
                        )
                      ))
                      , React.createElement('button', { className: "btn ghost sm"  , onClick: () => skipRoutineToday(r.id),}, "Hoy no aplica"  )
                    ))
                  )
                )
              );
            }
            const t = it.t;
            return (
              React.createElement('div', { className: "station" + (active ? " now" : "") + (past && !t.done ? " past" : ""), key: "t" + t.id,}
                , React.createElement('div', { className: "node" + (it.kind === "fixed" ? " fixed" : ""),} )
                , React.createElement('div', { className: "block-card",}
                  , React.createElement('div', { className: "row spread" ,}
                    , React.createElement('div', { className: "eyebrow", style: { margin: 0 },}
                      , React.createElement('span', { className: "mono",}, asChain(it.s), " → "  , asChain(it.e))
                      , it.kind === "fixed" && React.createElement('span', { className: "pinec",}, " · "  , React.createElement(Pin, { size: 11,} ), " HORA FIJA"  )
                    )
                    , React.createElement(DiffDot, { k: t.diff,} )
                  )
                  , React.createElement('div', { className: "task", style: { borderTop: "none" },}
                    , React.createElement('button', { className: "tickbox", 'aria-label': "Marcar hecha" , onClick: () => (t.fixed ? completeTask(t, 1) : setSheet({ type: "actual", task: t })),}, React.createElement('span', null ))
                    , React.createElement('span', { className: "grow",}, t.hl && React.createElement(Star, { size: 13, className: "hl-star",} ), " " , t.title, React.createElement('span', { className: "mono tiny faint"  ,}, " · "  , fmtMin(t.corr)))
                    , React.createElement('div', { className: "task-acts",}
                      , React.createElement('button', { className: "iconbtn", 'aria-label': "Tomó más" , title: "Tomó más (+30)"  , onClick: () => extendTask(t),}, React.createElement(Clock, { size: 15,} ))
                      , React.createElement('button', { className: "iconbtn", 'aria-label': "Editar", title: "Editar tarea" , onClick: () => setSheet({ type: "edit", task: t }),}, React.createElement(Pencil, { size: 15,} ))
                      , React.createElement('button', { className: "iconbtn", 'aria-label': "Replantear", title: "Replantear a otra fecha"   , onClick: () => setSheet({ type: "replan", task: t }),}, React.createElement(ArrowRight, { size: 15,} ))
                    )
                  )
                  , it.kind === "flex" && React.createElement('div', { className: "tiny faint" ,}, "+", CUSHION, "′ de colchón después"   )
                  , it.kind === "fixed" && ((it.t.tb || 0) > 0 || (it.t.ta || 0) > 0) && React.createElement('div', { className: "tiny faint" ,}, "cita a las "   , it.t.fixed, " · traslado "   , it.t.tb || 0, "′ ida / "   , it.t.ta || 0, "′ vuelta incluido"  )
                )
              )
            );
          })
        )
        , sch.overflow.length > 0 && (
          React.createElement('div', { className: "block-card overflowcard" ,}
            , React.createElement('div', { className: "eyebrow flagc" ,}, "NO CABEN HOY CON HOLGURA SANA ("      , sch.overflow.length, ")")
            , sch.overflow.map((t) => (
              React.createElement('div', { className: "task", key: t.id,}, React.createElement(DiffDot, { k: t.diff,} ), React.createElement('span', { className: "grow",}, t.title, " " , React.createElement('span', { className: "mono tiny faint"  ,}, "· " , fmtMin(t.corr)))
                , React.createElement('button', { className: "iconbtn", 'aria-label': "Replantear", onClick: () => setSheet({ type: "replan", task: t }),}, React.createElement(ArrowRight, { size: 15,} )))
            ))
            , React.createElement('div', { className: "tiny faint" ,}, "Que no quepan aquí y no a las 11 de la noche — eso es la app trabajando."                 )
          )
        )
        , React.createElement('button', { className: "btn ghost" , style: { marginTop: 10 }, onClick: () => setSheet({ type: "add" }),}, React.createElement(Plus, { size: 16,} ), " Añadir tarea al horario"    )
      )
    );
  };

  /* ---------- RUTINAS ---------- */
  const renderRutinas = () => (
    React.createElement('div', { className: "pad",}
      , React.createElement('div', { className: "eyebrow",}, "TU ESQUELETO · VARIABLES POR DÍA"     )
      , React.createElement('h1', { className: "h1",}, "Rutinas")
      , React.createElement('p', { className: "sub",}, "Franjas con hora, días propios y pasos adentro. El horario se construye alrededor de ellas. Edítalas cuando tu vida cambie — para eso son datos, no cemento."                          )
      , data.routines.map((r) => {
        const st = routineStats(r);
        return (
          React.createElement('div', { className: "habit", key: r.id,}
            , React.createElement('div', { className: "grow",}
              , React.createElement('div', { className: "mono tiny faint"  ,}, r.start, " · "  , fmtMin(r.dur), " · "  , r.days.length === 7 ? "TODOS LOS DÍAS" : r.days.map((d) => DOW1[d]).join(" "))
              , React.createElement('div', { className: "habit-name",}, r.name)
              , React.createElement('div', { className: "capbar thin" ,}, React.createElement('div', { className: "fill", style: { width: `${st.pct}%` },} ))
              , React.createElement('div', { className: "mono tiny faint"  ,}, "constancia " , st.pct, "% en sus últimos "    , st.act, " día(s) · "   , r.steps.length, " paso(s)" )
            )
            , React.createElement('button', { className: "iconbtn", 'aria-label': "Editar rutina" , onClick: () => setSheet({ type: "routine", routine: r }),}, React.createElement(Pencil, { size: 15,} ))
          )
        );
      })
      , React.createElement('button', { className: "btn pine" , onClick: () => setSheet({ type: "routine", routine: null }),}, React.createElement(Plus, { size: 16,} ), " Nueva rutina"  )
    )
  );

  /* ---------- PLAN (proyectos + agenda) ---------- */
  const renderPlan = () => {
    const groups = [
      { k: "Hoy", f: (a) => a.date === today },
      { k: "Mañana", f: (a) => a.date === addDays(today, 1) },
      { k: "Próximos días", f: (a) => a.date && a.date > addDays(today, 1) },
      { k: "Algún día", f: (a) => !a.date },
      { k: "Vencidos", f: (a) => a.date && a.date < today },
    ];
    return (
      React.createElement('div', { className: "pad",}
        , React.createElement('div', { className: "eyebrow",}, "PROYECTOS · DESCOMPONER PARA ARRANCAR"    )
        , React.createElement('h1', { className: "h1",}, "Plan")
        , data.projects.map((p) => React.createElement(ProjectCard, { key: p.id, project: p, onSave: upsertProject, onDelete: () => saveData({ ...data, projects: data.projects.filter((x) => x.id !== p.id) }), onSend: subToToday, DiffDot: DiffDot,} ))
        , React.createElement('button', { className: "btn ghost" , onClick: () => upsertProject({ id: uid(), name: "Nuevo proyecto", subs: [], open: true }),}, React.createElement(Plus, { size: 16,} ), " Nuevo proyecto"  )
        , React.createElement('div', { className: "eyebrow", style: { marginTop: 22 },}, "CAPTURA · TU MITAD SUPERIOR DE LA PLANA"       )
        , React.createElement(AgendaCapture, { onAdd: addAgenda, today: today,} )
        , groups.map((g) => {
          const items = data.agenda.filter(g.f).sort((a, b) => ((a.date || "9999") < (b.date || "9999") ? -1 : 1));
          if (!items.length) return null;
          return (
            React.createElement('div', { key: g.k, style: { marginTop: 14 },}
              , React.createElement('div', { className: "eyebrow",}, g.k.toUpperCase())
              , items.map((a) => (
                React.createElement('div', { className: "mini-task", key: a.id,}
                  , React.createElement(DiffDot, { k: a.diff || "M",} )
                  , React.createElement('span', { className: "grow",}, a.star ? "★ " : "", a.title, a.date && React.createElement('span', { className: "mono tiny faint"  ,}, " · "  , fmtHuman(a.date)), a.time && React.createElement('span', { className: "mono tiny pinec"  ,}, " · "  , a.time))
                  , React.createElement('button', { className: "iconbtn", 'aria-label': "Llevar a hoy"  , onClick: () => (!day || !day.designed) ? startWizard(a) : setSheet({ type: "add", prefill: { title: a.title, est: a.est || 30, diff: a.diff || "M", time: a.time || null, tb: a.tb || 0, ta: a.ta || 0 }, agendaId: a.id }),}, React.createElement(Route, { size: 15,} ))
                  , React.createElement('label', { className: "iconbtn", 'aria-label': "Cambiar fecha" ,}, React.createElement(CalendarIcon, null ), React.createElement('input', { type: "date", className: "hidden-date", onChange: (e) => e.target.value && setAgendaDate(a.id, e.target.value),} ))
                  , React.createElement('button', { className: "iconbtn", 'aria-label': "Eliminar", onClick: () => delAgenda(a.id),}, React.createElement(Trash2, { size: 15,} ))
                )
              ))
            )
          );
        })
      )
    );
  };

  /* ---------- CIERRE ---------- */
  const renderCierre = () => {
    const agendaTodayPend = data.agenda.filter((a) => a.date === today);
    const estSum = doneToday.reduce((s, t) => s + t.est, 0);
    const actSum = doneToday.reduce((s, t) => s + (t.actual || 0), 0);
    if (!day || !day.designed) return (
      React.createElement('div', { className: "pad",}
        , React.createElement('div', { className: "eyebrow",}, "CIERRE · "  , chainage(today))
        , React.createElement('h1', { className: "h1",}, "Hoy no hubo horario trazado"    )
        , React.createElement('p', { className: "sub",}, "Está bien. Captura lo que te dé vueltas, fija la #1 de mañana, y a dormir a las 22:00."                  )
        , React.createElement(TomorrowOne, { onSet: setTomorrowOne, showToast: showToast,} )
      )
    );
    if (day.closed) return (
      React.createElement('div', { className: "pad",}, React.createElement('div', { className: "closedcard",}, React.createElement(Moon, { size: 26,} )
        , React.createElement('div', { className: "h2",}, "Día cerrado ✓"  )
        , React.createElement('p', { className: "sub center" ,}, "Hecho: " , doneToday.length, " · Replanteado: "   , day.tasks.filter((t) => t.status === "moved").length, React.createElement('br', null ), "Factor personal: "  , React.createElement('b', { className: "mono",}, factor, "×"))
      ))
    );
    return (
      React.createElement('div', { className: "pad",}
        , React.createElement('div', { className: "eyebrow",}, "CIERRE DEL DÍA · 3 MIN · ANTES DE LAS "          , data.settings.close)
        , React.createElement('h1', { className: "h1",}, "Frontera del día"  )
        , React.createElement('p', { className: "sub",}, "Cada pendiente recibe su cuándo — así tu cabeza lo suelta esta noche. Trasnochar sale más caro: lo pagas mañana entero."                    )
        , pendingToday.length > 0 && (React.createElement(React.Fragment, null
          , React.createElement('div', { className: "eyebrow",}, "PENDIENTES POR RESOLVER ("   , pendingToday.length, ")")
          , pendingToday.map((t) => (
            React.createElement('div', { className: "pend", key: t.id,}
              , React.createElement('div', { className: "grow",}, t.hl && React.createElement(Star, { size: 13, className: "hl-star",} ), " " , t.title)
              , React.createElement('div', { className: "pend-acts",}
                , React.createElement('button', { className: "btn ghost sm"  , onClick: () => resolvePending(t, "tomorrow"),}, "Mañana")
                , React.createElement('label', { className: "btn ghost sm"  ,}, "Fecha", React.createElement('input', { type: "date", className: "hidden-date", min: today, onChange: (e) => e.target.value && resolvePending(t, "date", e.target.value),} ))
                , React.createElement('button', { className: "btn ghost sm"  , onClick: () => resolvePending(t, "someday"),}, "Algún día" )
                , React.createElement('button', { className: "btn ghost sm"  , onClick: () => resolvePending(t, "drop"),}, "Soltar")
              )
            )
          ))
        ))
        , agendaTodayPend.length > 0 && (React.createElement(React.Fragment, null
          , React.createElement('div', { className: "eyebrow",}, "EN AGENDA PARA HOY, SIN HORARIO ("      , agendaTodayPend.length, ")")
          , agendaTodayPend.map((a) => (
            React.createElement('div', { className: "pend", key: a.id,}
              , React.createElement('div', { className: "grow",}, a.star ? "★ " : "", a.title, a.time && React.createElement('span', { className: "mono tiny pinec"  ,}, " · "  , a.time))
              , React.createElement('div', { className: "pend-acts",}
                , React.createElement('button', { className: "btn ghost sm"  , onClick: () => setAgendaDate(a.id, addDays(today, 1)),}, "Mañana")
                , React.createElement('label', { className: "btn ghost sm"  ,}, "Fecha", React.createElement('input', { type: "date", className: "hidden-date", min: today, onChange: (e) => e.target.value && setAgendaDate(a.id, e.target.value),} ))
                , React.createElement('button', { className: "btn ghost sm"  , onClick: () => setAgendaDate(a.id, null),}, "Algún día" )
                , React.createElement('button', { className: "btn ghost sm"  , onClick: () => delAgenda(a.id),}, "Soltar")
              )
            )
          ))
        ))
        , pendingToday.length === 0 && agendaTodayPend.length === 0 && (React.createElement('div', { className: "banner pineb" ,}, React.createElement(Check, { size: 15,} ), " Todo resuelto — nada queda dando vueltas."       ))
        , doneToday.length > 0 && React.createElement('div', { className: "calc mono" ,}, "calibración de hoy: estimado "    , fmtMin(estSum), " · real "   , fmtMin(actSum), " · factor "   , factor, "×")
        , React.createElement(TomorrowOne, { onSet: setTomorrowOne, showToast: showToast,} )
        , React.createElement('button', { className: "btn night big"  , disabled: pendingToday.length > 0 || agendaTodayPend.length > 0, onClick: closeDay,}, React.createElement(Moon, { size: 17,} ), " Cerrar el día"   )
        , (pendingToday.length > 0 || agendaTodayPend.length > 0) && React.createElement('div', { className: "tiny faint center"  ,}, "Resuelve los pendientes para cerrar — es lo que apaga la ansiedad."           )
      )
    );
  };

  /* ---------- SHEETS ---------- */
  const renderSheet = () => {
    if (!sheet) return null;
    const close = () => setSheet(null);
    let body = null;
    if (sheet.type === "actual") {
      const t = sheet.task;
      body = (React.createElement(React.Fragment, null
        , React.createElement('div', { className: "h2",}, "¿Cuánto tomó de verdad?"   )
        , React.createElement('p', { className: "sub",}, "Estimaste " , fmtMin(t.est), ". La honestidad aquí afina tu factor."      )
        , React.createElement('div', { className: "chips col" ,}
          , React.createElement('button', { className: "chip", onClick: () => completeTask(t, 0.7),}, "Menos (~" , fmtMin(Math.round(t.est * 0.7)), ")")
          , React.createElement('button', { className: "chip", onClick: () => completeTask(t, 1),}, "Lo estimado ("  , fmtMin(t.est), ")")
          , React.createElement('button', { className: "chip", onClick: () => completeTask(t, 1.5),}, "Bastante más (~"  , fmtMin(Math.round(t.est * 1.5)), ")")
          , React.createElement('button', { className: "chip", onClick: () => completeTask(t, 2),}, "El doble (~"  , fmtMin(t.est * 2), ")")
        )
      ));
    }
    if (sheet.type === "add") body = React.createElement(AddTaskForm, { factor: factor, prefill: sheet.prefill, capInfo: dayCapInfo(), onAdd: async (title, est, diff, fixed, time, tb, ta) => { await addTask(title, est, diff, fixed, time, sheet.prefill && sheet.prefill.subRef, tb, ta); if (sheet.agendaId) delAgenda(sheet.agendaId); },} );
    if (sheet.type === "edit") body = React.createElement(AddTaskForm, { factor: factor, editMode: true, prefill: { title: sheet.task.title, est: sheet.task.est, diff: sheet.task.diff, time: sheet.task.fixed, tb: sheet.task.tb || 0, ta: sheet.task.ta || 0 }, onAdd: (title, est, diff, fixed, time, tb, ta) => updateTask(sheet.task.id, { title: title.trim(), est, diff, corr: fixed ? est : corrOf(est, factor), fixed: fixed ? time : null, tb: fixed ? (tb || 0) : 0, ta: fixed ? (ta || 0) : 0 }),} );
    if (sheet.type === "replan") body = (React.createElement(React.Fragment, null
      , React.createElement('div', { className: "h2",}, "¿Cuándo, entonces?" )
      , React.createElement('p', { className: "sub",}, "Replantear no es fallar — es darle su cuándo."        , sheet.task.fixed ? " La hora fija viaja con la tarea." : "")
      , React.createElement('div', { className: "chips col" ,}
        , React.createElement('button', { className: "chip", onClick: () => replanTask(sheet.task, addDays(today, 1)),}, "Mañana")
        , React.createElement('label', { className: "chip", style: { position: "relative" },}, "Otra fecha…" , React.createElement('input', { type: "date", className: "hidden-date", min: today, onChange: (e) => e.target.value && replanTask(sheet.task, e.target.value),} ))
        , React.createElement('button', { className: "chip", onClick: () => replanTask(sheet.task, null),}, "Algún día (sin fecha)"   )
        , React.createElement('button', { className: "chip", onClick: () => { dropTask(sheet.task); setSheet(null); },}, "Soltar — a veces es lo correcto"      )
      )
    ));
    if (sheet.type === "routine") body = React.createElement(RoutineForm, { routine: sheet.routine, onSave: upsertRoutine, onDelete: delRoutine,} );
    if (sheet.type === "settings") body = (React.createElement(React.Fragment, null
      , React.createElement('div', { className: "h2",}, "Ajustes")
      , React.createElement('div', { className: "mono tiny faint"  , style: { margin: "8px 0" },}, "Despertar " , data.settings.wake, " · Cierre "   , data.settings.close, " · Factor "   , factor, "× (" , data.calib.length, " mediciones)" )
      , React.createElement('p', { className: "sub",}, "Alarmas en tu teléfono: 06:00 «Diseña tu día» y 21:30 «Cierre del día»."            )
      , React.createElement('div', { className: "row", style: { gap: 8, margin: "10px 0", flexWrap: "wrap" },}
        , React.createElement('button', { className: "btn ghost sm"  , onClick: exportBackup,}, "Exportar respaldo" )
        , React.createElement('label', { className: "btn ghost sm"  , style: { position: "relative" },}, "Importar respaldo" , React.createElement('input', { type: "file", accept: ".json,application/json", className: "hidden-date", onChange: importBackup,} ))
      )
      , React.createElement('button', { className: "btn ghost sm"  , onClick: () => { if (window.confirm("¿Borrar TODOS los datos de Recalcula?")) resetAll(); },}, React.createElement(Trash2, { size: 14,} ), " Reiniciar todos los datos"    )
    ));
    return (
      React.createElement('div', { className: "sheet-mask", onClick: close,}
        , React.createElement('div', { className: "sheet", onClick: (e) => e.stopPropagation(),}
          , React.createElement('button', { className: "iconbtn sheet-x" , 'aria-label': "Cerrar", onClick: close,}, React.createElement(X, { size: 17,} ))
          , body
        )
      )
    );
  };

  return (
    React.createElement('div', { className: "rc-root",}
      , React.createElement('style', null, CSS)
      , React.createElement('header', { className: "rc-header",}
        , React.createElement('div', null
          , React.createElement('div', { className: "brand",}, "RECALCULA")
          , React.createElement('div', { className: "mono tiny faint"  ,}, fmtHuman(today), " · PR "   , chainage(today))
        )
        , React.createElement('div', { className: "row",}
          , React.createElement('span', { className: "factor mono" , title: "Tu factor de corrección"   ,}, factor, "×")
          , React.createElement('button', { className: "iconbtn", 'aria-label': "Ajustes", onClick: () => setSheet({ type: "settings" }),}, React.createElement(Settings, { size: 17,} ))
        )
      )
      , React.createElement('main', { className: "rc-main",}
        , tab === "hoy" && renderHoy()
        , tab === "rutinas" && renderRutinas()
        , tab === "plan" && renderPlan()
        , tab === "cierre" && renderCierre()
      )
      , toast && React.createElement('div', { className: "toast" + (toast.ok ? " flag" : ""),}, toast.msg)
      , renderSheet()
      , React.createElement('nav', { className: "tabbar",}
        , React.createElement('button', { className: "tabbtn" + (tab === "hoy" ? " on" : ""), onClick: () => setTab("hoy"),}, React.createElement(Route, { size: 19,} ), React.createElement('span', null, "Hoy"))
        , React.createElement('button', { className: "tabbtn" + (tab === "rutinas" ? " on" : ""), onClick: () => setTab("rutinas"),}, React.createElement(Repeat, { size: 19,} ), React.createElement('span', null, "Rutinas"))
        , React.createElement('button', { className: "tabbtn" + (tab === "plan" ? " on" : ""), onClick: () => setTab("plan"),}, React.createElement(ClipboardList, { size: 19,} ), React.createElement('span', null, "Plan"))
        , React.createElement('button', { className: "tabbtn" + (tab === "cierre" ? " on" : ""), onClick: () => setTab("cierre"),}, React.createElement(Moon, { size: 19,} ), React.createElement('span', null, "Cierre"))
      )
    )
  );
}

/* ---------- subcomponentes con estado propio ---------- */
function CalendarIcon() { return React.createElement('svg', { width: "15", height: "15", viewBox: "0 0 24 24"   , fill: "none", stroke: "currentColor", strokeWidth: "2",}, React.createElement('rect', { x: "3", y: "4", width: "18", height: "18", rx: "2",} ), React.createElement('path', { d: "M16 2v4M8 2v4M3 10h18"   ,} )); }

function AddTaskForm({ factor, prefill, onAdd, capInfo, editMode }) {
  const [title, setTitle] = useState(prefill ? prefill.title : "");
  const [est, setEst] = useState(prefill && prefill.est ? prefill.est : 30);
  const [diff, setDiff] = useState(prefill && prefill.diff ? prefill.diff : "M");
  const [fixed, setFixed] = useState(!!(prefill && prefill.time));
  const [time, setTime] = useState(prefill && prefill.time ? prefill.time : "16:00");
  const [tb, setTb] = useState(prefill && prefill.tb ? prefill.tb : 0);
  const [ta, setTa] = useState(prefill && prefill.ta ? prefill.ta : 0);
  const over = !editMode && capInfo && !fixed && capInfo.load + corrOf(est, factor) + CUSHION > capInfo.cap;
  return (React.createElement(React.Fragment, null
    , React.createElement('div', { className: "h2",}, editMode ? "Editar tarea" : "Añadir al horario")
    , React.createElement('input', { className: "input", value: title, placeholder: "¿Qué tarea?" , onChange: (e) => setTitle(e.target.value),} )
    , React.createElement('div', { className: "chips",}, EST_CHIPS.slice(0, 6).map((m) => React.createElement('button', { key: m, className: "chip sm" + (est === m ? " on" : ""), onClick: () => setEst(m),}, fmtMin(m))))
    , React.createElement('div', { className: "chips",}, DIFFS.map((d) => React.createElement('button', { key: d.k, className: "chip sm" + (diff === d.k ? " on" : ""), onClick: () => setDiff(d.k),}, React.createElement('span', { className: "diff diff-" + d.k.toLowerCase(),}, d.k), " " , d.name)))
    , React.createElement('div', { className: "chips",}
      , React.createElement('button', { className: "chip sm" + (fixed ? " on" : ""), onClick: () => setFixed(!fixed),}, React.createElement(Pin, { size: 12,} ), " Hora fija"  )
      , fixed && React.createElement('input', { type: "time", className: "input inline" , value: time, onChange: (e) => setTime(e.target.value),} )
    )
    , fixed && (
      React.createElement('div', { className: "chips",}
        , React.createElement('span', { className: "tiny faint" ,}, "Traslado:")
        , React.createElement('label', { className: "tiny faint" ,}, "ida " , React.createElement('input', { type: "number", min: "0", step: "5", className: "input inline" , style: { width: 58 }, value: tb, onChange: (e) => setTb(Math.max(0, Number(e.target.value) || 0)),} ), " min" )
        , React.createElement('label', { className: "tiny faint" ,}, "vuelta " , React.createElement('input', { type: "number", min: "0", step: "5", className: "input inline" , style: { width: 58 }, value: ta, onChange: (e) => setTa(Math.max(0, Number(e.target.value) || 0)),} ), " min" )
      )
    )
    , React.createElement('div', { className: "calc mono" ,}, fixed ? React.createElement(React.Fragment, null, "cita: reservo "  , fmtMin(est), " tal cual"  , tb > 0 || ta > 0 ? ` + ${tb}′/${ta}′ de traslado` : "", " — sin factor: una cita dura lo que dura"         ) : React.createElement(React.Fragment, null, "reservo " , fmtMin(corrOf(est, factor)), " (factor "  , factor, "×)"))
    , over && React.createElement('div', { className: "tiny flagc" ,}, "Ojo: esto pasa tu tope de holgura sana. Puedes añadirla igual — pero esa presión es la de tu vieja agenda."                    )
    , React.createElement('button', { className: "btn " + (over ? "ghost" : "pine"), disabled: !title.trim(), onClick: () => onAdd(title, est, diff, fixed, time, tb, ta),}, React.createElement(Plus, { size: 15,} ), " " , editMode ? "Guardar cambios" : over ? "Añadir igual" : "Añadir")
  ));
}

function RoutineForm({ routine, onSave, onDelete }) {
  const [r, setR] = useState(routine || { id: uid(), name: "", start: "07:00", dur: 30, days: [1, 2, 3, 4, 5], steps: [], log: {}, created: todayStr() });
  const [stepText, setStepText] = useState("");
  const toggleDay = (d) => setR({ ...r, days: r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d].sort() });
  return (React.createElement(React.Fragment, null
    , React.createElement('div', { className: "h2",}, routine ? "Editar rutina" : "Nueva rutina")
    , React.createElement('input', { className: "input", value: r.name, placeholder: "Nombre (ej.: Rutina de mañana)"    , onChange: (e) => setR({ ...r, name: e.target.value }),} )
    , React.createElement('div', { className: "row", style: { gap: 10, margin: "6px 0" },}
      , React.createElement('label', { className: "tiny faint" ,}, "Inicia " , React.createElement('input', { type: "time", className: "input inline" , value: r.start, onChange: (e) => setR({ ...r, start: e.target.value }),} ))
    )
    , React.createElement('div', { className: "eyebrow",}, "DURACIÓN")
    , React.createElement('div', { className: "chips",}, DUR_CHIPS.map((m) => React.createElement('button', { key: m, className: "chip sm" + (r.dur === m ? " on" : ""), onClick: () => setR({ ...r, dur: m }),}, fmtMin(m))))
    , React.createElement('div', { className: "eyebrow",}, "DÍAS (aquí vive la variabilidad)"    )
    , React.createElement('div', { className: "chips",}, DOW1.map((d, i) => React.createElement('button', { key: i, className: "chip sm" + (r.days.includes(i) ? " on" : ""), onClick: () => toggleDay(i),}, d)))
    , React.createElement('div', { className: "eyebrow",}, "PASOS")
    , r.steps.map((s) => (
      React.createElement('div', { className: "mini-task", key: s.id,}, React.createElement('span', { className: "grow",}, s.text)
        , React.createElement('button', { className: "iconbtn", 'aria-label': "Quitar paso" , onClick: () => setR({ ...r, steps: r.steps.filter((x) => x.id !== s.id) }),}, React.createElement(X, { size: 14,} )))
    ))
    , React.createElement('div', { className: "row", style: { gap: 6 },}
      , React.createElement('input', { className: "input", value: stepText, placeholder: "Añadir paso…" , onChange: (e) => setStepText(e.target.value),} )
      , React.createElement('button', { className: "btn ghost sm"  , disabled: !stepText.trim(), onClick: () => { setR({ ...r, steps: [...r.steps, { id: uid(), text: stepText.trim() }] }); setStepText(""); },}, React.createElement(Plus, { size: 14,} ))
    )
    , React.createElement('div', { className: "row-end",}
      , routine && React.createElement('button', { className: "btn ghost sm"  , onClick: () => onDelete(r.id),}, React.createElement(Trash2, { size: 14,} ), " Eliminar" )
      , React.createElement('button', { className: "btn pine" , disabled: !r.name.trim() || !r.days.length, onClick: () => onSave(r),}, "Guardar rutina" )
    )
  ));
}

function ProjectCard({ project, onSave, onDelete, onSend, DiffDot }) {
  const [open, setOpen] = useState(!!project.open);
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState(project.name);
  const [t, setT] = useState(""); const [est, setEst] = useState(30); const [diff, setDiff] = useState("M");
  const pendSubs = project.subs.filter((s) => !s.done);
  return (
    React.createElement('div', { className: "habit", style: { flexDirection: "column", alignItems: "stretch", gap: 6 },}
      , React.createElement('div', { className: "row spread" , onClick: () => setOpen(!open), style: { cursor: "pointer" },}
        , editName ? (
          React.createElement('input', { className: "input", value: name, autoFocus: true, onClick: (e) => e.stopPropagation(), onChange: (e) => setName(e.target.value),
            onBlur: () => { setEditName(false); onSave({ ...project, name: name.trim() || project.name, open: undefined }); },} )
        ) : (
          React.createElement('div', { className: "habit-name", onClick: (e) => { e.stopPropagation(); setEditName(true); },}, project.name, " " , React.createElement(Pencil, { size: 12, className: "faint",} ))
        )
        , React.createElement('div', { className: "row",}, React.createElement('span', { className: "mono tiny faint"  ,}, project.subs.filter((s) => s.done).length, "/", project.subs.length), open ? React.createElement(ChevronDown, { size: 16,} ) : React.createElement(ChevronRight, { size: 16,} ))
      )
      , open && (React.createElement(React.Fragment, null
        , project.subs.map((s) => (
          React.createElement('div', { className: "task", key: s.id,}
            , React.createElement(DiffDot, { k: s.diff,} )
            , React.createElement('span', { className: "grow" + (s.done ? " strike" : ""),}, s.title, " " , React.createElement('span', { className: "mono tiny faint"  ,}, "· " , fmtMin(s.est)))
            , !s.done && React.createElement('button', { className: "iconbtn", 'aria-label': "Al día de hoy"   , title: "Al horario de hoy"   , onClick: () => onSend(project, s),}, React.createElement(Route, { size: 15,} ))
            , React.createElement('button', { className: "iconbtn", 'aria-label': "Quitar", onClick: () => onSave({ ...project, subs: project.subs.filter((x) => x.id !== s.id) }),}, React.createElement(Trash2, { size: 14,} ))
          )
        ))
        , React.createElement('div', { className: "add-box",}
          , React.createElement('input', { className: "input", value: t, placeholder: "Subtarea pequeña y arrancable…"   , onChange: (e) => setT(e.target.value),} )
          , React.createElement('div', { className: "chips",}, SUB_CHIPS.map((m) => React.createElement('button', { key: m, className: "chip sm" + (est === m ? " on" : ""), onClick: () => setEst(m),}, fmtMin(m))))
          , React.createElement('div', { className: "chips",}, DIFFS.map((d) => React.createElement('button', { key: d.k, className: "chip sm" + (diff === d.k ? " on" : ""), onClick: () => setDiff(d.k),}, d.k, " " , d.name)))
          , React.createElement('div', { className: "tiny faint" ,}, "Regla de oro: nada mayor a 90 min — lo grande paraliza, lo pequeño arranca."              )
          , React.createElement('button', { className: "btn ghost sm"  , disabled: !t.trim(), onClick: () => { onSave({ ...project, subs: [...project.subs, { id: uid(), title: t.trim(), est, diff, done: false }] }); setT(""); },}, React.createElement(Plus, { size: 14,} ), " Añadir subtarea"  )
        )
        , pendSubs.length === 0 && project.subs.length > 0 && React.createElement('div', { className: "tiny pinec" ,}, "Proyecto sin pendientes ✓"   )
        , React.createElement('button', { className: "btn ghost sm"  , onClick: onDelete,}, React.createElement(Trash2, { size: 13,} ), " Eliminar proyecto"  )
      ))
    )
  );
}

function AgendaCapture({ onAdd, today }) {
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState("someday");
  const [date, setDate] = useState("");
  const [diff, setDiff] = useState("M");
  const [fx, setFx] = useState(false);
  const [time, setTime] = useState("09:00");
  const submit = () => {
    if (!title.trim()) return;
    const d = mode === "today" ? today : mode === "tomorrow" ? addDays(today, 1) : mode === "date" ? date : null;
    if (mode === "date" && !d) return;
    onAdd(title, d, diff, fx ? time : null);
    setTitle(""); setFx(false);
  };
  return (
    React.createElement('div', { className: "add-box",}
      , React.createElement('input', { className: "input", value: title, placeholder: "Anota y suéltalo de la cabeza…"     , onChange: (e) => setTitle(e.target.value),} )
      , React.createElement('div', { className: "chips",}
        , React.createElement('button', { className: "chip sm" + (mode === "today" ? " on" : ""), onClick: () => setMode("today"),}, "Hoy")
        , React.createElement('button', { className: "chip sm" + (mode === "tomorrow" ? " on" : ""), onClick: () => setMode("tomorrow"),}, "Mañana")
        , React.createElement('button', { className: "chip sm" + (mode === "date" ? " on" : ""), onClick: () => setMode("date"),}, "Fecha…")
        , React.createElement('button', { className: "chip sm" + (mode === "someday" ? " on" : ""), onClick: () => setMode("someday"),}, "Algún día" )
      )
      , React.createElement('div', { className: "chips",}, DIFFS.map((d) => React.createElement('button', { key: d.k, className: "chip sm" + (diff === d.k ? " on" : ""), onClick: () => setDiff(d.k),}, d.k)))
      , React.createElement('div', { className: "chips",}
        , React.createElement('button', { className: "chip sm" + (fx ? " on" : ""), onClick: () => setFx(!fx),}, React.createElement(Pin, { size: 12,} ), " Hora fija"  )
        , fx && React.createElement('input', { type: "time", className: "input inline" , value: time, onChange: (e) => setTime(e.target.value),} )
      )
      , mode === "date" && React.createElement('input', { type: "date", className: "input", min: today, value: date, onChange: (e) => setDate(e.target.value),} )
      , React.createElement('button', { className: "btn ghost sm"  , disabled: !title.trim(), onClick: submit,}, React.createElement(Plus, { size: 15,} ), " Capturar" )
    )
  );
}

function TomorrowOne({ onSet, showToast }) {
  const [v, setV] = useState("");
  const [done, setDone] = useState(false);
  return (
    React.createElement('div', { className: "add-box", style: { marginTop: 14 },}
      , React.createElement('div', { className: "eyebrow",}, "★ TU #1 DE MAÑANA (OPCIONAL)"     )
      , done ? React.createElement('div', { className: "tiny pinec" ,}, "★ Lista. Mañana el diseño del día empieza solo."        ) : (React.createElement(React.Fragment, null
        , React.createElement('input', { className: "input", value: v, placeholder: "La tarea que hará valer mañana…"     , onChange: (e) => setV(e.target.value),} )
        , React.createElement('button', { className: "btn ghost sm"  , disabled: !v.trim(), onClick: async () => { await onSet(v.trim()); setDone(true); showToast("★ #1 de mañana fijada", true); },}, React.createElement(Star, { size: 14,} ), " Fijar" )
      ))
    )
  );
}

/* ---------- estilos ---------- */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');
.rc-root{
  --paper:#F1F3EE; --grid:#DCE2D8; --ink:#20261F; --faint:#6B7568;
  --pine:#2C5A49; --pine-soft:#E2EAE4; --flag:#D6336C; --flag-soft:#FBE7EF;
  --night:#25313B; --card:#FBFCFA; --line:#CBD3C7;
  min-height:100vh; background-color:var(--paper);
  background-image:repeating-linear-gradient(0deg,var(--grid) 0 1px,transparent 1px 26px),repeating-linear-gradient(90deg,var(--grid) 0 1px,transparent 1px 26px);
  color:var(--ink); font-family:'IBM Plex Sans',system-ui,sans-serif; font-size:15px; line-height:1.45; padding-bottom:76px;}
.rc-root *{box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
.rc-center{display:flex;align-items:center;justify-content:center;}
.mono{font-family:'IBM Plex Mono',monospace;}
.tiny{font-size:11.5px;}.faint{color:var(--faint);}.center{text-align:center;}
.pinec{color:var(--pine);}.flagc{color:var(--flag);}
.grow{flex:1;min-width:0;}
.row{display:flex;align-items:center;gap:8px;}
.row.spread{justify-content:space-between;}
.row-end{display:flex;justify-content:flex-end;gap:8px;margin-top:16px;}
.strike{text-decoration:line-through;color:var(--faint);}
.rc-header{position:sticky;top:0;z-index:20;display:flex;justify-content:space-between;align-items:center;padding:12px 16px 10px;background:rgba(241,243,238,.92);backdrop-filter:blur(6px);border-bottom:1.5px solid var(--ink);}
.brand{font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:21px;letter-spacing:.14em;}
.factor{font-size:12px;border:1px solid var(--line);border-radius:4px;padding:2px 7px;background:var(--card);}
.rc-main{max-width:560px;margin:0 auto;}
.pad{padding:16px;}
.eyebrow{font-family:'Barlow Condensed',sans-serif;font-weight:600;font-size:12.5px;letter-spacing:.13em;color:var(--faint);text-transform:uppercase;margin-bottom:4px;display:flex;align-items:center;gap:4px;flex-wrap:wrap;}
.h1{font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:29px;line-height:1.08;margin:2px 0 6px;}
.h2{font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:21px;margin:0 0 6px;}
.sub{color:var(--faint);font-size:13.5px;margin:0 0 14px;}
.route{border-left:2px solid var(--ink);margin-left:7px;padding-left:16px;margin-top:10px;}
.station{position:relative;margin-bottom:14px;}
.station.past{opacity:.55;}
.node{position:absolute;left:-24px;top:16px;width:12px;height:12px;border-radius:50%;background:var(--paper);border:2.5px solid var(--ink);}
.node.routine{border-radius:3px;}
.node.fixed{background:var(--ink);}
.station.now .node{background:var(--pine);border-color:var(--pine);}
.nowdot{color:var(--pine);font-size:12px;font-weight:600;}
.block-card{background:var(--card);border:1.5px solid var(--ink);border-radius:10px;padding:11px 12px 9px;box-shadow:3px 3px 0 rgba(32,38,31,.14);}
.routinecard{border-style:solid;background:var(--pine-soft);}
.overflowcard{border-color:var(--flag);margin-top:14px;}
.block-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;cursor:pointer;}
.block-name{font-family:'Barlow Condensed',sans-serif;font-weight:600;font-size:18px;}
.capbar{height:7px;background:var(--pine-soft);border-radius:4px;margin:8px 0 3px;overflow:hidden;}
.capbar.thin{height:5px;margin:6px 0 3px;}
.capbar .fill{height:100%;background:var(--pine);border-radius:4px;transition:width .35s ease;}
.capbar.over .fill{background:var(--flag);}
.task{display:flex;align-items:center;gap:9px;padding:7px 0;border-top:1px dashed var(--line);}
.task-acts{display:flex;gap:2px;}
.tickbox{width:22px;height:22px;min-width:22px;border:2px solid var(--ink);border-radius:6px;background:var(--card);display:flex;align-items:center;justify-content:center;color:#fff;cursor:pointer;padding:0;}
.tickbox.on{background:var(--pine);border-color:var(--pine);}
.hl-star{color:#B8860B;vertical-align:-2px;}
.diff{font-family:'IBM Plex Mono',monospace;font-size:10.5px;font-weight:500;border-radius:4px;padding:1px 5px;border:1px solid;}
.diff-p{color:#fff;background:var(--pine);border-color:var(--pine);}
.diff-m{color:var(--pine);background:var(--pine-soft);border-color:var(--pine);}
.diff-l{color:var(--faint);background:transparent;border-color:var(--line);}
.mini-task{display:flex;align-items:center;gap:8px;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:9px 10px;margin:6px 0;width:100%;text-align:left;font-size:14px;color:var(--ink);}
.pend{background:var(--card);border:1.5px solid var(--ink);border-radius:10px;padding:10px 12px;margin:8px 0;}
.pend-acts{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;}
.habit{display:flex;gap:11px;align-items:flex-start;background:var(--card);border:1.5px solid var(--ink);border-radius:10px;padding:12px;margin:10px 0;box-shadow:3px 3px 0 rgba(32,38,31,.14);}
.habit-name{font-weight:600;font-size:15px;margin:1px 0 2px;}
.btn{display:inline-flex;align-items:center;gap:7px;font-family:'Barlow Condensed',sans-serif;font-weight:600;font-size:16px;letter-spacing:.05em;border-radius:8px;padding:9px 16px;cursor:pointer;border:1.5px solid var(--ink);background:var(--card);color:var(--ink);}
.btn:disabled{opacity:.4;cursor:default;}
.btn.big{width:100%;justify-content:center;font-size:18px;padding:13px;margin-top:12px;}
.btn.sm{font-size:14px;padding:6px 11px;}
.btn.pine{background:var(--pine);border-color:var(--pine);color:#fff;}
.btn.night{background:var(--night);border-color:var(--night);color:#fff;}
.btn.ghost{background:transparent;}
.iconbtn{border:none;background:transparent;color:var(--ink);padding:6px;border-radius:7px;cursor:pointer;display:inline-flex;align-items:center;position:relative;}
.iconbtn:active{background:var(--pine-soft);}
.chips{display:flex;flex-wrap:wrap;gap:7px;margin:8px 0;align-items:center;}
.chips.col{flex-direction:column;align-items:stretch;}
.chip{border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:7px 13px;font-size:13.5px;cursor:pointer;text-align:left;display:inline-flex;align-items:center;gap:5px;}
.chip.sm{padding:5px 10px;font-size:12.5px;}
.chip.on{border-color:var(--pine);background:var(--pine-soft);font-weight:600;}
.input{width:100%;border:1.5px solid var(--ink);border-radius:8px;background:var(--card);color:var(--ink);padding:10px 12px;font-size:15px;font-family:inherit;margin:4px 0;}
.input.inline{width:auto;padding:5px 8px;margin:0;font-size:13px;}
.input:focus{outline:2px solid var(--pine);outline-offset:1px;}
.add-box{border:1.5px dashed var(--line);border-radius:10px;padding:10px;margin:8px 0;background:rgba(251,252,250,.7);}
.calc{font-size:12.5px;background:var(--pine-soft);border-radius:6px;padding:7px 10px;margin:8px 0;}
.donestrip{background:var(--pine-soft);border-radius:7px;padding:6px 10px;margin:8px 0;color:var(--pine);}
.banner{display:flex;width:100%;align-items:center;gap:8px;border-radius:9px;padding:10px 12px;font-size:13.5px;border:1.5px solid;cursor:pointer;margin-bottom:12px;text-align:left;font-family:inherit;}
.banner.flag{background:var(--flag-soft);border-color:var(--flag);color:var(--flag);animation:pulse 2.2s ease-in-out 2;}
.banner.night{background:#E7EBEF;border-color:var(--night);color:var(--night);}
.banner.pineb{background:var(--pine-soft);border-color:var(--pine);color:var(--pine);cursor:default;}
@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.012)}}
@media (prefers-reduced-motion:reduce){.banner.flag{animation:none}.capbar .fill{transition:none}}
.closedcard{background:var(--night);color:#EDF1F4;border-radius:14px;padding:26px 18px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;box-shadow:4px 4px 0 rgba(32,38,31,.2);margin-top:8px;}
.closedcard .sub{color:#B9C4CC;}
.closedcard .h2{color:#fff;}
.sheet-mask{position:fixed;inset:0;background:rgba(32,38,31,.45);z-index:40;display:flex;align-items:flex-end;justify-content:center;}
.sheet{background:var(--paper);width:100%;max-width:560px;border-radius:16px 16px 0 0;border-top:2px solid var(--ink);padding:18px 16px 26px;position:relative;max-height:82vh;overflow-y:auto;}
.sheet-x{position:absolute;top:10px;right:10px;}
.hidden-date{position:absolute;inset:0;opacity:0;width:100%;cursor:pointer;}
.toast{position:fixed;bottom:84px;left:50%;transform:translateX(-50%);z-index:50;background:var(--ink);color:var(--paper);border-radius:8px;padding:9px 15px;font-size:13px;max-width:88%;text-align:center;}
.toast.flag{background:var(--pine);}
.tabbar{position:fixed;bottom:0;left:0;right:0;z-index:30;display:flex;background:var(--card);border-top:2px solid var(--ink);}
.tabbtn{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:9px 0 10px;border:none;background:transparent;color:var(--faint);cursor:pointer;font-family:'Barlow Condensed',sans-serif;font-size:12.5px;letter-spacing:.08em;font-weight:600;}
.tabbtn.on{color:var(--pine);}
.tabbtn.on span{border-bottom:2px solid var(--pine);}
`;



ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(Recalcula));
