"""Highlights and notes you made in a PDF app (Preview, Skim, Acrobat…), read back out of the PDF.

Preview saves its markup as standard PDF annotations inside the file: a highlight keeps only the
rectangles it covers, so the highlighted words are read from the page text under them; a note
(sticky note or text box) is tied to the highlight next to it or, failing that, to the line of
text beside it, so each note shows the line it was written on.
"""

import ctypes
import logging
import re
from pathlib import Path

import pypdfium2 as pdfium
import pypdfium2.raw as raw

log = logging.getLogger("frontline.annotations")

MARKUP = {raw.FPDF_ANNOT_HIGHLIGHT: "highlight", raw.FPDF_ANNOT_UNDERLINE: "underline",
          raw.FPDF_ANNOT_SQUIGGLY: "underline", raw.FPDF_ANNOT_STRIKEOUT: "strikeout"}
NOTES = {raw.FPDF_ANNOT_TEXT: "note", raw.FPDF_ANNOT_FREETEXT: "note"}
NEAR = 30         # pt: a note this close (vertically) to a highlight belongs to it
LINE_BAND = 6     # pt above and below a note's centre to look for "its" line
COLUMN_GAP = 16   # pt: a horizontal gap this wide between characters splits columns
MAX_QUOTE = 1200


def _string(annot, key: str) -> str:
    k = key.encode()
    n = raw.FPDFAnnot_GetStringValue(annot, k, None, 0)
    if n <= 2:
        return ""
    buf = ctypes.create_string_buffer(n)
    raw.FPDFAnnot_GetStringValue(annot, k, ctypes.cast(buf, ctypes.POINTER(raw.FPDF_WCHAR)), n)
    return buf.raw[:n - 2].decode("utf-16-le", "replace")


def _rect(annot) -> tuple[float, float, float, float]:
    r = raw.FS_RECTF()
    raw.FPDFAnnot_GetRect(annot, r)
    return min(r.left, r.right), min(r.bottom, r.top), max(r.left, r.right), max(r.bottom, r.top)


def _date(annot) -> str:
    m = re.match(r"D:(\d{4})(\d{2})(\d{2})", _string(annot, "M"))
    return f"{m[1]}-{m[2]}-{m[3]}" if m else ""


def _quads(annot) -> list[tuple[float, float, float, float]]:
    out, q = [], raw.FS_QUADPOINTSF()
    for i in range(raw.FPDFAnnot_CountAttachmentPoints(annot)):
        if raw.FPDFAnnot_GetAttachmentPoints(annot, i, q):
            xs, ys = (q.x1, q.x2, q.x3, q.x4), (q.y1, q.y2, q.y3, q.y4)
            out.append((min(xs), min(ys), max(xs), max(ys)))
    return out


