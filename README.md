# ☀️ ICARUS — Mock Test Engine

**Live site → https://aparajeets.github.io/Icarus/**

Drop a `.tex` (or `.pdf`) question paper and ICARUS turns it into a timed, exam-style
**CBT mock test** — questions *and* options shuffled, auto-graded with a total and a
section-wise breakdown, and a downloadable **`.tex` results report** containing every
data point (time per question, the option you chose, correct/wrong, visits, and more).

Built primarily for **IAT** and **NEST**, but it works for any MCQ / multiple-correct /
numerical paper. Everything runs in your browser — nothing is uploaded.

---

## ✨ Features

- **Input a `.tex` or a `.pdf`.** PDFs work two ways: **image questions** (renders &
  slices the paper so **diagrams/graphs are preserved**, with **OCR** for scanned papers and
  auto-detected answer keys), or an editable **text draft**. Or write `.tex` directly.
- **Shuffled every attempt** — question order (within each section) *and* option order are
  randomised, so it's never the same as the file. Toggle off if you want the original order.
- **Real CBT interface** — one question at a time, section tabs, a colour-coded question
  palette (answered / not answered / marked for review / not visited), Save & Next,
  Mark for Review, Clear, and a countdown timer that auto-submits.
- **Three question types** — single-correct **MCQ**, multiple-correct **MSQ**, and
  numerical-answer **NAT**, with negative marking and optional partial MSQ scoring.
- **Full LaTeX maths** via MathJax.
- **Full marks breakdown** — total score, percentage, per-section table (score, accuracy,
  time), and a per-question table (your answer, correct answer, marks, time, visits).
  Optional **best-N-of-M sections** scoring (NEST-style).
- **Downloadable results** — a **`.tex` report** (compiles to a clean PDF) *and* a
  **`.json`** file with every recorded data point.
- **Review mode** — walk every question with your answer, the correct answer and the
  worked solution.
- **Warm "sunset" dark theme** (gold on charcoal) with a light mode toggle. Fully responsive.

---

## ✍️ Writing a paper (`.tex` format)

Plain text. Lines starting with `%` are comments. Maths is normal LaTeX in `$ … $`.
See **`sample-iat.tex`** and **`sample-nest.tex`** for full examples.

```latex
\testtitle{IAT Mock 1}
\duration{180}            % minutes
\marks{4}  \negative{1}   % default marking
% \bestof{3}              % optional: count only the best N sections

\begin{instructions} +4 correct, -1 wrong. Good luck! \end{instructions}

\section[marks=4, negative=1]{Physics}

\question                 % MCQ — the * marks the correct option
A particle has $v(t)=3t^2-2t$. Acceleration at $t=2$ s?
\option $6$
\option* $10$
\option $8$
\begin{solution} $a=6t-2=10$ m/s$^2$. \end{solution}

\question[type=msq]       % multiple correct — several *
Which are vectors? \option* Velocity \option* Force \option Speed

\question[type=nat, answer=9.8, tol=0.2]   % numerical (no negative marking by default)
Speed after falling 1 s under gravity ($g=9.8$)?
```

**Question attributes** (optional, in `[...]`): `type=mcq|msq|nat`, `marks=`, `negative=`,
`answer=` & `tol=` (NAT), `partial` (MSQ). Type is auto-detected if omitted. Add a figure
with `\includegraphics{https://image-url}`.

### Importing a PDF (with OCR, diagrams & graphs)
Drop a `.pdf` and pick a mode:

- **🖼 Image questions (recommended — keeps diagrams & graphs).** ICARUS renders the PDF,
  finds each question by its number, and slices the page into one image per question —
  so **diagrams, graphs and figures are preserved exactly**. Scanned/photographed papers
  are read with **OCR** automatically. You get a preview grid; then paste the **answer key**
  (it's often **auto-detected** from the PDF) like `1C 2A 3B …` and start. Each question is
  shown as an image with A/B/C/D buttons.
- **🔤 Text draft.** Best for clean, selectable-text papers. ICARUS extracts the text
  (OCR fallback for scans) into an editable `.tex` draft. Mark the correct option in each
  question with a `*` (`\option* …`), then **Load this test**.

The importer detects question numbers strictly (so a paper no longer explodes into hundreds
of false "questions"), splits 1- or 2-column layouts, and recognises subject section headers.
For image questions the answer key is the one thing it can't read from a figure — paste it
(or let auto-detect fill it) to get scored.

---

## 🧮 Marking

- **MCQ** — `+marks` correct, `−negative` wrong, `0` unattempted.
- **NAT** — `+marks` if within `tol` of `answer`. **No negative marking by default.**
- **MSQ** — full marks only for the exact correct set; `−negative` if any wrong option is
  picked; `0` for an incomplete-but-not-wrong selection. Add `partial` for `+1` per correct
  option chosen.
- **`\bestof{N}`** — final score sums your best **N** section scores (the report shows which
  sections counted).

---

## 📄 The `.tex` results report

After submitting, download **Results report (.tex)** — a standalone LaTeX document
(`pdflatex`-ready) containing:

- A **summary** (score, %, time taken, attempted/correct/wrong, accuracy, avg time/question).
- A **section-wise** table (score, max, correct, wrong, unattempted, accuracy, time).
- A **per-question table** — your answer, correct answer, result, marks, time, visits.
- A **detailed log** — every question with its options (✓ correct, ← your choice), your
  result, marks, **time spent on that question**, visit count, and the solution.

The **Raw data (.json)** download has the same information machine-readable.

---

## ⌨️ Shortcuts (during the test)
`1`–`9` select/toggle an option · `→` Save & next · `←` Previous.

---

## 🚀 Hosting (already live)
This repo is deployed with GitHub Pages at **https://aparajeets.github.io/Icarus/**.
To run it elsewhere, just open `index.html` — it's a single self-contained file
(MathJax and pdf.js load from CDN).

---

*Made for Mission Icarus — NEST & IAT prep. ☼ Fly close to the sun.*

---

## Study Mode (source-linked flashcards)

Choose **Study a document** to turn a PDF, LaTeX file, or text file into active-recall
flashcards. Each revealed answer links back to the exact source passage and page. Native
PDF text stays in the browser; only scanned pages need OCR. The feature uses a managed
Unlimited-OCR endpoint plus a separate server-side text model to generate cards.

See [STUDY_MODE.md](STUDY_MODE.md) for the Vercel gateway and managed-GPU deployment.
