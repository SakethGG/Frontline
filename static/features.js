// Running + Health trackers (Be-Better project) opened full-window over Frontline, plus small helpers for
// their Home panels. The trackers live at /running/ and /health/ and talk to us with postMessage:
//   iframe -> us  {bb: "close"}      us -> iframe  {bb: "theme"} (re-read the theme from this window)
const Features = (() => {
  const F = { current: null };
  const overlay = () => $("#appOverlay");
  const frame = () => $("#appFrame");
  const isOpen = () => !overlay().hidden;

  const sendTheme = () => { try { frame().contentWindow?.postMessage({ bb: "theme" }, location.origin); } catch { /* not loaded */ } };

  F.open = (name) => {
    const want = `/${name}/`;
    // keep the tracker loaded between opens; only navigate when switching trackers
    if (F.current !== name || !frame().src.includes(want)) frame().src = want;
    F.current = name;
    overlay().hidden = false;
    document.body.classList.add("app-open");
    sendTheme();
    frame().focus();
  };

  F.close = () => {
    if (!isOpen()) return;
    overlay().hidden = true;
    document.body.classList.remove("app-open");
    if (state.section === "home") Sections.home?.show?.();  // pick up runs/meals logged in the tracker
  };

  // tiny bar sparkline: one <title> per bar for a native hover tooltip
  F.spark = (values, labels = [], { height = 46, width = 220 } = {}) => {
    const max = Math.max(...values, 0) || 1, n = values.length || 1;
    const band = width / n, bw = Math.max(2, band - Math.max(3, band * 0.3));
    return `<svg class="spark" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Recent weeks">${values.map((v, i) => {
      const h = v > 0 ? Math.max(2, (height - 2) * (v / max)) : 0, x = i * band + (band - bw) / 2;
      return `<g><rect class="spark-hit" x="${i * band}" y="0" width="${band}" height="${height}"/>` +
        (h ? `<rect class="spark-bar${i === n - 1 ? " now" : ""}" x="${x}" y="${height - h}" width="${bw}" height="${h}" rx="2"/>` : `<rect class="spark-zero" x="${x}" y="${height - 2}" width="${bw}" height="2"/>`) +
        `<title>${esc(labels[i] ?? "")}</title></g>`;
    }).join("")}</svg>`;
  };

  document.addEventListener("DOMContentLoaded", () => {
    frame().addEventListener("load", sendTheme);
    window.addEventListener("message", (e) => {
      if (e.origin === location.origin && e.data?.bb === "close") F.close();
    });
    // while a tracker covers the window, Frontline's own shortcuts must not fire underneath it
    document.addEventListener("keydown", (e) => {
      if (!isOpen()) return;
      e.stopImmediatePropagation();
      if (e.key === "Escape") F.close();
    }, true);
    // the theme button lives under the overlay, but keep the tracker in sync if it changes anyway
    new MutationObserver(sendTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  });

  return F;
})();
