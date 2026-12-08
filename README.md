<p align="center">
  <img src="docs/images/banner.svg" alt="Frontline: the research radar that reads the papers for you" width="100%">
</p>

<p align="center">
  <img alt="macOS and Windows" src="https://img.shields.io/badge/desktop-macOS%20%7C%20Windows-222?style=flat-square">
  <img alt="Python 3.10+" src="https://img.shields.io/badge/python-3.10%2B-7cc4ff?style=flat-square">
  <img alt="Runs locally" src="https://img.shields.io/badge/data-stays%20on%20your%20machine-8fe3a4?style=flat-square">
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-fff27a?style=flat-square">
</p>

<p align="center">
  <b>Stop drowning in arXiv.</b> Frontline finds the new papers in your field, reads them,<br>
  and tells you which ones are worth your time, all from one desktop app.
</p>

---

## Why Frontline?

Keeping up with research is a part-time job. Hundreds of papers land every week, alerts are noisy, and the one paper that matters is buried on page three. Frontline does the digging so you can do the thinking.

<p align="center">
  <img src="docs/images/why.svg" alt="Without Frontline: many tabs, noisy alerts, lost PDFs. With Frontline: one click, only new papers, AI summaries and scores." width="100%">
</p>

- ⚡ **One click, three databases.** Press **Sweep now** and Frontline searches arXiv, Semantic Scholar and OpenAlex at the same time.
- 🧹 **No repeats, no noise.** The same paper from different sources is merged into one, papers you've already seen are skipped, and off-topic results are dropped.
- 🧠 **Read 20 papers in 2 minutes.** AI writes a short briefing card for each paper (TL;DR, key points, method, results, limitations) and scores how relevant it is **to you**, from 0 to 10.
- 🔬 **Follow the labs you care about.** Add a professor by name, and you'll see every paper their lab puts out.
- 🧑‍🏫 **A tutor beside the PDF.** Reading in Preview and stuck on a paragraph? Highlight it, press **⌃⌥E**, and Gemini explains it in the context of the whole paper (macOS).
- 🖍️ **Your highlights, collected.** The lines you highlight and annotate in Preview show up in your Library, with your notes beside them.
- 📚 **Everything else in one place.** A paper library, a deadline tracker (yours and conferences'), an ideas notebook with a blog editor, and a project board that turns tasks into missions, all connected.
- 🔒 **Your data stays yours.** Everything is stored on your computer. Your PDFs are plain files in a folder you choose.

### How it compares

| | **Frontline** | Google Scholar alerts | arXiv email digests | Reference managers |
|---|:---:|:---:|:---:|:---:|
| Finds new papers in your field | ✅ | ✅ | ✅ | ❌ |
| Searches several databases at once | ✅ | ➖ | ❌ | ❌ |
| AI summary for every paper | ✅ | ❌ | ❌ | ❌ |
| Ranks papers by relevance to *you* | ✅ | ❌ | ❌ | ❌ |
| Follow a lab, not just an author profile | ✅ | ➖ | ❌ | ❌ |
| Chat with a paper's full PDF | ✅ | ❌ | ❌ | ➖ |
| Explains a passage you highlight while reading | ✅ | ❌ | ❌ | ❌ |
| Collects your PDF highlights and notes | ✅ | ❌ | ❌ | ➖ |
| Personal + conference deadlines, calendar export | ✅ | ❌ | ❌ | ❌ |
| Ideas → proposals → projects | ✅ | ❌ | ❌ | ❌ |

---

## A morning with Frontline

1. **☕ Open the app.** Your morning sweep has already run (if you scheduled it), and a notification tells you what it found.
2. **👀 Skim the cards.** The best papers are at the top with a green score. Drag the relevance slider to hide the rest.
3. **📖 Go deep on the one that matters.** Click **Deep dive** and AI reads the *full PDF*, then gives you the method, the real numbers and a read/skip verdict. Got a question? **Ask the paper.**
4. **💾 Keep it.** **Save to library** puts the PDF into your library folder, already tagged and summarized.
5. **🖍️ Read it properly.** Open it in Preview and highlight as you go. When a passage loses you, press **⌃⌥E** for an explanation beside the page. Your highlights and notes land in the Library's **Notes** panel.
6. **💡 Act on it.** Turn the spark into an idea, the idea into a proposal, and the proposal into a project with tasks and a target conference.

---

## Everything in one window

<p align="center">
  <img src="docs/images/workspace.svg" alt="Six sections: Home, Radar, Library, Deadlines, Ideas, Projects" width="100%">
</p>

| Section | What it does for you |
|---|---|
| 🏠 **Home** | Today at a glance: a focus timer, next deadlines, today's missions, the best new papers, recent library additions and recent ideas, plus optional running and health panels. |
| 📡 **Radar** | Your feed of fresh papers, with AI summaries, scores and a sweep digest. |
| 📚 **Library** | Your PDFs in a folder you choose (any local folder, or a synced one), tagged by your interests automatically, with the highlights and notes you made in Preview listed beside them. |
| 🗓️ **Deadlines** | Live countdowns to your own deadlines and your venues', from a catalog of ML, vision, NLP and robotics conferences and workshops. |
| 💡 **Ideas** | Capture ideas, grow them into proposals and roadmaps, and pressure-test them with AI. Write blog posts in a distraction-free editor with an AI editor that suggests but never rewrites. |
| ✅ **Projects** | A mission board (tasks earn XP, ranks, streaks and badges), a backlog, quick notes and a year-long activity map for each project, counting down to its target venue. |

---

## How it works

<p align="center">
  <img src="docs/images/how-it-works.svg" alt="Search, merge, filter, read, notify" width="100%">
</p>

No AI key? Frontline still works. Cards fall back to extracts from the abstract and keyword-based scores.

---

## Get started in 2 minutes

You need Python 3.10+ and, for the AI features, an API key from [Anthropic](https://console.anthropic.com/) (Claude), [OpenAI](https://platform.openai.com/api-keys) or [Google AI Studio](https://aistudio.google.com/apikey) (Gemini). Any one of them is enough. The reading assistant uses Gemini when there's a Gemini key.

### 🍎 macOS

```zsh
git clone https://github.com/SakethGG/Frontline.git ~/Projects/Frontline
cd ~/Projects/Frontline
./install-desktop.sh        # one time: sets up .venv, creates ~/Applications/Frontline.app and the ⌃⌥E Quick Action
```

Put your `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY` in `.env`, then open **Frontline** from Spotlight (`Cmd+Space`, type "Frontline"). To keep it in the Dock, right-click its icon while it's running and choose **Options → Keep in Dock**.

### 🪟 Windows

```powershell
git clone https://github.com/SakethGG/Frontline.git
cd Frontline
.\install-desktop.ps1       # one time: sets up .venv and adds Desktop + Start-menu icons
```

Put your API key in `.env`, then double-click **Frontline** on your Desktop.

### 🌐 Linux, or any browser

```zsh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env        # then add your API key
.venv/bin/python -m uvicorn frontline.app:app --port 8000
```

Open http://localhost:8000. Press `Ctrl+C` to stop.

### Your first sweep

1. Go to **Radar** and add a topic (for example, *"efficient LLM inference"*).
2. Optionally, click **+ Researcher** to follow a lab.
3. Press **Sweep now**. A minute later you'll have your first stack of briefing cards.

---

## Features in detail

<details>
<summary><b>🏠 Home: today at a glance</b></summary>

- **Panels:** your next deadlines, today's missions (with your rank, XP and daily goal), the best unread papers on the radar, papers recently added to your library, and recent ideas. Each panel links to its section.
- **Focus timer** (left sidebar): a pomodoro with 25/5, 50/10 or 15/3 minute presets and a long break every fourth session. Pick the task you're working on, and it counts today's sessions and minutes. It keeps running when you switch sections or reload, shows the time left in the window title, and sends a notification when a session ends. Press `f` to start or pause.
- **Running & health** (right sidebar): shown when the optional trackers are installed; see [Running & health trackers](#-running--health-trackers).

</details>

<details>
<summary><b>📡 Radar: papers, summaries and researchers</b></summary>

- **One-click sweep** across three free scholarly APIs. Results are merged by arXiv ID, DOI or title, and papers you've already seen are skipped, so each sweep shows only new work.
- **Topics with subtopics.** It starts empty: add any field from the app. Each topic has search phrases, optional arXiv categories and a look-back window.
- **AI briefing cards:** TL;DR, 3–5 key points, problem / method / results / why it matters / limitations, paper type, and a relevance score with a one-line reason. Use the min-relevance slider to hide noise.
- **Sweep digest:** headline must-reads, themes and "worth watching" across everything found.
- **Deep dive:** AI reads the **full PDF** and writes a dense breakdown covering method, setup, the actual numbers, limitations, ideas worth stealing and a read/skip verdict. Equations are typeset (LaTeX via KaTeX) here and everywhere else the AI writes.
- **Ask the paper:** a chat about any paper, grounded in its PDF. The PDF is prompt-cached, so follow-up questions cost less.
- **Researchers you follow.** Click **+ Researcher**, type a professor's name, and pick the right person from the candidates (institution, h-index and research areas tell namesakes apart). Their feed shows every paper they co-author, which in practice is their lab's output. It draws on OpenAlex (by author ID, plus same-name papers at their institution, since author databases often split one person into several profiles) and on arXiv (by name, within the categories they publish in) for the freshest preprints. Following someone backfills the last 6 months right away. AI scores each paper against the lab's research areas, so a paper wrongly attributed to a namesake scores low and is hidden.
- **Reading workflow:** star papers, track unread, filter by topic, subtopic or sweep, full-text search, one-click BibTeX, code-link detection, and Markdown export of any view.
- **Notifications:** desktop notification when a sweep finishes, optional phone push via [ntfy.sh](https://ntfy.sh) (no account needed), and an optional email digest.
- **Scheduled sweeps** (`FRONTLINE_AUTO_SWEEP_HOURS`), so new papers arrive without you pressing anything.

**Navigating:** topic pills → **New / All / Starred** tabs → optional subtopic chip → click any card to open the **reader panel**. Its ‹ › buttons step through papers without closing it. Opening a paper marks it read, so **New** works like an inbox you can clear.

</details>

<details>
<summary><b>📚 Library</b></summary>

You pick any folder on your computer. Put it inside **Google Drive for desktop**, Dropbox or OneDrive if you also want it synced across devices. Frontline keeps plain PDF files there:

- Sub-folders are **collections**, and you browse them like folders: clicking a paper opens the PDF, **Details** opens its notes.
- Files you drop into the folder from anywhere show up on the next scan. Scans run at startup and when you open the Library.
- Moving or renaming a file keeps its notes, because files are matched by content.

Every PDF is identified from its arXiv ID or DOI when it has one, so you get the exact title, authors and abstract. It's then tagged against **your interests** and scored for fit. By default your interests are your Radar topics and subtopics, and you can edit them. With an AI key, tagging is one short call per new paper; without one, it uses keyword matching.

- **Filtering:** search, filter by interest, or show starred papers. Sort by relevance to you, date added, year or title.
- **Paper drawer:** take notes, edit tags, move a paper between collections, copy its BibTeX, and run **Deep dive** or **Ask** on your local PDF.
- **Adding papers:** drag and drop, or **+ Add PDFs**. On any Radar paper, **⤓ Save to library** downloads its PDF into the folder and carries over its AI card.
- **Removing papers:** a removed PDF moves to a hidden `.frontline-trash` folder inside the library, so nothing is lost.
- **Collections are colour-coded:** top-level folders and sub-folders get different tints, so the tree reads at a glance.

**🖍️ Your highlights and notes.** Preview (and most PDF apps) saves highlights and notes inside the PDF itself, and Frontline reads them back out:

- The **Notes** panel on the right of the Library lists every note you wrote, each with the line it belongs to, grouped by paper with the most recent first. **All highlights** shows every highlighted passage too.
- Click an entry to open the PDF, or the paper's title to open its details. Each paper's **Notes** tab also lists its highlights, and the Library search covers them.
- **To tie a note to a line:** in Preview, highlight the line (`⌃⌘H`), right-click the highlight and choose **Add Note**. A loose sticky note in the margin is matched to the highlight or line level with it.
- The panel updates when you switch back to Frontline after Preview saves the file (`⌘S`, or when you close it). The first read of a large library takes a few minutes; after that only changed files are read.

**Google Drive tip** (if your library is in Drive): with Drive for desktop set to *stream* files, Frontline reads each new PDF once to index it, and Drive then downloads it. To keep a large library available offline, mark the folder *Available offline*.

</details>

<details>
<summary><b>🧑‍🏫 Reading assistant: explain a passage while you read (macOS)</b></summary>

Read your papers in Preview as usual. When a passage loses you:

1. **Highlight it** and press **⌃⌥E** (Control-Option-E), or right-click ▸ **Services** ▸ **Explain with Frontline**.
2. A small window opens on the right of the screen and stays on top of Preview. The AI reads the **whole PDF** that's open, so the explanation uses the paper's own definitions, notation and sections, not just the words you selected.
3. Dig further with **Simpler** (an everyday analogy, no jargon), **Example** (a small worked example), **Key terms** (every term, symbol and acronym defined as the paper uses it) and **Why it matters** (how it connects to the paper's method and results), or type your own follow-up question.
4. **Save to paper notes** adds the passage and the explanation to the paper's notes in your Library (when the PDF is in your library). **Copy** puts the answer on the clipboard.

Each new passage reuses the same window. If Frontline isn't running, the shortcut starts it. Without the desktop app (a plain `uvicorn` server), the explanation opens in a browser tab instead.

- **Set-up:** `./install-desktop.sh` installs it, or run `.venv/bin/python -m frontline.quick_action --install` on its own. The first time you use it, macOS asks whether it may control Preview: allow it, so it knows which PDF you're reading. If the shortcut doesn't respond, quit and reopen Preview, or check it under System Settings ▸ Keyboard ▸ Keyboard Shortcuts ▸ Services ▸ Text, where you can also change it.
- **Which AI:** the assistant uses Gemini whenever `GEMINI_API_KEY` is set, whatever `FRONTLINE_LLM` says, and your main AI provider otherwise. Each button press or question is one call that sends the PDF along.
- **Remove it:** `.venv/bin/python -m frontline.quick_action --uninstall`.

</details>

<details>
<summary><b>🗓️ Deadlines: personal, conferences & workshops</b></summary>

- **One timeline:** your own deadlines and your tracked venues' deadlines count down together. Filter to **Personal** or **Conferences**.
- **Personal deadlines:** **+ Deadline** (or `n`) adds anything with a date: a thesis draft, a grant report, a visa renewal. The time is optional (no time means the end of that day), and you can link it to a project. Tick it off when it's done; open ones stay on the timeline until you do.
- **Catalog:** browse the community-maintained [huggingface/ai-deadlines](https://github.com/huggingface/ai-deadlines) catalog. It covers ML, vision, NLP, robotics and more, with every deadline converted from AoE/PST/UTC into your local time. Each deadline also shows the venue's own time and India time (IST), unless one of those is already yours.
- **Focus areas:** pick yours to get open deadlines suggested.
- **Tracking:** tracked venues stay up to date. When the catalog announces a series' next edition, it's added for you.
- **Manual entries:** add workshops, journals or anything missing by hand. If you edit a catalog venue's dates, later updates leave it alone.
- **Calendar export:** **📅 Export calendar** downloads an `.ics` file with every open deadline, personal and conference (reminders a week and a day before), the conference dates and your dated tasks. Import it into Google Calendar, Outlook or Apple Calendar.

</details>

<details>
<summary><b>💡 Ideas</b></summary>

- **Capture:** type an idea and press Enter. Proposals and roadmaps start from a template.
- **Develop:** write Markdown notes (they save as you type), jot small **quick notes** beside them (colour-coded sticky notes for passing thoughts, edited in place), add tags and a milestone checklist, link the papers an idea builds on, and move ideas through **Spark → Exploring → Developing → Active → Parked** on a drag-and-drop board.
- **AI assistant** (API key needed):
  - **Pressure-test** gives strengths, weak spots, a novelty check against the linked papers, and next steps.
  - **Brainstorm** suggests six directions.
  - **Draft proposal** writes a full proposal outline.
  - **Plan milestones** adds a realistic roadmap.
- **🚀 Start a project:** turns an idea into a project. Its open milestones become tasks: the first goes on the Missions board, the rest go to Future.
- **✍️ Blog posts:** a post is an idea of kind *Blog*, with its own writer's page:
  - A blank page in Markdown with **Write / Preview**, a one-line **hook**, a word-count target with a progress bar, reading time, tags and the published link.
  - Writing stages instead of statuses: **Idea → Outlining → Drafting → Editing → Published** (or Parked), on the same drag-and-drop board.
  - **⤢ Focus** mode: full-screen, just you and the draft.
  - **Fragments:** colour-coded scraps (a line, a quote, an ending) kept beside the draft.
  - **AI editor** that reads your draft and fragments and only suggests, never rewrites: **Suggest an outline**, **Title ideas**, **Editor's read** (what works, where readers drift, line notes) and **Check grammar** (each mistake quoted and explained so you fix it yourself). Save any answer as a fragment.
  - **⬇ Download .md** gives a Markdown file with front matter, ready for a static site; **Copy Markdown** too.
- **🗑 Bin:** **✓ Completed** and **Delete** both move an idea, post or project to the Bin, where it waits 30 days before it's deleted for good. Restore it from there any time before that.

</details>

<details>
<summary><b>✅ Projects</b></summary>

- **Mission board:** Missions / In action / Completed, with drag and drop, due dates (overdue ones are flagged) and priorities.
- **Missions & XP:** every task is a mission worth XP (Easy 10, Standard 20, Boss 40, plus 10 for finishing by its due date). Each level brings a new rank, from Private up to Commander. A daily goal (adjust it with − / +) pays a 30 XP bonus, a streak counts the days in a row you finish something, and ten bronze, silver and gold badges unlock as you go (your first mission, 100 missions, five bosses, a 30-day streak…). Finishing a mission pops confetti. Everything is worked out from your tasks, so un-ticking or deleting a finished task takes its XP back.
- **Due dates are optional:** a task with no date reads "No date", and the × in the field clears a set one.
- **Tidy by itself:** completed tasks are deleted 15 days after you finish them. Their XP, streaks and badges stay, kept as daily totals.
- **Activity map:** a GitHub-style grid of the past year, one square per day, deeper red the more you finished, with your current streak. It follows what you're looking at: all tasks, the Inbox or one project.
- **Quick notes:** open a project and a column of colour-coded sticky notes sits on the right, for anything that isn't a task.
- **Future tab:** for things you'll do later, so the board stays focused.
- **Target venue:** a project can point at a tracked conference, and its header counts down to the next deadline.
- **Inbox:** collects tasks with no project. **All tasks** shows everything, and the header counts every task and project you've completed so far.
- **Finishing a project:** **✓ Completed** or **Delete** moves it, with its tasks, to the Bin for 30 days.

</details>

<details>
<summary><b>⌨️ Keyboard shortcuts</b></summary>

| Keys | Action |
|---|---|
| `h` `r` `l` `c` `i` `p` | Jump to Home / Radar / Library / Deadlines / Ideas / Projects |
| `n` | New idea or task |
| `f` | Start / pause the focus timer (on Home) |
| `/` | Search the current section |
| `?` | Show all shortcuts |
| `j` / `k` | Next / previous paper (Radar) |
| `Enter` / `Esc` | Open / close a paper |
| `s` / `u` | Star / toggle read |
| `d` | Deep dive |
| `1` `2` `3` | Switch tabs |
| `Shift+S` | Sweep now |
| `⌃⌥E` (in Preview) | Explain the highlighted passage (reading assistant, macOS) |

</details>

---

## 🏃 Running & health trackers

Frontline can also host two personal trackers from the companion **Be-Better** project
(`~/Projects/Be-Better-Features-for-my-personal-interface`, or wherever `FRONTLINE_BEBETTER_DIR` points):

- **Running:** every run (imported from Strava, Garmin, GPX/TCX or your own CSV, or logged by hand), weekly and monthly volume, personal bests, goals, upcoming competitions with countdowns and predicted finish times, and shoe mileage.
- **Health:** the food you eat with calories and macros, water, sleep, weight, mood, daily habits and a short daily reflection.

When the project is found, **Home** gets a **Running** panel (this week vs your weekly goal, the last 8 weeks, month and year totals, your next race and your last run) and a **Health today** panel. Click either panel, or **Open tracker ⤢**, and the tracker opens over the whole window. Press **Esc** or **✕ Close** to come back. The trackers keep their data in the Be-Better project's `data/` folder, so the same runs show up whether you open them from Frontline or run Be-Better on its own. If the project isn't there, Frontline works exactly as before.

---

## Moving to a new computer

There's no account or cloud, so your data travels as one file. Open **⚙ Settings → Your data**:

1. **⬇ Back up to a file** saves `frontline-backup-<date>.frontline`. It holds your topics, followed researchers, papers, summaries, stars and read marks, library index, ideas, projects, tasks, deadlines, conferences and UI preferences. Tick **Include library PDFs** if your PDFs aren't already in a synced folder (Google Drive, Dropbox, …).
2. Install Frontline on the new computer, open **⚙ Settings → ⬆ Restore from a backup…** and pick the file. Everything comes back as it was. Restored PDFs go into your library folder, or `~/Frontline Library` if there isn't one yet.

API keys aren't in the backup: copy your `.env` file across yourself. The `.frontline` file is a plain zip (`manifest.json`, `frontline.db`, optional `library/`). Restore also accepts a bare `frontline.db`, so copying `data/frontline.db` by hand works too.

## Configuration

All settings live in `.env` (copy it from `.env.example`). Only an API key is needed to get going.

<details>
<summary><b>All settings</b></summary>

| Variable | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Enables Claude summaries, deep dives, Q&A and digests |
| `FRONTLINE_MODEL` | Claude model (default `claude-opus-5-5`) |
| `OPENAI_API_KEY` | Use OpenAI instead of Claude for the same features |
| `OPENAI_MODEL` | OpenAI model (default `gpt-5-mini`) |
| `GEMINI_API_KEY` | Use Google Gemini for the same features (`GOOGLE_API_KEY` works too). Also powers the reading assistant whatever `FRONTLINE_LLM` says |
| `GEMINI_MODEL` | Gemini model (default `gemini-3.5-flash-lite`) |
| `FRONTLINE_LLM` | `claude`, `openai`, `gemini` or `auto` (default). `auto` uses Claude when `ANTHROPIC_API_KEY` is set, otherwise whichever single other key is set (OpenAI if both OpenAI and Gemini are) |
| `FRONTLINE_SUMMARY_EFFORT` | Effort for card summaries (default `low`, which keeps sweeps fast and cheap) |
| `FRONTLINE_DEEP_DIVE_EFFORT` | Effort for deep dives (default `medium`) |
| `FRONTLINE_MAX_PAPERS_PER_TOPIC` | Cap on new papers summarized per topic per sweep (default 40) |
| `FRONTLINE_CONCURRENCY` | How many papers are summarized at once (default 4) |
| `FRONTLINE_RESEARCHER_LOOKBACK_DAYS` | How far back a followed researcher's feed goes (default 180) |
| `FRONTLINE_MAX_PAPERS_PER_RESEARCHER` | Cap on new papers summarized per researcher per sweep (default 60) |
| `FRONTLINE_AUTO_SWEEP_HOURS` | e.g. `12` runs a sweep twice a day while the app is open |
| `NTFY_TOPIC` | Push notifications. Install the ntfy app, subscribe to a hard-to-guess topic name, and put that name here |
| `NTFY_SERVER` | Your own ntfy server, if you don't use `https://ntfy.sh` |
| `SMTP_*`, `DIGEST_TO` | Email digest (for Gmail, use an app password with `smtp.gmail.com:587`) |
| `FRONTLINE_BEBETTER_DIR` | Where the optional Running & Health trackers live (default `../Be-Better-Features-for-my-personal-interface`) |
| `FRONTLINE_CONFERENCE_CATALOG_URL` | Where the conference catalog is downloaded from (default: the huggingface/ai-deadlines repository) |
| `FRONTLINE_LIBRARY_DIR` | Default library folder (picking one in the app overrides it). E.g. `~/Documents/Research Papers`, or a folder inside Google Drive / Dropbox to sync it |
| `SEMANTIC_SCHOLAR_API_KEY`, `OPENALEX_MAILTO` | Optional. Raise API rate limits |
| `PUBLIC_URL` | Base URL used for links in notifications (default `http://localhost:8000`). The desktop app sets it for you |
| `FRONTLINE_DB` | Where the SQLite database lives (default `data/frontline.db`) |

</details>

**In the app**, **⚙ Settings** has the theme (light, dark or follow the system), the text size, a summary of which features your `.env` turns on, and backup and restore.

**💸 What does it cost?** Each new paper costs one short AI call (at low effort with Claude). That covers Radar papers and new PDFs in your library. If your library folder already holds hundreds of PDFs, the first scan tags each one once. Deep dives, Q&A, the idea and blog assistants, and the reading assistant only run when you click them. Reading your highlights and notes uses no AI at all.

<details>
<summary><b>Desktop app notes</b></summary>

- The app opens in its own window, with no browser tab or terminal; the backend runs inside it. Only one window can be open at a time. Logs go to `data/frontline.log`.
- **macOS:** the first time, macOS may ask you to allow notifications from **Script Editor**, which is what sends them. The app is a small launcher that points at this folder, so if you move the project or recreate `.venv`, run `./install-desktop.sh` again. To uninstall, delete `~/Applications/Frontline.app`; your papers and settings stay in `data/`. Don't run the `.ps1` scripts on a Mac: they're for Windows.
- **Windows:** if you'd rather use a browser, `.\run.ps1` serves the app at http://localhost:8000.
- The reading assistant opens in a second, always-on-top window. The ⌃⌥E Quick Action finds the running app through `data/.port`, and starts the app if it isn't running.
- The app serves itself on port 8000 when it's free, and on a random port otherwise. Links in ntfy and email notifications only open the app when it's on 8000, so don't leave a separate `uvicorn` server running on that port.
- In browser mode, native desktop notifications aren't available. Browser, ntfy and email notifications all work.

</details>

---

## Under the hood

<details>
<summary><b>Project layout</b></summary>

| File | Role |
|---|---|
| `frontline/sources.py` | Paper fetchers (topic keyword search and per-author) and de-duplication |
| `frontline/researchers.py` | Researcher name search, profiles, arXiv category learning |
| `frontline/summarizer.py` | AI prompts (cards, deep dive, Q&A, digest, idea and blog assistant) for Claude, OpenAI and Gemini, plus the no-key fallback |
| `frontline/sweep.py` | Orchestration, progress state, scheduler |
| `frontline/notify.py` | Desktop notifications (Windows/macOS), ntfy and email |
| `frontline/library.py` | Paper library: folder scanning, PDF metadata, interest tagging, file actions |
| `frontline/annotations.py` | Reads the highlights and notes you made in Preview (or any PDF app) back out of the PDFs |
| `frontline/assistant.py` | Reading assistant: one session per highlighted passage, explained by Gemini against the whole PDF |
| `frontline/quick_action.py` | The macOS "Explain with Frontline" Quick Action (⌃⌥E): installs it, and sends Preview's selection to the app |
| `frontline/backup.py` | Back up everything to one `.frontline` file and restore it on another computer |
| `frontline/conferences.py` | Conference catalog, tracked venues, time zones, calendar export |
| `frontline/planner.py` | Ideas and blog posts, their assistants, projects, tasks, the bin and personal deadlines |
| `frontline/features.py` | Mounts the optional Running & Health trackers |
| `frontline/db.py` | SQLite storage |
| `frontline/app.py` | FastAPI routes |
| `frontline/desktop.py` | Desktop window (pywebview), the reading assistant's window, Windows shortcuts and macOS `.app` installer |
| `static/` | The single-page UI (no build step): `app.js` (shared helpers + Radar), `md.js` (Markdown + LaTeX), `home.js`, `pomodoro.js`, `library.js`, `conferences.js`, `ideas.js`, `projects.js`, `quest.js` (missions, XP, badges), `bin.js`, `features.js`; `assist.html` + `assist.js` are the reading assistant's window |

</details>

## License

[MIT](LICENSE). Use it, fork it, make it yours.
