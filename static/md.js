// Shared by the main app and the reading assistant window (assist.html).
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
