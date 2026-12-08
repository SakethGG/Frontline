// Reading assistant window: the passage highlighted in Preview, explained in the context of the paper.
// The session (passage + which PDF) was created by the Quick Action; this page only asks questions.
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const sid = new URLSearchParams(location.search).get("s");
  const MODES = { explain: "Explain", simpler: "Simpler", example: "Example", terms: "Key terms", why: "Why it matters" };
  const turns = [];  // {label, prompt, a, err}
  let session = null, busy = false;

  try {  // same theme and text size as the main window
    const p = JSON.parse(localStorage.getItem("frontline:prefs") || "{}");
    if (p.theme) document.documentElement.dataset.theme = p.theme;
    if (p.textSize && p.textSize !== "1") document.documentElement.style.zoom = p.textSize;
  } catch {}

  async function api(path, body) {
    const res = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || res.statusText);
    return data;
  }

  function render() {
    $("#raChat").innerHTML = turns.map((t, i) => `
      <section class="ra-turn" data-i="${i}">
        <div class="ra-q">${esc(t.label)}</div>
        ${t.err ? `<p class="warn-box">${esc(t.err)}</p>`
          : t.a == null ? `<div class="loading">${esc(session?.provider || "The AI")} is reading the paper…</div>`
          : `<div class="ra-a md">${md(t.a)}</div>
             <div class="ra-acts">
               <button class="text-btn" data-copy="${i}">Copy</button>
               ${session?.paper_id ? `<button class="text-btn" data-save="${i}" ${t.saved ? "disabled" : ""}>${t.saved ? "Saved to paper notes ✓" : "Save to paper notes"}</button>` : ""}
             </div>`}
      </section>`).join("");
    $$("#raModes button").forEach((b) => (b.disabled = busy));
  }

  async function run(label, body) {
    if (busy) return;
    busy = true;
    const turn = { label };
    turns.push(turn);
    render();
    $(`.ra-turn[data-i="${turns.length - 1}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    try {
      const history = turns.filter((t) => t.a && !t.err).map((t) => ({ q: t.prompt, a: t.a }));
      const { answer, prompt } = await api(`/api/assistant/sessions/${sid}/ask`, { ...body, history });
      Object.assign(turn, { a: answer, prompt });
    } catch (e) { turn.err = e.message; }
    busy = false;
    render();
  }

  async function start() {
    try {
      session = await api(`/api/assistant/sessions/${encodeURIComponent(sid || "")}`);
    } catch (e) {
      $("#raQuote").hidden = true;
      $("#raChat").innerHTML = `<p class="warn-box">${esc(e.message)}</p>`;
      $("#raAsk").hidden = true;
      return;
    }
    $("#raModel").textContent = `${session.provider} · ${session.model}`;
    $("#raPaper").innerHTML = session.title ? `📄 ${esc(session.title)}` : `<span class="hint">No PDF found: answering from the passage alone.</span>`;
    $("#raQuote").textContent = session.text;
    $("#raQuote").classList.toggle("long", session.text.length > 420);
    $("#raModes").innerHTML = Object.entries(MODES).map(([k, v]) => `<button class="chip" data-mode="${k}">${v}</button>`).join("");
    run(MODES.explain, { mode: "explain" });
  }

  document.addEventListener("click", async (e) => {
    const mode = e.target.closest("[data-mode]")?.dataset.mode;
    if (mode) return run(MODES[mode], { mode });
    if (e.target.closest("#raQuote.long")) return $("#raQuote").classList.toggle("open");
    const copy = e.target.closest("[data-copy]")?.dataset.copy;
    if (copy) {
      await navigator.clipboard.writeText(turns[+copy].a);
      e.target.textContent = "Copied ✓";
      return;
    }
    const save = e.target.closest("[data-save]")?.dataset.save;
    if (save) {
      try {
        await api(`/api/assistant/sessions/${sid}/save`, { markdown: turns[+save].a });
        turns[+save].saved = true;
        render();
      } catch (err) { e.target.textContent = err.message; }
    }
  });
  $("#raAsk").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = $("#raInput").value.trim();
    if (!q || busy) return;
    $("#raInput").value = "";
    run(q, { question: q });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#raInput").value) window.close(); });
  start();
})();