def clean(text: str) -> str:
    text = re.sub(r"\x02\s*", "", text)          # pdfium marks a hyphen that breaks a word across lines
    text = re.sub(r"[\x00-\x08\x0b-\x1f]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _under(tp, quads) -> str:
    """The words a highlight covers. Each rectangle is trimmed a little top and bottom so the
    tails of letters on the lines above and below don't creep in."""
    parts = []
    for left, bottom, right, top in quads:
        inset = (top - bottom) * 0.2
        s = tp.get_text_bounded(left, bottom + inset, right, top - inset) or tp.get_text_bounded(left, bottom, right, top)
        parts.append(s)
    return clean(" ".join(parts))[:MAX_QUOTE]


def _line_at(tp, x: float, y: float) -> str:
    """The line of text level with (x, y), from the column nearest x (papers are often two-column)."""
    for band in (LINE_BAND, LINE_BAND * 2.5):
        boxes = []
        for i in range(tp.count_chars()):
            left, bottom, right, top = tp.get_charbox(i)
            if right > left and bottom - band <= y <= top + band:
                boxes.append((left, right, bottom, top))
        if not boxes:
            continue
        boxes.sort()
        runs, cur = [], [boxes[0]]
        for b in boxes[1:]:
            if b[0] - cur[-1][1] > COLUMN_GAP:
                runs.append(cur)
                cur = []
            cur.append(b)
        runs.append(cur)
        run = min(runs, key=lambda r: 0 if r[0][0] <= x <= r[-1][1] else min(abs(x - r[0][0]), abs(x - r[-1][1])))
        top = max(b[3] for b in run)
        bottom = min(b[2] for b in run)
        mid = (top + bottom) / 2  # one text line only, even if the band reached into the next
        line = clean(tp.get_text_bounded(run[0][0] - 1, mid - 1, run[-1][1] + 1, mid + 1))[:MAX_QUOTE]
        # a page number, a run-in author list or a stray glyph is not a line anyone wrote a note on
        return line if len(re.findall(r"[^\W\d_]{3,}", line)) >= 4 and " " in line else ""
    return ""


def extract(path: Path) -> list[dict]:
    """[{page, kind, quote, note, author, at}] in reading order: page by page, top to bottom."""
    out: list[dict] = []
    doc = pdfium.PdfDocument(str(path))
    try:
        for index in range(len(doc)):
            page = doc[index]
            marks, notes = [], []
            for j in range(raw.FPDFPage_GetAnnotCount(page)):
                annot = raw.FPDFPage_GetAnnot(page, j)
                try:
                    sub = raw.FPDFAnnot_GetSubtype(annot)
                    if sub not in MARKUP and sub not in NOTES:
                        continue
                    if raw.FPDFAnnot_GetFlags(annot) & raw.FPDF_ANNOT_FLAG_HIDDEN:
                        continue
                    item = {"page": index + 1, "kind": MARKUP.get(sub) or NOTES[sub],
                            "note": _string(annot, "Contents").strip(), "author": _string(annot, "T"),
                            "at": _date(annot), "rect": _rect(annot)}
                    if sub in MARKUP:
                        item["quads"] = _quads(annot) or [item["rect"]]
                        marks.append(item)
                    elif item["note"] and (item["author"] or sub == raw.FPDF_ANNOT_TEXT):
                        notes.append(item)  # an unsigned text box is a publisher's stamp, not yours
                finally:
                    raw.FPDFPage_CloseAnnot(annot)
            if not marks and not notes:
                page.close()
                continue
            tp = page.get_textpage()
            for m in marks:
                m["quote"] = _under(tp, m.pop("quads"))
                if clean(m["note"]) == m["quote"]:  # some apps copy the highlighted words into the note
                    m["note"] = ""
            highlights, seen = list(marks), set()
            for n in notes:
                if n["note"] in seen:  # the same note saved twice (it happens)
                    continue
                seen.add(n["note"])
                left, bottom, right, top = n["rect"]
                cy = (bottom + top) / 2
                dist = lambda m: max(0.0, m["rect"][1] - cy, cy - m["rect"][3])
                near = min(highlights, key=dist, default=None)
                if near and dist(near) <= NEAR:
                    if n["note"] not in near["note"]:
                        near["note"] = f"{near['note']}\n\n{n['note']}".strip()
                    continue
                n["quote"] = _line_at(tp, (left + right) / 2, cy)
                marks.append(n)
            tp.close()
            page.close()
            for m in sorted(marks, key=lambda m: -m["rect"][3]):
                if m["quote"] or m["note"]:
                    m.pop("rect")
                    out.append(m)
    finally:
        doc.close()
    return out


def read(path: Path) -> list[dict]:
    try:
        return extract(path)
    except Exception as e:  # damaged or encrypted PDFs: no annotations rather than a failed scan
        log.info("Could not read annotations from %s: %s", path.name, e)
        return []


def signature(path: Path) -> str:
    """Changes whenever the PDF app saves the file."""
    st = path.stat()
    return f"{st.st_mtime_ns}:{st.st_size}"


if __name__ == "__main__":  # python -m frontline.annotations some.pdf
    import json
    import sys

    for p in sys.argv[1:]:
        print(p)
        print(json.dumps(extract(Path(p)), indent=2, ensure_ascii=False))
