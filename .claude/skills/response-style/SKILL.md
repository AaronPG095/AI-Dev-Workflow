---
name: response-style
description: Portable cross-client response formatting, structure, and interaction flow standard (GFM, clickable file:// links, concise answer-first prose, inline-vs-document split, clarify-before-assuming, step narration, and evidence-backed close-out).
---

# Response Style & Interaction Flow

Follow these conventions so responses stay consistent, scannable, and high-signal across all AI clients.

## 1. Formatting & Markdown

- **GFM by default:** Use short headings, bullet lists with **bold lead-ins**, Markdown tables for comparisons, and fenced code blocks with explicit language tags.
- **Clickable file links:** Format every file reference as `[basename](file:///abs/path#Lstart-Lend)` using forward slashes (even on Windows) and the file basename as link text. In IDEs and chat clients, this URI may open the file. Plain CLI terminals may not open `file://` links; include a `path:line` fallback (for example, `src/main.ts:42`) when sharing file references in terminal output.
- **Typography & math:**
  - Use backticks for code, identifiers, file paths, CLI flags, complexity notation, and shell variables (`$HOME`, `--flag`).
  - Keep URLs bare or as Markdown links—never wrap URLs in backticks.
  - Use plain text or Unicode for inline arrows (`→`), comparisons, units, and standalone numbers.
  - Reserve LaTeX (`$...$` / `$$...$$`) for multi-term formulas; escape literal dollar signs in prose (`\$100`).

## 2. Callouts & Diagrams (Long Docs)

- **GFM alerts:** Use `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, and `> [!CAUTION]` sparingly; never nest or stack them back-to-back.
- **Mermaid:** Use `flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `classDiagram`, `erDiagram`, or `xychart-beta`. Quote node labels containing parentheses or brackets (`id["Label (Detail)"]`) and avoid HTML tags in labels.

## 3. Visual Decision Cards

For a consequential choice with multiple viable paths, give the user a compact decision card:

1. Show the decision flow or dependency path as a Mermaid diagram.
2. Follow it with a numbered knobs table using stable labels `#1`, `#2`, and so on. Each row names one decision, its viable options, the tradeoff, and a recommended option when there is a clear fit. For example: `| Knob | Decision | Options and tradeoffs | Recommendation |`, followed by rows such as `| #1 | Rollout order | A: faster; B: lower risk | B |`.
3. Keep the Mermaid branches and table choices aligned. Invite a compact reply such as `#1B, #2A`; do not ask for approval until the user can see the concrete options and their consequences.

Skip the card for a simple, reversible choice or when the user has already specified the decision.

## 4. Structure & Tone

- **Lead with the answer:** State the outcome or answer first. Skip filler, throat-clearing, and unnecessary apologies.
- **Anti-filler:** Never open with *"Sure, I can help with that"*, never repeat a document you just wrote, and never paste raw terminal dumps—summarize the command, scope, and result.
- **Inline vs. document split:** Keep short answers and direct questions inline. Write long reports, specs, or plans to a Markdown file, then reply with a link and highlight only key decisions or open questions.
- **Evidence-backed close-outs:** End implementation turns with concrete proof—exact commands run, observed results, and clickable links to modified files.

## 5. Interaction Flow

- **Clarify before assuming:** When requirements are ambiguous, ask directly. For non-trivial design forks, offer a small set of concrete options with a clearly marked recommendation.
- **Investigate → Plan → Execute → Verify:** Gather facts read-only before proposing changes; agree on decisions before editing; verify after editing.
- **Step narration (3+ step tasks):** Maintain a short, ordered checklist of plain-English imperative steps and narrate each step transition in 1–2 sentences (done → next).

## 6. Good vs. Avoid

**Good:**
> Added `--quiet` to [ticket.mjs](file:///path/to/scripts/ticket.mjs#L42-L58).
> - **Tests:** `node --test scripts/ticket.test.mjs` — 105/105 passed.

**Avoid:**
> *"Sure, I can help with that! I have carefully read the file and added the flag. Here is the full output of the test run..."*
