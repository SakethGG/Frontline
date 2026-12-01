// Home: today at a glance. Focus timer, deadlines, tasks, new papers, recent library additions, ideas,
// and (when the Be-Better trackers are installed) running and health panels that open them full-window.
(() => {
  const H = { placeholder: "Search papers…" };
  Sections.home = H;

  H.show = async () => {
    const hour = new Date().getHours();
    $("#homeHello").textContent = hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    $("#homeDate").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const get = (url, fallback) => api(url).catch(() => fallback);
    const [confs, tasks, projects, mine, papers, lib, ideas, run, health] = await Promise.all([
      get("/api/conferences", []), get("/api/tasks", []), get("/api/projects", []), get("/api/deadlines", []),
      get("/api/papers?unread=true&min_relevance=5&sort=relevance&limit=4", { items: [], total: 0 }),
      get("/api/library", []), get("/api/ideas", []),
      get("/api/running/summary", null), get("/api/health/summary", null),  // Be-Better trackers, if installed
      Quest.load(),
    ]);
    H.tasks = tasks;
    if (state.section !== "home") return;
    const pname = Object.fromEntries(projects.map((p) => [p.id, p]));
    const now = new Date().toISOString();

    const later = (d) => new Date(d.at) >= new Date(now);
    const deadlines = [
      ...confs.flatMap((c) => c.deadlines.filter(later).map((d) => ({ ...d, name: `${c.name} ${c.year || ""}`.trim() }))),
      ...mine.filter((d) => !d.done && later(d)).map((d) => ({ ...d, name: d.title, label: "" })),
    ].sort((a, b) => new Date(a.at) - new Date(b.at)).slice(0, 5);
    const open = tasks.filter((t) => t.status === "todo" || t.status === "doing");
    const focus = open.filter((t) => t.status === "doing" || (t.due && t.due <= new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)) || t.priority === 2)
      .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || b.priority - a.priority).slice(0, 7);
    const recent = lib.filter((r) => !r.missing).sort((a, b) => b.added_at.localeCompare(a.added_at)).slice(0, 4);
    const recentIdeas = [...ideas].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4);  // newest first here

    const panel = (title, link, body, extra = "") => `
      <section class="panel home-panel">
        <div class="panel-head"><h2>${title}</h2>${link ? `<a href="#${link[0]}" data-go="${link[0]}">${link[1]} ›</a>` : ""}</div>
        ${body}${extra}
      </section>`;

    $("#pomoSlot").innerHTML = Pomo.html(open);
    $("#trackSlot").innerHTML = (run ? runningPanel(run) : "") + (health ? healthPanel(health) : "");
    $("#homeGrid").innerHTML = [
      panel("Next deadlines", ["deadlines", "All deadlines"], deadlines.length
        ? `<ol class="timeline compact">${deadlines.map((d) => {
            const cd = countdown(d.at);
            return `<li><span class="countdown ${cd.cls}">${cd.text}</span>
              <span class="tl-main"><b>${esc(d.name)}</b>${d.label ? ` · ${esc(d.label)}` : ""}<small>${d.all_day ? fmtDay(d.at) : fmtWhen(d.at)}</small></span></li>`;
          }).join("")}</ol>`
        : `<p class="hint">No upcoming deadlines. <button class="text-btn" data-go="deadlines">Add one or track a conference</button> to see its countdown here.</p>`),

      panel("Today's missions", ["projects", "Mission board"], Quest.hud(tasks, { compact: true }) + (focus.length
        ? `<ul class="task-mini">${focus.map((t) => {
            const di = dueInfo(t.due);
            return `<li><input type="checkbox" data-done="${t.id}" aria-label="Mark done">
              <span class="tm-title">${t.status === "doing" ? `<span class="pill doing">doing</span> ` : ""}${esc(t.title)}
              ${t.project_id && pname[t.project_id] ? `<small>${esc(pname[t.project_id].name)}</small>` : ""}</span>
              ${Quest.chip(t)}${di ? `<span class="due ${di.cls}">${di.text}</span>` : ""}</li>`;
          }).join("")}</ul>`
        : `<p class="hint">${open.length ? `Nothing urgent. ${plural(open.length, "open mission")} on your board.` : "No missions queued. Add one below and earn some XP."}</p>`) +
        `<form class="mini-add" data-add="task"><input placeholder="Quick mission… (Enter)" aria-label="Quick mission"></form>`),

      panel("New on the radar", ["radar", papers.total ? `${papers.total} new` : "Radar"], papers.items.length
        ? `<ul class="paper-mini">${papers.items.map((p) => `
            <li data-radar="${p.id}"><span class="score ${scoreClass(p.relevance)}">${p.relevance}</span>
              <span><b>${esc(p.title)}</b><small>${esc(p.summary?.tldr || "")}</small></span></li>`).join("")}</ul>`
        : `<p class="hint">You're caught up. <button class="text-btn" data-sweep>⟳ Sweep now</button> to look for new papers.</p>`),

      panel("Recently added", ["library", "Library"], recent.length
        ? `<ul class="paper-mini">${recent.map((r) => `
            <li data-lib="${r.id}"><span><b>${esc(r.title)}</b><small>${esc([r.authors[0], r.year, r.collection && `📁 ${r.collection}`].filter(Boolean).join(" · "))}</small></span></li>`).join("")}</ul>`
        : `<p class="hint">Your library is empty. Save papers from the Radar or drop PDFs into your library folder.</p>`),

      panel("Ideas", ["ideas", "Ideation center"], (recentIdeas.length
        ? `<ul class="paper-mini">${recentIdeas.map((i) => `
            <li data-idea="${i.id}"><span class="pill kind-${i.kind}">${i.kind}</span>
              <span><b>${esc(i.title)}</b><small>${esc((i.body || "").replace(/[#*_>`-]/g, "").slice(0, 110))}</small></span></li>`).join("")}</ul>`
        : `<p class="hint">Your ideas, proposals and roadmaps live here.</p>`) +
        `<form class="mini-add" data-add="idea"><input placeholder="Capture an idea… (Enter)" aria-label="Quick idea"></form>`),
    ].join("");
    pack();
  };

  // ---- Running & Health (Be-Better trackers). Clicking anywhere on a panel opens its tracker full-window.
  const fmtDur = (s) => {
    if (!s) return "–";
    s = Math.round(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
  };
  const shortDay = (iso) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const meter = (pct, cls = "") => `<div class="fx-bar ${cls}"><span style="width: ${Math.max(0, Math.min(100, pct || 0))}%"></span></div>`;
  const appPanel = (app, title, body) => `
      <section class="panel home-panel fx-panel fx-${app}" data-app="${app}" role="button" tabindex="0" aria-label="Open the ${app} tracker">
        <div class="panel-head"><h2>${title}</h2><a href="#" data-app="${app}">Open tracker ⤢</a></div>
        ${body}
      </section>`;

  function runningPanel(r) {
    const u = r.settings?.unit === "mi" ? "mi" : "km";
    const dist = (km) => (u === "mi" ? (km || 0) / 1.609344 : km || 0);
    const fd = (km, p = 1) => dist(km).toFixed(p);
    const t = r.totals || {};
    const week = t.week || {}, g = r.week_goal;
    const pace = (s, km) => (s && km ? `${fmtDur(s / dist(km))} /${u}` : "–");
    const head = `
      <div class="fx-hero">
        <div><span class="fx-big">${fd(week.km)}</span><span class="fx-unit">${u}</span>
          <small>this week · ${plural(week.runs || 0, "run")}${g?.target ? ` · goal ${fd(g.target, 0)} ${u}` : ""}</small></div>
        ${Features.spark((r.weekly || []).map((w) => dist(w.km)), (r.weekly || []).map((w) => `Week of ${shortDay(w.start)}: ${fd(w.km)} ${u} · ${plural(w.runs, "run")}`))}
      </div>
      ${g?.target ? meter(g.pct, g.met ? "good" : "") : ""}
      <div class="fx-stats">
        <span><b>${fd(t.month?.km, 0)} ${u}</b><small>this month</small></span>
        <span><b>${fd(t.year?.km, 0)} ${u}</b><small>this year</small></span>
        <span><b>${r.streak_weeks || 0} wk</b><small>streak</small></span>
        <span><b>${r.pace_30d ? `${fmtDur(u === "mi" ? r.pace_30d * 1.609344 : r.pace_30d)}` : "–"}</b><small>pace /${u} · 30d</small></span>
      </div>`;
    const nr = r.next_race;
    const race = nr ? `
      <div class="fx-row fx-race">
        <span class="countdown ${nr.days < 7 ? "urgent" : nr.days < 30 ? "soon" : "later"}">${nr.days === 0 ? "today" : `${nr.days}d`}</span>
        <span class="tl-main"><b>${esc(nr.name)}</b><small>${shortDay(nr.date)} · ${fd(nr.distance_km)} ${u}${nr.goal_s ? ` · goal ${fmtDur(nr.goal_s)}` : ""}${nr.predicted?.s ? ` · predicted ${fmtDur(nr.predicted.s)}` : ""}</small></span>
      </div>` : `<p class="hint">No race on the calendar. Add your next competition in the tracker.</p>`;
    const lr = r.last_run;
    const last = lr ? `
      <div class="fx-row"><span class="fx-tag">last run</span>
        <span class="tl-main"><b>${esc(lr.title || `${fd(lr.distance_km)} ${u} ${lr.kind || "run"}`)}</b>
          <small>${shortDay(lr.date)} · ${fd(lr.distance_km, 2)} ${u} · ${fmtDur(lr.duration_s)} · ${pace(lr.duration_s, lr.distance_km)}</small></span>
      </div>` : `<p class="hint">No runs yet. Log one or import your history in the tracker.</p>`;
    const goals = (r.goals || []).filter((x) => !g || x.id !== g.id).slice(0, 2);  // the weekly goal is already shown above
    const goalHtml = goals.length ? `<ul class="fx-goals">${goals.map((x) => {
      const val = x.kind === "distance" ? `${fd(x.value)} / ${fd(x.target, 0)} ${u}`
        : x.kind === "runs" ? `${x.value || 0} / ${x.target || 0} runs`
        : x.kind === "race" ? (x.target ? `goal ${fmtDur(x.target)}${x.value ? ` · ${fmtDur(x.value)}` : ""}` : "")
        : x.pct != null ? `${x.pct}%` : "";
      return `<li><span class="fx-goal-title">${esc(x.title)}<small>${esc(val)}</small></span>${x.pct != null ? meter(x.pct, x.met ? "good" : "") : ""}</li>`;
    }).join("")}</ul>` : "";
    return appPanel("running", "🏃 Running", head + race + last + goalHtml);
  }

  function healthPanel(h) {
    const pick = (...v) => v.find((x) => x != null);
    const kcal = pick(h.totals?.kcal, h.kcal, 0), kcalT = pick(h.targets?.kcal, h.kcal_target);
    const prot = pick(h.totals?.protein_g, h.protein_g), protT = pick(h.targets?.protein_g, h.protein_target);
    const water = pick(h.water_ml, h.daily?.water_ml, 0), waterT = pick(h.targets?.water_ml, h.water_target);
    const done = pick(h.habits_done, h.habits?.done), total = pick(h.habits_total, h.habits?.total);
    const sleep = pick(h.sleep_h, h.daily?.sleep_h), sleepT = pick(h.targets?.sleep_h, h.sleep_target);
    const row = (label, val, pct, cls = "") => `<li><span class="fx-goal-title">${label}<small>${val}</small></span>${pct != null ? meter(pct, cls) : ""}</li>`;
    const pct = (v, t) => (t ? (100 * (v || 0)) / t : null);
    return appPanel("health", "🥗 Health today", `<ul class="fx-goals">
      ${row("Calories", `${Math.round(kcal)}${kcalT ? ` / ${Math.round(kcalT)}` : ""} kcal`, pct(kcal, kcalT), kcalT && kcal > kcalT * 1.05 ? "over" : "")}
      ${prot != null ? row("Protein", `${Math.round(prot)}${protT ? ` / ${Math.round(protT)}` : ""} g`, pct(prot, protT), "good") : ""}
      ${row("Water", `${(water / 1000).toFixed(1)}${waterT ? ` / ${(waterT / 1000).toFixed(1)}` : ""} L`, pct(water, waterT), "blue")}
      ${total ? row("Habits", `${done || 0} of ${total} done`, pct(done, total), "good") : ""}
      ${row("Sleep", sleep != null ? `${sleep} h${sleepT ? ` / ${sleepT} h` : ""}` : "not logged", sleep != null ? pct(sleep, sleepT) : null, "blue")}
    </ul>`);
  }

  // Pack the panels like masonry: each spans as many 1px grid rows as it is tall (+ the 22px gap),
  // so a short panel no longer leaves a hole next to a tall neighbour. Re-runs whenever a panel resizes.
  const GAP = 22;
  const fit = (el) => { el.style.gridRowEnd = `span ${Math.ceil(el.offsetHeight + GAP)}`; };
  const sizes = new ResizeObserver((entries) => entries.forEach((e) => fit(e.target)));
  function pack() {
    sizes.disconnect();
    for (const el of $("#homeGrid").children) { fit(el); sizes.observe(el); }
  }

  H.onKey = (e) => {
    if (e.key === "n") { e.preventDefault(); $('#homeGrid [data-add="task"] input')?.focus(); }
    if (e.key === "f") { e.preventDefault(); Pomo.toggle(); }
  };

  document.addEventListener("DOMContentLoaded", () => {
    const grid = $("#homeGrid");
    $("#pomoSlot").onchange = Pomo.onChange;
    grid.onclick = async (e) => {
      Pomo.onClick(e);
      const app = e.target.closest("[data-app]");
      if (app) { e.preventDefault(); return Features.open(app.dataset.app); }
      const go = e.target.closest("[data-go]");
      if (go) { e.preventDefault(); return showSection(go.dataset.go); }
      if (e.target.closest("[data-sweep]")) return startSweep();
      const done = e.target.closest("[data-done]");
      if (done) {
        const at = Quest.spot(done);
        const before = Quest.stats(H.tasks || []);
        await api(`/api/tasks/${done.dataset.done}`, { method: "PATCH", body: { status: "done" } });
        await H.show();
        return Quest.celebrate(before, Quest.stats(H.tasks || []), at);
      }
      const r = e.target.closest("[data-radar]");
      if (r) return openRadarPaper(+r.dataset.radar);
      const l = e.target.closest("[data-lib]");
      if (l) { showSection("library"); return Sections.library.open(+l.dataset.lib); }
      const i = e.target.closest("[data-idea]");
      if (i) { showSection("ideas"); return Sections.ideas.open(+i.dataset.idea); }
    };
    const slot = $("#trackSlot");  // the tracker panels live in the right-hand sidebar
    slot.onclick = (e) => {
      const app = e.target.closest("[data-app]");
      if (app) { e.preventDefault(); Features.open(app.dataset.app); }
    };
    slot.addEventListener("keydown", (e) => {  // the tracker panels are focusable buttons
      const app = e.target.matches?.(".fx-panel") && e.target.dataset.app;
      if (app && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); Features.open(app); }
    });
    $("#pomoSlot").onclick = grid.onclick;  // the timer's "Mission done" reuses the same flow
    grid.onsubmit = async (e) => {
      e.preventDefault();
      const input = e.target.querySelector("input");
      const title = input.value.trim();
      if (!title) return;
      if (e.target.dataset.add === "task") {
        await api("/api/tasks", { method: "POST", body: { title, status: "todo" } });
        toast("Mission added to your inbox");
      } else {
        await api("/api/ideas", { method: "POST", body: { title } });
        toast("Idea captured");
      }
      input.value = "";
      await H.show();
      $(`#homeGrid [data-add="${e.target.dataset.add}"] input`)?.focus();
    };
  });
})();
