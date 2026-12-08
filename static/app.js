// Frontline UI — vanilla JS, talks to the FastAPI backend.
// Sections (Home · Radar · Library · Deadlines · Ideas · Projects) are switched from the top nav;
// this file holds the shared helpers and the Radar, the others live in their own files and register
// themselves in `Sections`.
// Radar navigation model: Topic (pills) → View (New / All / Starred) → optional Subtopic → cards → Reader panel.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Markdown → sanitized HTML, with LaTeX math ($$…$$, \[…\], \(…\), $…$) rendered by KaTeX.
// Math is pulled out before marked runs (so `_`, `*`, `\\` aren't eaten as Markdown) and put back after
// sanitizing; KaTeX escapes its input, so its output is safe to splice in.
const MATH_RE = /(`+)[\s\S]*?\1|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?=[^\s$])((?:\\\$|[^$\n])+?)(?<=[^\s\\])\$(?!\d)/g;
const md = (s) => {
  if (!(window.marked && window.DOMPurify)) return `<pre>${esc(s)}</pre>`;
  const math = [];
  let src = String(s || "");
  if (window.katex) {
    src = src.replace(MATH_RE, (m, ticks, dbl, brk, par, inl) => {
      if (ticks) return m; // leave code spans alone
      const tex = dbl ?? brk ?? par ?? inl, display = dbl != null || brk != null;
      let html;
      try { html = katex.renderToString(tex.trim(), { displayMode: display, throwOnError: false }); }
      catch { return m; }
      math.push(html);
      return `KATEXSLOT${math.length - 1}END`;
    });
  }
  const out = DOMPurify.sanitize(marked.parse(src));
  return math.length ? out.replace(/KATEXSLOT(\d+)END/g, (_, i) => math[+i]) : out;
};

const PAGE = 60;
const RELEVANT_MIN = 5;
const SECTIONS = ["home", "radar", "library", "deadlines", "ideas", "projects"];
const Sections = {};  // name -> { show(), search(q), onKey(e), placeholder }
const state = {
  section: "radar",
  topics: [], sweeps: [], status: null,
  topicId: null, view: "new", subtopic: null, q: "", sweepId: null,
  sort: "relevance", relevantOnly: true,
  items: [], total: 0, offset: 0,
  sel: -1,            // keyboard-selected card index
  readerIdx: -1,      // index of the paper open in the reader (-1 = closed)
  readerTab: "summary",
  polling: null, wasRunning: false,
};
const dives = new Map();  // paper id -> markdown
const savedToLibrary = new Set();  // radar paper ids already in the library
const chats = new Map();  // paper id -> [{q, a}]

// ---------------------------------------------------------------- prefs

function setTextSize(v) {  // scales the whole UI; --zoom keeps viewport-height panels inside the window
  const root = document.documentElement;
  root.style.zoom = v === "1" ? "" : v;
  root.style.setProperty("--zoom", root.style.zoom || 1);
}

try {
  const saved = JSON.parse(localStorage.getItem("frontline:prefs") || "{}");
  if (saved.sort) state.sort = saved.sort;
  if (typeof saved.relevantOnly === "boolean") state.relevantOnly = saved.relevantOnly;
  if (saved.theme) document.documentElement.dataset.theme = saved.theme;
  if (saved.textSize) setTextSize(saved.textSize);
  if (saved.section === "conferences") saved.section = "deadlines";  // renamed
  if (SECTIONS.includes(saved.section)) state.section = saved.section;
} catch {}
function savePrefs() {
  try {
    localStorage.setItem("frontline:prefs", JSON.stringify({
      sort: state.sort, relevantOnly: state.relevantOnly, theme: document.documentElement.dataset.theme || "",
      textSize: document.documentElement.style.zoom || "", section: state.section,
    }));
  } catch {}
}
// small per-section preferences (layout, sort, …) live under their own key
function pref(key, value) {
  try {
    const all = JSON.parse(localStorage.getItem("frontline:ui") || "{}");
    if (value === undefined) return all[key];
    all[key] = value;
    localStorage.setItem("frontline:ui", JSON.stringify(all));
  } catch {}
  return value;
}

// ---------------------------------------------------------------- helpers

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).detail || msg; } catch {}
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return res.json();
}
function toast(msg, ms = 2600) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}
function fmtDate(iso) {
  if (!iso) return "";
  if (iso.length === 4) return iso;  // Google Scholar only gives the year
  const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
  return isNaN(d) ? iso : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined });
}
function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
const minRel = () => (state.relevantOnly ? RELEVANT_MIN : 0);
const scoreClass = (r) => (r >= 7 ? "hi" : r >= 4 ? "md" : "lo");
const topicName = (id) => state.topics.find((t) => t.id === id)?.name || "";
const isPerson = (t) => t?.kind === "researcher";
const nameKey = (n) => String(n || "").toLowerCase().replace(/[^a-z]/g, "");
const initials = (n) => String(n || "").split(/[\s-]+/).filter(Boolean).map((w) => w[0]).filter((c) => /\p{Lu}/u.test(c)).slice(0, 2).join("") || "?";
// initials, covered by their Google Scholar photo when we know their profile (the photo hides itself if missing)
const avatar = (n, scholarId) => `<span class="avatar" aria-hidden="true">${esc(initials(n))}${scholarId
  ? `<img src="/api/scholar/${encodeURIComponent(scholarId)}/photo" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>`;
const compact = (n) => (n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n ?? 0));
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const lines = (v) => String(v || "").split("\n").map((s) => s.trim()).filter(Boolean);
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// Time left until a UTC ISO instant: { text: "12d 4h", cls: "urgent" | "soon" | "later" | "past" }
function countdown(iso) {
  const ms = new Date(iso) - Date.now();
  if (ms <= 0) return { text: "passed", cls: "past" };
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  const text = d >= 2 ? `${d}d ${h % 24}h` : h >= 1 ? `${h}h ${m % 60}m` : `${m}m`;
  return { text, cls: d < 7 ? "urgent" : d < 30 ? "soon" : "later" };
}
const fmtDay = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const fmtWhen = (iso) => new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
// A task due date (YYYY-MM-DD) relative to today: { text, cls }
function dueInfo(due) {
  if (!due) return null;
  const days = Math.round((new Date(due + "T00:00:00") - new Date(todayISO() + "T00:00:00")) / 864e5);
  if (days < 0) return { text: `${-days}d overdue`, cls: "overdue" };
  if (days === 0) return { text: "Today", cls: "today" };
  if (days === 1) return { text: "Tomorrow", cls: "soon" };
  if (days < 7) return { text: new Date(due + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" }), cls: "soon" };
  return { text: fmtDate(due), cls: "" };
}

// ---------------------------------------------------------------- drawer (library papers, idea editor)

function openDrawer(top, body, { ask = false } = {}) {
  $("#drawerTop").innerHTML = top;
  $("#drawerBody").innerHTML = body;
  $("#drawerAsk").hidden = !ask;
  $("#drawerBody").scrollTop = 0;
  $("#drawer").classList.add("open");
  $("#drawer").setAttribute("aria-hidden", "false");
  $("#drawerScrim").hidden = false;
  document.body.classList.add("reader-open");
}
function closeDrawer() {
  if (!$("#drawer").classList.contains("open")) return;
  $("#drawer").classList.remove("open");
  $("#drawer").setAttribute("aria-hidden", "true");
  $("#drawerScrim").hidden = true;
  document.body.classList.remove("reader-open");
  $("#drawer").dispatchEvent(new Event("drawerclose"));
}
const drawerOpen = () => $("#drawer").classList.contains("open");

// ---------------------------------------------------------------- sections

function showSection(name, { push = true } = {}) {
  if (name === "conferences") name = "deadlines";  // old links and bookmarks
  if (!SECTIONS.includes(name)) name = "radar";
  closeReader();
  closeDrawer();
  state.section = name;
  savePrefs();
  document.body.dataset.section = name;
  $$("main.page").forEach((m) => (m.hidden = m.dataset.section !== name));
  $$(".layout > aside[data-for]").forEach((a) => (a.hidden = a.dataset.for !== name));
  $$("#sectionNav .section-link").forEach((a) => a.classList.toggle("active", a.dataset.section === name));
  const s = Sections[name];
  $("#search").placeholder = s?.placeholder || "Search papers…";
  $("#search").value = name === "radar" ? state.q : (s?.q || "");
  if (push && location.hash !== `#${name}`) history.replaceState(null, "", `#${name}`);
  s?.show?.();
}

async function patchPaper(p, body) {
  const updated = await api(`/api/papers/${p.id}`, { method: "PATCH", body });
  const i = state.items.findIndex((x) => x.id === p.id);
  if (i >= 0) state.items[i] = updated;
  const el = $(`.card[data-id="${p.id}"]`);
  if (el) el.outerHTML = cardHTML(updated, i);
  refreshCounts();
  return updated;
}

// ---------------------------------------------------------------- status & sweep

async function loadStatus() {
  state.status = await api("/api/status");
  renderSweep(state.status.sweep);
  if (state.status.sweep.running) startPolling();
}

function renderSweep(sw) {
  const running = !!sw?.running;
  const btn = $("#sweepBtn");
  btn.disabled = running;
  btn.classList.toggle("running", running);
  $("#sweepLabel").textContent = running ? "Sweeping…" : "Sweep now";
  $("#progress").hidden = !running;
  if (!running) return;
  const phases = { searching: "Searching arXiv, Semantic Scholar & OpenAlex…", summarizing: "Reading & summarizing new papers…", digest: "Writing your briefing…", notifying: "Sending notifications…" };
  $("#progressPhase").textContent = phases[sw.phase] || "Working…";
  const total = sw.to_summarize || 0;
  $("#progressCount").textContent = total ? `${sw.summarized} of ${total} papers` : "";
  const pct = sw.phase === "digest" || sw.phase === "notifying" ? 96 : total ? 10 + 85 * (sw.summarized / total) : 6;
  $("#progressBar").style.width = `${pct}%`;
  $("#progressLog").textContent = (sw.log || []).slice(-1)[0] || "";
}

async function startSweep() {
  if ("Notification" in window && Notification.permission === "default") {
    try { await Notification.requestPermission(); } catch {}
  }
  try {
    renderSweep(await api("/api/sweep", { method: "POST", body: {} }));
    startPolling();
  } catch (e) { toast(e.message); }
}

function startPolling() {
  state.wasRunning = true;
  clearInterval(state.polling);
  state.polling = setInterval(async () => {
    let sw;
    try { sw = await api("/api/sweep/status"); } catch { return; }
    renderSweep(sw);
    if (!sw.running) {
      clearInterval(state.polling);
      if (state.wasRunning) onSweepDone(sw);
      state.wasRunning = false;
    }
  }, 1500);
}

async function onSweepDone(sw) {
  const n = sw.new || 0;
  toast(n ? `Found ${n} new paper${n === 1 ? "" : "s"}` : "No new papers since the last sweep", 4000);
  if (n && "Notification" in window && Notification.permission === "granted" && document.hidden) {
    const note = new Notification(`Frontline: ${n} new paper${n === 1 ? "" : "s"}`, { body: "Your research briefing is ready.", tag: "frontline-sweep" });
    note.onclick = () => { window.focus(); note.close(); };
  }
  Object.assign(state, { view: "new", sweepId: null, subtopic: null });
  await refreshAll();
}

// ---------------------------------------------------------------- topics, tabs, subtopics

async function loadTopics() {
  state.topics = await api(`/api/topics?min_relevance=${minRel()}`);
  renderTopics();
  renderSubtopics();
}

function renderTopics() {
  const totalNew = state.topics.reduce((a, t) => a + t.unread_count, 0);
  const pill = (id, name, n, t) => `
    <button class="topic-pill ${state.topicId === id ? "active" : ""} ${isPerson(t) ? "person" : ""} ${t && !t.enabled ? "paused" : ""}" data-topic="${id ?? ""}"
      ${isPerson(t) ? `title="Papers from ${esc(name)}'s lab${t.profile?.institution ? ` · ${esc(t.profile.institution)}` : ""}"` : ""}>
      ${isPerson(t) ? avatar(name, t.profile?.scholar_id) : ""}${esc(name)}${t && !t.enabled ? ` <span class="off">paused</span>` : ""}${n ? `<span class="dot" title="${n} new">${n}</span>` : ""}
    </button>`;
  const shown = state.topics;
  const current = state.topics.find((t) => t.id === state.topicId && !isPerson(t));
  // keyword topics in the pill row; followed researchers in the left sidebar
  $("#topics").innerHTML = (state.topics.length > 1 ? pill(null, "All", totalNew) : "") +
    shown.filter((t) => !isPerson(t)).map((t) => pill(t.id, t.name, t.unread_count, t)).join("") +
    (current ? `<button class="topic-pill add" id="editTopicPill" title="Edit search phrases, subtopics, or pause/delete this topic">✎ Edit “${esc(current.name)}”</button>` : "") +
    `<button class="topic-pill add" id="addTopicPill" title="Add a research topic">+ Topic</button>`;
  const people = shown.filter(isPerson);
  $("#people").innerHTML = people.map((t) => `
    <button class="person-row ${state.topicId === t.id ? "active" : ""} ${t.enabled ? "" : "paused"}" data-topic="${t.id}"
      title="Papers from ${esc(t.name)}'s lab${t.profile?.institution ? ` · ${esc(t.profile.institution)}` : ""}">
      ${avatar(t.name, t.profile?.scholar_id)}
      <span class="person-main"><span class="person-name">${esc(t.name)}</span>${t.profile?.institution ? `<span class="person-inst">${esc(t.profile.institution)}</span>` : ""}</span>
      ${t.unread_count ? `<span class="dot" title="${t.unread_count} new">${t.unread_count}</span>` : ""}
    </button>`).join("") +
    (people.length ? "" : `<p class="people-empty">Follow a researcher to see every paper from their lab.</p>`) +
    `<button class="person-row add" id="followPill" title="Follow a researcher's lab">+ Researcher</button>`;
  renderProfile();
  // with a single topic there is no "All" pill; treat it as selected
  if (state.topics.length === 1 && state.topicId === null) $(".topic-pill[data-topic]")?.classList.add("active");
}

function renderSubtopics() {
  const t = state.topics.find((x) => x.id === state.topicId);
  const subs = t ? t.subtopics : [...new Set(state.topics.flatMap((x) => x.subtopics))];
  $("#subtopics").hidden = !subs.length;
  $("#subtopics").innerHTML = `<button class="chip ${!state.subtopic ? "active" : ""}" data-sub="">Everything</button>` +
    subs.map((s) => `<button class="chip ${state.subtopic === s ? "active" : ""}" data-sub="${esc(s)}">${esc(s)}</button>`).join("");
}

async function refreshCounts() {
  const p = new URLSearchParams({ min_relevance: minRel() });
  if (state.topicId) p.set("topic_id", state.topicId);
  const c = await api(`/api/counts?${p}`);
  $("#countNew").textContent = c.new || "";
  $("#countAll").textContent = c.all || "";
  $("#countStarred").textContent = c.starred || "";
  $$("#viewTabs .tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.view === state.view);
    t.setAttribute("aria-selected", t.dataset.view === state.view);
  });
  state.counts = c;
  // keep topic pill badges in sync without a full reload
  api(`/api/topics?min_relevance=${minRel()}`).then((ts) => { state.topics = ts; renderTopics(); });
}

// ---------------------------------------------------------------- briefing

async function loadBriefing() {
  state.sweeps = await api("/api/sweeps");
  const done = state.sweeps.filter((s) => s.status === "done" && s.digest);
  const shown = state.sweepId ? state.sweeps.find((s) => s.id === state.sweepId) : done[0];
  $("#briefing").hidden = !shown?.digest;
  if (!shown?.digest) return;
  const headline = (shown.digest.match(/\*\*(.+?)\*\*/) || [])[1];
  $("#briefingSummary").innerHTML =
    `<b>${shown.stats?.new ?? 0} new papers</b> · ${timeAgo(shown.started_at)}` +
    (headline ? ` · Top pick: ${esc(headline)}` : "");
  $("#briefingMd").innerHTML = md(shown.digest);
  $("#historySelect").innerHTML = `<option value="">All papers</option>` + state.sweeps
    .filter((s) => s.status === "done")
    .map((s) => `<option value="${s.id}" ${state.sweepId === s.id ? "selected" : ""}>${new Date(s.started_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · ${s.stats?.new ?? 0} new${s.trigger === "scheduled" ? " (auto)" : ""}</option>`)
    .join("");
}

// ---------------------------------------------------------------- feed

function queryString(offset) {
  const p = new URLSearchParams({ sort: state.sort, min_relevance: minRel(), limit: PAGE, offset });
  if (state.topicId) p.set("topic_id", state.topicId);
  if (state.subtopic) p.set("subtopic", state.subtopic);
  if (state.q) p.set("q", state.q);
  if (state.view === "new") p.set("unread", "true");
  if (state.view === "starred") p.set("starred", "true");
  if (state.sweepId) p.set("sweep_id", state.sweepId);
  return p.toString();
}

async function loadPapers(append = false) {
  const offset = append ? state.offset + PAGE : 0;
  const data = await api(`/api/papers?${queryString(offset)}`);
  state.offset = offset;
  state.total = data.total;
  state.items = append ? state.items.concat(data.items) : data.items;
  if (!append) state.sel = -1;
  renderFeed();
  const ex = new URLSearchParams();
  if (state.sweepId) ex.set("sweep_id", state.sweepId);
  if (state.view === "starred") ex.set("starred", "true");
  if (state.topicId) ex.set("topic_id", state.topicId);
  $("#exportBtn").href = `/api/export.md?${ex}`;
}

// Short author list (HTML). On a followed researcher's paper, always show them, in bold:
// PIs are usually last author, so a plain "first 3 +N" would hide them.
function authorLine(p) {
  const t = state.topics.find((x) => x.id === p.topic_id);
  const pi = isPerson(t) ? p.authors.findIndex((a) => nameKey(a) === nameKey(t.name)) : -1;
  const fmt = (a, j) => (j === pi ? `<b class="pi">${esc(a)}</b>` : esc(a));
  const n = p.authors.length;
  if (n <= 3) return p.authors.map(fmt).join(", ");
  if (pi < 3) return `${p.authors.slice(0, 3).map(fmt).join(", ")} +${n - 3}`;
  return `${p.authors.slice(0, 2).map(fmt).join(", ")}, … ${fmt(p.authors[pi], pi)} <span title="${n} authors">+${n - 3}</span>`;
}

function cardHTML(p, i) {
  const s = p.summary || {};
  const authors = authorLine(p);
  const tags = (s.subtopics || []).filter((x) => x !== "Other").slice(0, 3);
  return `
  <article class="card ${p.is_read ? "read" : ""} ${i === state.sel ? "selected" : ""}" data-id="${p.id}" data-idx="${i}" tabindex="-1">
    <div class="card-meta">
      <span class="score ${scoreClass(p.relevance)}" title="Relevance to your topic">${p.relevance}/10</span>
      ${!p.is_read ? `<span class="new">NEW</span>` : ""}
      <span>${fmtDate(p.published)}</span>
      ${!state.topicId && state.topics.length > 1 ? `<span>·</span><span class="topic">${esc(topicName(p.topic_id))}</span>` : ""}
    </div>
    <h3>${esc(p.title)}</h3>
    <div class="authors">${authors}</div>
    <p class="tldr">${esc(s.tldr || "")}</p>
    ${s.key_points?.length ? `<ul class="points">${s.key_points.slice(0, 3).map((k) => `<li>${esc(k)}</li>`).join("")}</ul>` : ""}
    ${tags.length || p.code_url ? `<div class="tags">${tags.map((x) => `<span class="tag">${esc(x)}</span>`).join("")}${p.code_url ? `<span class="tag">code</span>` : ""}</div>` : ""}
    <div class="card-foot">
      <button class="act ${p.starred ? "on" : ""}" data-act="star" title="${p.starred ? "Unstar" : "Star"} (s)">${p.starred ? "★ Starred" : "☆ Star"}</button>
      <button class="act" data-act="read" title="Toggle read (u)">${p.is_read ? "Mark unread" : "✓ Done"}</button>
      <button class="act open" data-act="open">Open ›</button>
    </div>
  </article>`;
}

function renderFeed() {
  const bits = [];
  if (state.sweepId) bits.push(`from one sweep <button class="text-btn" data-clear="sweep">show all</button>`);
  if (state.q) bits.push(`matching “${esc(state.q)}” <button class="text-btn" data-clear="q">clear</button>`);
  $("#feedStatus").innerHTML = state.items.length
    ? `${state.total} paper${state.total === 1 ? "" : "s"}${bits.length ? " · " + bits.join(" · ") : ""}`
    : bits.join(" · ");
  $("#grid").innerHTML = state.items.map(cardHTML).join("");
  $("#moreBtn").hidden = state.items.length >= state.total;
  renderEmpty();
}

function renderEmpty() {
  const el = $("#empty");
  el.hidden = state.items.length > 0;
  if (state.items.length) return;
  const anyPapers = state.topics.some((t) => t.paper_count);
  if (!state.topics.length) {
    el.innerHTML = `<h3>Nothing to follow yet</h3><p>Add a research topic or follow a researcher, then sweep for the latest papers.</p>
      <button class="primary-btn" data-empty="topic">+ Add a topic</button>`;
  } else if (!anyPapers) {
    el.innerHTML = `<h3>No papers yet</h3><p>Sweep arXiv, Semantic Scholar and OpenAlex for the latest work in your topics.</p>
      <button class="primary-btn" data-empty="sweep">⟳ Sweep now</button>`;
  } else if (state.q || state.subtopic || state.sweepId) {
    el.innerHTML = `<h3>Nothing matches</h3><p>No papers fit these filters.</p><button class="primary-btn" data-empty="clear">Clear filters</button>`;
  } else if (state.view === "new") {
    el.innerHTML = `<h3>You're all caught up</h3><p>No unread papers${state.relevantOnly ? " above 5/10 relevance" : ""}. Sweep again later, or browse everything.</p>
      <button class="primary-btn" data-empty="all">See all papers</button>`;
  } else if (state.view === "starred") {
    el.innerHTML = `<h3>No starred papers</h3><p>Press ☆ Star on a paper (or <kbd>s</kbd>) to save it here.</p>`;
  } else {
    el.innerHTML = `<h3>No papers here</h3><p>${state.relevantOnly ? "Turn off “Relevant only” to see lower-scored papers." : "Try another topic."}</p>`;
  }
}

function select(i, scroll = true) {
  if (!state.items.length) return;
  state.sel = Math.max(0, Math.min(i, state.items.length - 1));
  $$(".card.selected").forEach((c) => c.classList.remove("selected"));
  const el = $(`.card[data-idx="${state.sel}"]`);
  if (el) { el.classList.add("selected"); if (scroll) el.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
}

async function onCardClick(e) {
  const card = e.target.closest(".card");
  if (!card) return;
  const i = +card.dataset.idx;
  const p = state.items[i];
  const act = e.target.closest("[data-act]")?.dataset.act;
  select(i, false);
  if (act === "star") return patchPaper(p, { starred: !p.starred });
  if (act === "read") return patchPaper(p, { is_read: !p.is_read });
  openReader(i);
}

// ---------------------------------------------------------------- reader

function bibtex(p) {
  const first = (p.authors[0] || "anon").split(" ").pop().toLowerCase().replace(/[^a-z]/g, "");
  const year = (p.published || "").slice(0, 4);
  const word = (p.title.match(/[A-Za-z]{4,}/) || ["paper"])[0].toLowerCase();
  const fields = [
    `  title = {${p.title}}`, `  author = {${p.authors.join(" and ")}}`, year && `  year = {${year}}`,
    p.arxiv_id && `  eprint = {${p.arxiv_id}}`, p.arxiv_id && `  archivePrefix = {arXiv}`,
    p.doi && `  doi = {${p.doi}}`, p.venue && !p.arxiv_id && `  journal = {${p.venue}}`, `  url = {${p.url}}`,
  ].filter(Boolean);
  return `@${p.arxiv_id ? "misc" : "article"}{${first}${year}${word},\n${fields.join(",\n")}\n}`;
}

function openReader(i) {
  const p = state.items[i];
  if (!p) return;
  state.readerIdx = i;
  select(i, false); // the panel covers the grid; scroll to the card on close instead
  const s = p.summary || {};
  $("#rMeta").innerHTML = `
    <span class="score ${scoreClass(p.relevance)}">${p.relevance}/10</span>
    <span>${fmtDate(p.published)}</span><span>·</span><span>${esc(p.sources.join(" + "))}</span>
    ${p.venue && p.venue !== "arXiv" ? `<span>·</span><span>${esc(p.venue)}</span>` : ""}
    ${state.topics.length > 1 ? `<span>·</span><span>${esc(topicName(p.topic_id))}</span>` : ""}`;
  $("#rTitle").textContent = p.title;
  $("#rAuthors").textContent = p.authors.join(", ");
  $("#rLinks").innerHTML = `
    <a class="primary-btn" href="${esc(p.url)}" target="_blank" rel="noopener">Open paper ↗</a>
    ${p.pdf_url ? `<a class="ghost-btn" href="${esc(p.pdf_url)}" target="_blank" rel="noopener">PDF</a>` : ""}
    ${p.code_url ? `<a class="ghost-btn" href="${esc(p.code_url)}" target="_blank" rel="noopener">Code</a>` : ""}
    <button class="ghost-btn" id="rCite">Copy citation</button>
    <button class="ghost-btn ${savedToLibrary.has(p.id) ? "on" : ""}" id="rSave" title="Download the PDF into your library folder">${savedToLibrary.has(p.id) ? "✓ In library" : "⤓ Save to library"}</button>
    <button class="ghost-btn" id="rIdea" title="Start an idea that links this paper">💡 New idea</button>`;
  const sec = (title, body) => (body ? `<div class="sec"><h4>${title}</h4><p>${esc(body)}</p></div>` : "");
  $("#rSummary").innerHTML = `
    <p class="tldr-big">${esc(s.tldr || "")}</p>
    ${s.key_points?.length ? `<div class="sec"><h4>Key points</h4><ul>${s.key_points.map((k) => `<li>${esc(k)}</li>`).join("")}</ul></div>` : ""}
    ${sec("Problem", s.problem)}${sec("Method", s.method)}${sec("Results", s.results)}
    ${sec("Why it matters", s.why_it_matters)}${sec("Limitations", s.limitations)}
    ${s.relevance_reason ? `<div class="sec why"><b>Why ${p.relevance}/10:</b> ${esc(s.relevance_reason)}</div>` : ""}
    ${p.abstract ? `<details class="sec"><summary><h4 style="display:inline">Original abstract</h4></summary><p class="abstract">${esc(p.abstract)}</p></details>` : ""}`;
  renderReaderActions(p);
  $("#readerPos").textContent = `${i + 1} of ${state.total}`;
  $("#prevBtn").disabled = i === 0;
  $("#nextBtn").disabled = i >= state.total - 1;
  $("#rDive").innerHTML = dives.has(p.id) ? md(dives.get(p.id)) : "";
  renderChat();
  switchReaderTab(state.readerTab === "dive" && !dives.has(p.id) ? "summary" : state.readerTab);
  $("#readerScroll").scrollTop = 0;
  $("#reader").classList.add("open");
  $("#reader").setAttribute("aria-hidden", "false");
  $("#scrim").hidden = false;
  document.body.classList.add("reader-open");
  if (!p.is_read) patchPaper(p, { is_read: true }).then((u) => { if (state.readerIdx === i) renderReaderActions(u); });
}

function renderReaderActions(p) {
  $("#rStar").textContent = p.starred ? "★ Starred" : "☆ Star";
  $("#rStar").classList.toggle("on", !!p.starred);
  $("#rRead").textContent = p.is_read ? "Mark unread" : "Mark read";
}

function closeReader() {
  const wasOpen = state.readerIdx >= 0;
  state.readerIdx = -1;
  $("#reader").classList.remove("open");
  $("#reader").setAttribute("aria-hidden", "true");
  $("#scrim").hidden = true;
  document.body.classList.remove("reader-open");
  if (wasOpen) $(`.card[data-idx="${state.sel}"]`)?.scrollIntoView({ block: "nearest" });
}

async function stepReader(delta) {
  let i = state.readerIdx + delta;
  if (i >= state.items.length && state.items.length < state.total) await loadPapers(true);
  if (i >= 0 && i < state.items.length) openReader(i);
}

function switchReaderTab(name) {
  state.readerTab = name;
  $$(".rtab").forEach((t) => t.classList.toggle("active", t.dataset.rtab === name));
  $$(".rpanel").forEach((p) => (p.hidden = p.dataset.rpanel !== name));
  $("#askForm").hidden = name !== "ask";
  if (name === "dive") loadDive(false);
  if (name === "ask") setTimeout(() => $("#askInput").focus(), 50);
}

async function loadDive(refresh) {
  const p = state.items[state.readerIdx];
  if (!p || (dives.has(p.id) && !refresh)) return;
  $("#rRegen").hidden = true;
  $("#rDive").innerHTML = `<div class="loading">${esc(state.status?.provider || "The AI")} is reading the full paper — this can take a minute…</div>`;
  try {
    const { markdown } = await api(`/api/papers/${p.id}/deep-dive${refresh ? "?refresh=true" : ""}`, { method: "POST" });
    if (state.status?.ai) dives.set(p.id, markdown);
    if (state.items[state.readerIdx]?.id !== p.id) return;
    $("#rDive").innerHTML = md(markdown);
    $("#rRegen").hidden = !state.status?.ai;
  } catch (e) { $("#rDive").innerHTML = `<p>Couldn't generate the deep dive: ${esc(e.message)}</p>`; }
}

const SUGGESTIONS = ["What's the key idea in plain words?", "What setup did they use?", "How does it compare to prior work?", "What are the main limitations?"];

function renderChat(pending) {
  const p = state.items[state.readerIdx];
  if (!p) return;
  const hist = chats.get(p.id) || [];
  $("#rChat").innerHTML = (!hist.length && !pending
    ? `<p class="hint">${esc(state.status?.provider || "The AI")} reads the full PDF when it's available and answers questions about it.</p>
       <div class="suggest">${SUGGESTIONS.map((q) => `<button class="chip" data-suggest="${esc(q)}">${esc(q)}</button>`).join("")}</div>`
    : "") +
    hist.map((t) => `<div class="msg q">${esc(t.q)}</div><div class="msg a md">${md(t.a)}</div>`).join("") +
    (pending ? `<div class="msg q">${esc(pending)}</div><div class="msg a"><span class="loading">Thinking…</span></div>` : "");
  $("#readerScroll").scrollTop = 1e6;
}

async function ask(q) {
  const p = state.items[state.readerIdx];
  if (!q || !p) return;
  $("#askInput").value = "";
  renderChat(q);
  try {
    const hist = chats.get(p.id) || [];
    const { answer } = await api(`/api/papers/${p.id}/ask`, { method: "POST", body: { question: q, history: hist } });
    chats.set(p.id, [...hist, { q, a: answer }]);
  } catch (err) { toast(err.message); }
  if (state.items[state.readerIdx]?.id === p.id) renderChat();
}

// Open one Radar paper in the reader from another section (Home, an idea's linked papers…)
async function openRadarPaper(id) {
  showSection("radar");
  let i = state.items.findIndex((p) => p.id === id);
  if (i < 0) {
    Object.assign(state, { view: "all", topicId: null, subtopic: null, q: "", sweepId: null, relevantOnly: false });
    $("#search").value = "";
    $("#relevantOnly").checked = false;
    renderTopics(); renderSubtopics();
    await Promise.all([loadPapers(), refreshCounts()]);
    while ((i = state.items.findIndex((p) => p.id === id)) < 0 && state.items.length < state.total) await loadPapers(true);
  }
  if (i >= 0) openReader(i);
}

async function saveToLibrary(p, btn) {
  if (savedToLibrary.has(p.id)) return showSection("library");
  btn.disabled = true;
  btn.textContent = "Downloading…";
  try {
    const r = await api(`/api/library/from-paper/${p.id}`, { method: "POST", body: {} });
    savedToLibrary.add(p.id);
    toast(r.already ? "Already in your library" : `Saved to your library as ${r.filename}`, 4000);
    btn.textContent = "✓ In library";
    btn.classList.add("on");
  } catch (e) {
    toast(e.message, 6000);
    btn.textContent = "⤓ Save to library";
    if (/library folder/.test(e.message)) showSection("library");
  }
  btn.disabled = false;
}

// ---------------------------------------------------------------- settings & topic editor

function openSettings() {
  const root = document.documentElement;
  $("#setTheme").value = root.dataset.theme || "";
  $("#setTextSize").value = root.style.zoom || "1";
  const s = state.status || {};
  const envKey = { OpenAI: "OPENAI_API_KEY", Gemini: "GEMINI_API_KEY" }[s.provider] || "ANTHROPIC_API_KEY";
  const row = (name, on, value) => `<div class="setting-row"><span>${name}</span><span class="${on ? "ok" : "off-val"}">${value}</span></div>`;
  $("#statusBox").innerHTML =
    row("AI summaries", s.ai, s.ai ? `${esc(s.provider)} · ${esc(s.model)}` : `Off: add ${envKey}`) +
    row("Phone / email alerts", s.channels?.length, s.channels?.length ? esc(s.channels.join(", ")) : "Off: set NTFY_TOPIC or SMTP_*") +
    row("Automatic sweeps", s.auto_sweep_hours > 0, s.auto_sweep_hours > 0 ? `Every ${s.auto_sweep_hours} h` : "Off: set FRONTLINE_AUTO_SWEEP_HOURS");
  $("#settingsModal").showModal();
}

function openTopicEditor(topic) {
  const f = $("#topicForm");
  f.reset();
  $("#tmTitle").textContent = topic ? `Edit “${topic.name}”` : "Add a topic";
  $("#tmDelete").hidden = !topic;
  f.dataset.id = topic?.id ?? "";
  if (topic) {
    f.name.value = topic.name;
    f.description.value = topic.description;
    f.queries.value = topic.queries.join("\n");
    f.subtopics.value = topic.subtopics.join("\n");
    f.arxiv_categories.value = topic.arxiv_categories.join(", ");
    f.lookback_days.value = topic.lookback_days;
    f.enabled.checked = !!topic.enabled;
  }
  $("#topicModal").showModal();
}

async function saveTopic(e) {
  e.preventDefault();
  const f = e.target;
  const lines = (v) => v.split("\n").map((s) => s.trim()).filter(Boolean);
  const body = {
    name: f.name.value.trim(), description: f.description.value.trim(),
    queries: lines(f.queries.value), subtopics: lines(f.subtopics.value),
    arxiv_categories: f.arxiv_categories.value.split(",").map((s) => s.trim()).filter(Boolean),
    lookback_days: +f.lookback_days.value || 7, enabled: f.enabled.checked,
  };
  try {
    const id = f.dataset.id;
    const t = await api(id ? `/api/topics/${id}` : "/api/topics", { method: id ? "PUT" : "POST", body });
    $("#topicModal").close();
    toast(id ? "Topic saved" : "Topic added — press Sweep now to find papers", 3500);
    Object.assign(state, { topicId: t.id, subtopic: null });
    await refreshAll();
  } catch (err) { toast(err.message); }
}

async function deleteTopic() {
  const id = +$("#topicForm").dataset.id;
  const t = state.topics.find((x) => x.id === id);
  if (!t || !confirm(`Delete “${t.name}” and its ${t.paper_count} saved papers?`)) return;
  await api(`/api/topics/${id}`, { method: "DELETE" });
  $("#topicModal").close();
  if (state.topicId === id) state.topicId = null;
  await refreshAll();
}

// ---------------------------------------------------------------- followed researchers

function renderProfile() {
  const t = state.topics.find((x) => x.id === state.topicId);
  const el = $("#profile");
  el.hidden = !isPerson(t);
  if (!isPerson(t)) return;
  const pr = t.profile || {};
  const months = Math.round(t.lookback_days / 30);
  const q = encodeURIComponent(`${t.name} ${pr.institution || ""}`.trim());
  el.innerHTML = `
    ${avatar(t.name, pr.scholar_id)}
    <div class="profile-main">
      <h2>${esc(t.name)}${t.enabled ? "" : ` <span class="off">paused</span>`}</h2>
      ${pr.institution ? `<div class="inst">${esc(pr.institution)}</div>` : ""}
      <div class="stats">
        <span><b>${t.paper_count}</b> lab papers here (last ${months} months)</span>
        ${pr.h_index ? `<span>h-index <b>${pr.h_index}</b></span>` : ""}
        ${pr.cited_by_count ? `<span><b>${compact(pr.cited_by_count)}</b> citations</span>` : ""}
        ${pr.works_count ? `<span><b>${pr.works_count}</b> works</span>` : ""}
      </div>
      ${pr.areas?.length ? `<div class="areas">${pr.areas.map((a) => `<span class="area">${esc(a)}</span>`).join("")}</div>` : ""}
      <div class="links">
        <a href="${pr.scholar_id ? `https://scholar.google.com/citations?user=${esc(pr.scholar_id)}` : `https://scholar.google.com/scholar?q=${q}`}" target="_blank" rel="noopener">Google Scholar ↗</a>
        <a href="https://arxiv.org/search/?searchtype=author&query=${encodeURIComponent(t.name)}" target="_blank" rel="noopener">arXiv ↗</a>
        ${pr.openalex_id ? `<a href="https://openalex.org/authors/${esc(pr.openalex_id)}" target="_blank" rel="noopener">OpenAlex ↗</a>` : ""}
        ${pr.orcid ? `<a href="https://orcid.org/${esc(pr.orcid)}" target="_blank" rel="noopener">ORCID ↗</a>` : ""}
        ${pr.scholar_id ? "" : `<button class="text-btn" data-profile="link-scholar">Link Google Scholar profile</button>`}
      </div>
      <form class="scholar-link" id="scholarLinkForm" hidden>
        <input id="scholarLinkUrl" placeholder="Paste their Google Scholar profile link" autocomplete="off" aria-label="Google Scholar profile link">
        <button class="primary-btn" type="submit">Link</button>
      </form>
    </div>
    <div class="profile-actions">
      <button class="ghost-btn" data-profile="pause" title="${t.enabled ? "Skip this researcher in sweeps" : "Include in sweeps again"}">${t.enabled ? "Pause" : "Resume"}</button>
      <button class="ghost-btn" data-profile="unfollow">Unfollow</button>
    </div>`;
}

function openFollow() {
  $("#candidates").innerHTML = "";
  $("#followName").value = "";
  $("#followOrg").value = "";
  $("#followModal").showModal();
  $("#followName").focus();
}

async function searchResearchers() {
  const name = $("#followName").value.trim();
  if (name.length < 3) return toast("Type at least 3 characters");
  const list = $("#candidates");
  const isLink = name.includes("scholar.google.");
  const org = isLink ? "" : $("#followOrg").value.trim();
  list.innerHTML = `<li class="loading">${isLink ? "Reading their Google Scholar profile…" : `Looking up “${esc(name)}”${org ? ` at “${esc(org)}”` : ""}…`}</li>`;
  let found;
  try { found = await api(`/api/researchers/search?${new URLSearchParams({ name, org })}`); }
  catch (e) { list.innerHTML = `<li class="hint">Search failed: ${esc(e.message)}</li>`; return; }
  const anyOrgMatch = found.some((c) => c.org_match);
  list.innerHTML = (org && found.length && !anyOrgMatch
    ? `<li class="hint">Nobody named “${esc(name)}” found at “${esc(org)}”. Showing everyone with that name.</li>` : "") +
    found.map((c) => `
    <li class="candidate">
      ${avatar(c.name, c.scholar_id)}
      <div class="c-main">
        <div class="c-name">${esc(c.name)}</div>
        <div class="c-sub">${c.org_match === "current" ? `<span class="ok">at ${esc(org)}</span> ` : c.org_match === "past" ? `<span class="warn">previously at ${esc(org)}</span> ` : ""}${esc(c.institution || "Institution unknown")} · h-index ${c.h_index} · ${c.works_count} works</div>
        ${c.areas.length ? `<div class="c-areas">Works on <b>${c.areas.slice(0, 4).map(esc).join("</b>, <b>")}</b></div>` : ""}
        ${c.latest?.title ? `<div class="c-areas">Latest: <i>${esc(c.latest.title)}</i>${c.latest.year ? ` (${c.latest.year})` : ""}</div>` : ""}
        ${c.scholar_id ? `<div class="c-areas">From their <b>Google Scholar</b> profile${c.openalex_matched ? ` · also found in OpenAlex (${c.openalex_matched} papers matched)` : ""}. New papers are also searched on arXiv, OpenAlex and Semantic Scholar.</div>` : ""}
      </div>
      ${c.followed_topic_id
        ? `<button class="ghost-btn" data-view-feed="${c.followed_topic_id}">Following ›</button>`
        : `<button class="primary-btn" data-follow="${esc(c.openalex_id)}" data-scholar="${esc(c.scholar_id || "")}">Follow</button>`}
    </li>`).join("") || `<li class="hint">${isLink ? "Couldn't match that Scholar profile to an author." : `No researchers found for “${esc(name)}”. Try their full name, or paste their Google Scholar profile link.`}</li>`;
}

async function follow(openalexId, btn, scholarId) {
  btn.disabled = true;
  btn.textContent = "Following…";
  try {
    const body = { openalex_id: openalexId, ...(scholarId ? { scholar_id: scholarId } : {}) };
    const { topic, sweep_started } = await api("/api/researchers", { method: "POST", body });
    $("#followModal").close();
    toast(sweep_started
      ? `Following ${topic.name}. Fetching their lab's papers from the last ${Math.round(topic.lookback_days / 30)} months…`
      : `Following ${topic.name}. Their papers arrive with the sweep that's running now or the next one.`, 5000);
    Object.assign(state, { topicId: topic.id, subtopic: null, view: "all" });
    await refreshAll();
    if (sweep_started) { renderSweep({ running: true, phase: "searching" }); startPolling(); }
  } catch (e) {
    toast(e.message);
    btn.disabled = false;
    btn.textContent = "Follow";
  }
}

async function linkScholar(e) {
  e.preventDefault();
  const t = state.topics.find((x) => x.id === state.topicId);
  const url = $("#scholarLinkUrl").value.trim();
  if (!t || !url) return;
  const btn = e.target.querySelector("button");
  btn.disabled = true;
  btn.textContent = "Linking…";
  try {
    await api(`/api/researchers/${t.id}/scholar`, { method: "POST", body: { url } });
    toast(`Linked ${t.name}'s Google Scholar profile. From the next sweep, Scholar decides which papers are theirs.`, 5000);
    await loadTopics();
  } catch (err) {
    toast(err.message);
    btn.disabled = false;
    btn.textContent = "Link";
  }
}

async function toggleResearcher() {
  const t = state.topics.find((x) => x.id === state.topicId);
  await api(`/api/researchers/${t.id}`, { method: "PATCH", body: { enabled: !t.enabled } });
  toast(t.enabled ? `Paused ${t.name}: skipped in sweeps` : `Resumed ${t.name}`);
  await loadTopics();
}

async function unfollow() {
  const t = state.topics.find((x) => x.id === state.topicId);
  if (!t || !confirm(`Unfollow ${t.name}? Their ${t.paper_count} saved papers will be removed (starred ones too).`)) return;
  await api(`/api/topics/${t.id}`, { method: "DELETE" });
  toast(`Unfollowed ${t.name}`);
  state.topicId = null;
  await refreshAll();
}

// ---------------------------------------------------------------- navigation

async function refreshAll() {
  closeReader();
  await loadTopics();
  await Promise.all([refreshCounts(), loadBriefing(), loadPapers()]);
}

function go(changes) {
  Object.assign(state, changes);
  if ("topicId" in changes) renderSubtopics();
  renderTopics();
  $$("#subtopics .chip").forEach((c) => c.classList.toggle("active", (c.dataset.sub || null) === state.subtopic));
  closeReader();
  refreshCounts();
  loadPapers();
  if ("sweepId" in changes) loadBriefing();
}

function bind() {
  $("#sweepBtn").onclick = startSweep;
  $("#settingsBtn").onclick = openSettings;
  $("#backupBtn").onclick = () => {
    const prefs = {};
    for (const k of ["frontline:prefs", "frontline:ui"]) {
      try { prefs[k] = JSON.parse(localStorage.getItem(k) || "null"); } catch {}
    }
    $("#backupBtn").href = `/api/backup?pdfs=${$("#backupPdfs").checked}&prefs=${encodeURIComponent(JSON.stringify(prefs))}`;
    toast("Preparing your backup…", 4000);
  };
  $("#restoreBtn").onclick = () => $("#restoreFile").click();
  $("#restoreFile").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || !confirm(`Replace everything in Frontline with the backup “${file.name}”?\nWhat's here now will be overwritten.`)) return;
    toast("Restoring…", 60000);
    try {
      const res = await fetch("/api/backup/restore", { method: "POST", body: file });
      const r = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(r.detail || res.statusText);
      for (const [k, v] of Object.entries(r.ui_prefs || {})) {
        if (v) try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
      }
      const lib = r.pdfs ? ` ${r.pdfs} PDF${r.pdfs === 1 ? "" : "s"} put in ${r.library_dir}.`
        : r.library_dir ? "" : " Pick your library folder again in Library.";
      alert(`Restored.${lib}`);
      location.reload();
    } catch (err) { toast(`Restore failed: ${err.message}`, 6000); }
  };
  $("#helpBtn").onclick = () => $("#helpModal").showModal();
  $("#themeBtn").onclick = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    savePrefs();
  };
  $("#setTheme").onchange = (e) => {
    if (e.target.value) document.documentElement.dataset.theme = e.target.value;
    else delete document.documentElement.dataset.theme;
    savePrefs();
  };
  $("#setTextSize").onchange = (e) => {
    setTextSize(e.target.value);
    savePrefs();
  };

  $("#topics").onclick = (e) => {
    if (e.target.closest("#addTopicPill")) return openTopicEditor(null);
    if (e.target.closest("#editTopicPill")) return openTopicEditor(state.topics.find((t) => t.id === state.topicId));
    if (e.target.closest("#followPill")) return openFollow();
    const b = e.target.closest("[data-topic]");
    if (b) go({ topicId: b.dataset.topic ? +b.dataset.topic : null, subtopic: null });
  };
  $("#people").onclick = (e) => {
    if (e.target.closest("#followPill")) return openFollow();
    const b = e.target.closest("[data-topic]");
    if (b) go({ topicId: +b.dataset.topic, subtopic: null });
  };
  $("#viewTabs").onclick = (e) => {
    const b = e.target.closest("[data-view]");
    if (b) go({ view: b.dataset.view });
  };
  $("#subtopics").onclick = (e) => {
    const b = e.target.closest("[data-sub]");
    if (b) go({ subtopic: b.dataset.sub || null });
  };
  $("#relevantOnly").checked = state.relevantOnly;
  $("#relevantOnly").onchange = (e) => { state.relevantOnly = e.target.checked; savePrefs(); loadTopics(); go({}); };
  $("#sort").value = state.sort;
  $("#sort").onchange = (e) => { state.sort = e.target.value; savePrefs(); loadPapers(); };

  let t;
  $("#search").oninput = (e) => {
    clearTimeout(t);
    t = setTimeout(() => {
      const q = e.target.value.trim();
      if (state.section === "radar") return go({ q });
      if (state.section === "home") { showSection("radar"); $("#search").value = q; return go({ q }); }
      Sections[state.section]?.search?.(q);
    }, 250);
  };
  $("#sectionNav").onclick = (e) => {
    const a = e.target.closest("[data-section]");
    if (!a) return;
    e.preventDefault();
    showSection(a.dataset.section);
  };
  window.addEventListener("hashchange", () => {
    const name = location.hash.slice(1);
    if (SECTIONS.includes(name) && name !== state.section) showSection(name, { push: false });
  });
  $("#drawerScrim").onclick = closeDrawer;
  $("#feedStatus").onclick = (e) => {
    const c = e.target.closest("[data-clear]")?.dataset.clear;
    if (c === "sweep") go({ sweepId: null });
    if (c === "q") { $("#search").value = ""; go({ q: "" }); }
  };
  $("#empty").onclick = (e) => {
    const a = e.target.closest("[data-empty]")?.dataset.empty;
    if (a === "sweep") startSweep();
    if (a === "topic") openTopicEditor(null);
    if (a === "all") go({ view: "all" });
    if (a === "clear") { $("#search").value = ""; go({ q: "", subtopic: null, sweepId: null }); }
  };

  $("#briefingToggle").onclick = () => {
    const open = $("#briefingBody").hidden;
    $("#briefingBody").hidden = !open;
    $("#briefingToggle").setAttribute("aria-expanded", open);
  };
  $("#historySelect").onchange = (e) => go({ sweepId: e.target.value ? +e.target.value : null, view: "all" });

  $("#grid").onclick = onCardClick;
  $("#moreBtn").onclick = () => loadPapers(true);

  // reader
  $("#scrim").onclick = closeReader;
  $("#closeReader").onclick = closeReader;
  $("#prevBtn").onclick = () => stepReader(-1);
  $("#nextBtn").onclick = () => stepReader(1);
  $("#rStar").onclick = async () => renderReaderActions(await patchPaper(state.items[state.readerIdx], { starred: !state.items[state.readerIdx].starred }));
  $("#rRead").onclick = async () => renderReaderActions(await patchPaper(state.items[state.readerIdx], { is_read: !state.items[state.readerIdx].is_read }));
  $$(".rtab").forEach((b) => (b.onclick = () => switchReaderTab(b.dataset.rtab)));
  $("#rRegen").onclick = () => loadDive(true);
  $("#reader").addEventListener("click", async (e) => {
    if (e.target.id === "rCite") { await navigator.clipboard.writeText(bibtex(state.items[state.readerIdx])); toast("BibTeX copied"); }
    if (e.target.id === "rSave") saveToLibrary(state.items[state.readerIdx], e.target);
    if (e.target.id === "rIdea") {
      const p = state.items[state.readerIdx];
      Sections.ideas.create({ title: `Idea from: ${p.title}`, papers: [{ source: "radar", id: p.id, title: p.title }] });
    }
    const s = e.target.closest("[data-suggest]");
    if (s) ask(s.dataset.suggest);
  });
  $("#askForm").onsubmit = (e) => { e.preventDefault(); ask($("#askInput").value.trim()); };

  $("#followForm").onsubmit = (e) => { e.preventDefault(); searchResearchers(); };
  $("#candidates").onclick = (e) => {
    const f = e.target.closest("[data-follow]");
    if (f) return follow(f.dataset.follow, f, f.dataset.scholar);
    const v = e.target.closest("[data-view-feed]");
    if (v) { $("#followModal").close(); go({ topicId: +v.dataset.viewFeed, subtopic: null }); }
  };
  $("#profile").onclick = (e) => {
    const a = e.target.closest("[data-profile]")?.dataset.profile;
    if (a === "pause") toggleResearcher();
    if (a === "unfollow") unfollow();
    if (a === "link-scholar") { $("#scholarLinkForm").hidden = false; $("#scholarLinkUrl").focus(); }
  };
  $("#profile").onsubmit = linkScholar;
  $("#topicForm").onsubmit = saveTopic;
  $("#tmDelete").onclick = deleteTopic;
  $$("[data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  $$("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));

  document.addEventListener("keydown", onKey);
}

