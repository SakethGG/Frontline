"""Reading assistant: highlight a passage in Preview, press a shortcut, and Gemini explains it in
the context of the whole paper, in a small window that floats beside Preview.

How the pieces fit:
  * The "Explain with Frontline" Quick Action (installed by `python -m frontline.quick_action --install`)
    gets the selected text from Preview and hands it, with the path of the open PDF, to POST /sessions.
  * Each selection becomes a session, opened at /static/assist.html?s=<id>: in its own always-on-top
    window in the desktop app (see desktop.py), or in the browser otherwise.
  * That page calls /sessions/<id>/ask for the explanation and any follow-up questions.
"""

import logging
import re
import secrets
from collections import OrderedDict
from collections.abc import Callable
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from . import config, db, library
from .summarizer import API_ERRORS, Summarizer, explain, summarizer

log = logging.getLogger("frontline.assistant")
router = APIRouter(prefix="/api/assistant")

MAX_SESSIONS = 30
SESSIONS: "OrderedDict[str, dict]" = OrderedDict()   # in memory: a selection is only worth explaining now
show_window: Callable[[str], bool] | None = None      # set by the desktop app; returns False if it couldn't
_gemini: Summarizer | None = None

SYSTEM = (
    "You are a reading companion for a researcher who is reading a paper and has highlighted a passage "
    "they want help with. Ground every answer in the paper itself: use its definitions, notation, figures "
    "and section structure, and say so when you go beyond what the paper states. Start with the direct "
    "answer in one or two plain sentences, then add only the detail that helps, in short paragraphs or "
    "bullets. No preamble, and don't restate the passage. Write math in LaTeX between $…$ or $$…$$ and say "
    "what each symbol stands for. Stay under about 250 words unless asked for more."
)
MODES = {
    "explain": "Explain this passage: what it says in plain words, and what it means at this point in the paper.",
    "simpler": "Explain it again much more simply, as to a smart student who is new to the field. "
               "Use an everyday analogy and no jargon.",
    "example": "Make it concrete: walk me through a small worked example, with numbers if that helps, "
               "that shows what the passage means.",
    "terms": "List the technical terms, symbols and acronyms in the passage and define each one as this paper uses it.",
    "why": "Why does this matter for the paper? Connect it to the paper's problem, method or results.",
}


def llm() -> Summarizer:
    """Gemini whenever there's a Gemini key, whatever the app's main provider is."""
    global _gemini
    if summarizer.provider == "gemini" or not config.GEMINI_API_KEY:
        return summarizer
    if _gemini is None:
        _gemini = Summarizer("gemini")
    return _gemini


def clean_selection(text: str) -> str:
    """Text copied out of a PDF comes with hard line breaks and words hyphenated across lines."""
    text = re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", text.replace("\r", ""))
    text = re.sub(r"\s*\n\s*", " ", text)
    return re.sub(r"[ \t]+", " ", text).strip()


def _library_paper(pdf: Path | None) -> dict | None:
    base = library.root()
    if not pdf or not base or not base.is_dir():
        return None
    try:
        rel = pdf.resolve().relative_to(base.resolve()).as_posix()
    except ValueError:
        return None
    rows = db.list_records("library", "rel_path = ?", (rel,))
    return rows[0] if rows else None


def _session(sid: str) -> dict:
    s = SESSIONS.get(sid)
    if not s:
        raise HTTPException(404, "This selection has expired (the app restarted). Highlight it again.")
    return s


def _public(s: dict) -> dict:
    return {k: s[k] for k in ("id", "text", "title", "paper_id", "has_pdf")} | {"provider": llm().name, "model": llm().model}


# ---------------------------------------------------------------- routes

class SessionIn(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
    pdf_path: str = ""


@router.post("/sessions")
def create_session(body: SessionIn, request: Request):
    """A new selection from the Quick Action. Only this computer may send one: it names a local file."""
    if request.client and request.client.host not in ("127.0.0.1", "::1", "localhost"):
        raise HTTPException(403, "Only available on this computer")
    text = clean_selection(body.text)
    if not text:
        raise HTTPException(422, "Nothing was selected")
    pdf = Path(body.pdf_path).expanduser() if body.pdf_path else None
    if pdf and not (pdf.suffix.lower() == ".pdf" and pdf.is_file()):
        pdf = None
    paper = _library_paper(pdf)
    sid = secrets.token_urlsafe(9)
    SESSIONS[sid] = {
        "id": sid, "text": text, "pdf_path": str(pdf or ""), "has_pdf": bool(pdf),
        "title": (paper or {}).get("title") or (pdf.stem if pdf else ""),
        "paper_id": (paper or {}).get("id"),
    }
    while len(SESSIONS) > MAX_SESSIONS:
        SESSIONS.popitem(last=False)
    url = f"/static/assist.html?s={sid}"
    shown = False
    if show_window:
        try:
            shown = bool(show_window(url))
        except Exception:
            log.exception("could not open the assistant window")
    return {"id": sid, "url": url, "shown": shown}


@router.get("/sessions/{sid}")
def get_session(sid: str):
    return _public(_session(sid))


class AskIn(BaseModel):
    mode: str | None = Field(None, pattern="^(" + "|".join(MODES) + ")$")
    question: str = ""
    history: list[dict] = []


@router.post("/sessions/{sid}/ask")
async def ask(sid: str, body: AskIn):
    s = _session(sid)
    prompt = MODES[body.mode] if body.mode else body.question.strip()
    if not prompt:
        raise HTTPException(422, "Ask a question")
    ai = llm()
    if not ai.enabled:
        raise HTTPException(503, f"The assistant needs an AI key: set GEMINI_API_KEY in .env and restart "
                                 f"({ai.disabled_reason or 'no key'}).")
    if s["pdf_path"]:
        content = await ai._paper_content({"pdf_path": s["pdf_path"], "title": s["title"]})
    else:
        content = [{"text": "(The paper itself isn't available, only the passage.)"}]
    content.append({"text": f"I'm reading this paper and highlighted this passage:\n<passage>\n{s['text']}\n</passage>"})
    messages = [{"role": "user", "content": content},
                {"role": "assistant", "content": "I've found the passage. What would you like to know?"}]
    for turn in body.history[-8:]:
        if turn.get("q") and turn.get("a"):
            messages += [{"role": "user", "content": str(turn["q"])}, {"role": "assistant", "content": str(turn["a"])}]
    messages.append({"role": "user", "content": prompt})
    try:
        answer = await ai._text(system=SYSTEM, messages=messages, effort="low", max_tokens=8000)
    except API_ERRORS as e:
        raise HTTPException(502, explain(e))
    return {"answer": answer, "prompt": prompt}  # the page sends prompt back as history for follow-ups


class SaveIn(BaseModel):
    markdown: str = Field(min_length=1)


@router.post("/sessions/{sid}/save")
def save_to_notes(sid: str, body: SaveIn):
    """Append the passage and an explanation to the library paper's notes."""
    s = _session(sid)
    paper = s["paper_id"] and db.get_record("library", s["paper_id"])
    if not paper:
        raise HTTPException(409, "This PDF isn't in your library, so there are no notes to add to")
    entry = f"> {s['text']}\n\n{body.markdown.strip()}"
    notes = f"{paper['notes'].rstrip()}\n\n---\n\n{entry}" if paper["notes"].strip() else entry
    db.update_record("library", paper["id"], {"notes": notes})
    return {"ok": True}