const SECTION_KEYS = { h: "home", r: "radar", l: "library", c: "deadlines", i: "ideas", p: "projects" };

function onKey(e) {
  if (document.querySelector("dialog[open]")) return;
  const typing = e.target.matches("input, textarea, select, [contenteditable]");
  if (e.key === "Escape") {
    if (typing) { e.target.blur(); return; }
    if (drawerOpen()) closeDrawer();
    else if (state.readerIdx >= 0) closeReader();
    return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "/") { e.preventDefault(); $("#search").focus(); return; }
  if (e.key === "?") { $("#helpModal").showModal(); return; }
  if (SECTION_KEYS[e.key] && !drawerOpen() && state.readerIdx < 0) { showSection(SECTION_KEYS[e.key]); return; }
  if (state.section !== "radar") { if (!drawerOpen()) Sections[state.section]?.onKey?.(e); return; }
  const reading = state.readerIdx >= 0;
  const cur = state.items[reading ? state.readerIdx : state.sel];
  switch (e.key) {
    case "S": startSweep(); break;
    case "j": case "ArrowDown": if (reading) stepReader(1); else select(state.sel + 1); e.preventDefault(); break;
    case "k": case "ArrowUp": if (reading) stepReader(-1); else select(state.sel - 1); e.preventDefault(); break;
    case "Enter": case "o": if (!reading && state.sel >= 0) openReader(state.sel); break;
    case "s": if (cur) patchPaper(cur, { starred: !cur.starred }).then((u) => reading && renderReaderActions(u)); break;
    case "u": if (cur) patchPaper(cur, { is_read: !cur.is_read }).then((u) => reading && renderReaderActions(u)); break;
    case "d": if (cur) { if (!reading) openReader(state.items.indexOf(cur)); switchReaderTab("dive"); } break;
    case "1": go({ view: "new" }); break;
    case "2": go({ view: "all" }); break;
    case "3": go({ view: "starred" }); break;
  }
}

// runs after every section script has registered itself
window.addEventListener("DOMContentLoaded", async function init() {
  const params = new URLSearchParams(location.search);
  const sweepParam = params.get("sweep");
  if (sweepParam) Object.assign(state, { sweepId: +sweepParam, view: "all" });
  bind();
  const fromHash = location.hash.slice(1) === "conferences" ? "deadlines" : location.hash.slice(1);
  // links from notifications (?sweep= / ?paper=) always land on the Radar
  showSection(sweepParam || params.get("paper") ? "radar" : SECTIONS.includes(fromHash) ? fromHash : state.section);
  api("/api/library/radar-ids").then((ids) => ids.forEach((i) => savedToLibrary.add(i))).catch(() => {});
  await loadTopics();
  await refreshCounts();
  // land on "New" when there's something new, otherwise show everything
  if (!sweepParam && !state.counts.new && state.counts.all) state.view = "all";
  await Promise.all([loadStatus(), loadBriefing(), loadPapers(), refreshCounts()]);
  // ?paper=<id> deep-links straight into the reader
  const paperParam = +new URLSearchParams(location.search).get("paper");
  const idx = state.items.findIndex((p) => p.id === paperParam);
  if (idx >= 0) openReader(idx);
  setTimeout(loadStatus, 4000); // pick up the background credential probe result
});
