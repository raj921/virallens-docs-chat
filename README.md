# Proofbook

Upload your documents and ask questions about them. Every sentence in an answer links to the exact words in your document that support it. If the documents don't support an answer, Proofbook says so instead of guessing.

Built for the ViralLens take-home "Chat With Your Documents".

## Submission

- Deadline: 12 Dec 2026, about 2:08 PM IST (48 hours from the brief), by reply to the assignment email.
- Repo with commit history: this repo.
- Way to run it: `npm run dev` (below). Live URL: not deployed yet.
- README: this file.
- AI setup and one place the AI was wrong: [below](#ai-setup).
- Demo video: not recorded yet.

## Run it

You need Node 22.18 or newer (tested on 25.6), a free [Neon](https://neon.tech) Postgres database, an [OpenRouter](https://openrouter.ai) key and a [DeepSeek](https://platform.deepseek.com) key.

```bash
npm install
```

```bash
cp .env.example .env
```

Fill in `DATABASE_URL`, `EMBED_API_KEY` and `RERANK_API_KEY` (both the OpenRouter key), and `CHAT_API_KEY` (DeepSeek). Then:

```bash
npm run dev
```

That creates the tables if they're missing, starts the API on port 4000 and the site on http://localhost:3000.

Other commands:

```bash
npm test
```

```bash
npm run eval
```

`npm test` runs the unit tests (needs [Bun](https://bun.sh)). `npm run eval` runs the end-to-end evals against a throwaway Neon branch (needs `npx neonctl auth` once).

## How it works

```
Next.js (app/, components/)  ->  /api/*  ->  Express (server/)  ->  Neon Postgres + pgvector
                                                 |
                                OpenRouter (embed, rerank)   DeepSeek (writer)
```

1. Upload. The API takes a PDF, TXT or Markdown file up to 4 MB. `unpdf` pulls the text out page by page. Each page is split into chunks of about 1,200 characters on paragraph and sentence boundaries, and each chunk repeats the last sentence or paragraph of the one before, so a split doesn't lose context. Every chunk is stored with a header (`fees.pdf · page 3`), an embedding, and a full-text index. The original file is never stored.
2. New versions. Uploading a file with the same name as an existing one deletes the old document and its chunks and inserts the new one in a single transaction, bumping its version. There is never a moment where both versions are searchable.
3. Search. A question runs two searches over the user's own chunks: vector similarity (top 40) and Postgres full-text search (top 40). They are merged with reciprocal rank fusion, and a reranker (`nvidia/nemotron-3.5-rerank-8b`) picks the best 6. Full-text search catches exact terms like clause numbers and names that embeddings miss.
4. Writer. DeepSeek gets the 6 chunks, each wrapped in a `<source>` tag, and must reply with JSON: an answer where every sentence ends in a marker like `[1]`, plus a word-for-word quote for each marker.
5. Editor. Plain code in `server/answer.ts` checks the draft. A sentence survives only if every quote it cites appears in the source chunk, and every number in the sentence appears in those quotes. Anything else is dropped. If nothing survives, the answer is "I couldn't find this in your documents, so I won't guess." The UI shows each quote in a side panel when you click its marker.

Every document and search query filters by the signed-in user's id. Sessions are random 32-byte tokens stored hashed, sent as an httpOnly cookie. Passwords are hashed with scrypt.

## Decisions and trade-offs

- The editor is code, not a second model. A model asked "is this supported?" can be talked out of the right answer by the same document it is checking. A substring check can't. The cost: the editor checks that the quote and numbers are real, not that the sentence means the same thing as the quote.
- Drop sentences instead of flagging them. A user who makes decisions from these answers shouldn't have to read warnings. Showing less is safer than showing something unproven, so the product leans towards "I couldn't find this".
- No streaming. The editor needs the whole draft before it can check it, so answers arrive in one piece after a few seconds instead of word by word.
- Same file name means new version. It is the simplest rule a user can predict, and it matches how people save files ("contract.pdf" again). Renaming a file creates a separate document.
- Exact vector search, no HNSW index. Every search scans only the user's own chunks, which is fast at this size and never misses a match the way approximate indexes can when filtered by user.
- Hybrid search plus a reranker. Contracts and policies are full of exact terms that embeddings blur. Fusion is a few lines of SQL; the reranker is a single API call and the search still works if it fails.
- Express runs as plain TypeScript through Node's type stripping, with no build step. The site proxies `/api/*` to it, so cookies stay first-party.

## What I didn't build, and why

- OCR for scanned PDFs. Scanned files are rejected with a clear message. OCR adds a heavy dependency and a new class of misread numbers, which is the one thing this product must not do.
- Table structure. Tables are read as text rows. That answers lookups like "what is the cheque bounce charge" (tested), but multi-row questions and merged cells can fail.
- Conversation memory. Each question is answered on its own, so follow-ups like "and the second one?" don't work. Carrying history into retrieval is easy to get subtly wrong.
- Version history. The old version is deleted, as users asked. There is no way to compare or restore it.
- Password reset, email verification and rate limiting. Needed before a public launch, not for a first version tested by a few people.
- Files larger than 4 MB, to stay under hosting request limits.

## Biggest risks

- A true quote attached to a false sentence. The editor proves the quote and numbers exist, but "you can prepay" and "you can't prepay" can cite the same clause. A wrong answer like that would look fully sourced.
- Documents that lie. If a document someone else wrote says the rate is 2%, Proofbook will quote it faithfully. Injected instructions can't make it show a quote that isn't in your documents, but they can make the writer leave things out or refuse.
- Third parties see document text. Chunks go to OpenRouter's embedding and rerank models and to DeepSeek. The default models are free tiers, whose providers may keep inputs; for real private documents, switch `EMBED_MODEL`, `RERANK_MODEL` and `CHAT_*` to paid providers with no data retention.
- "Deleted" isn't instant everywhere. Rows and chunks are gone from the database immediately, but Neon keeps point-in-time history for its restore window, and providers may hold request logs.
- Free model rate limits. A long PDF means many embedding calls, and the free tier can throttle them.

## Evals

`evals/` holds end-to-end tasks that drive the real API like a user would, then check the answer and the database independently. Each run gets a fresh Neon branch, deleted at the end. The first task, `version-replace-rate`, uploads a loan agreement at 8.40%, re-uploads it at 8.15%, asks for the rate, and checks six things: the answer says 8.15, never 8.4, every quote is from the new version, a quote actually holds 8.15%, there's one document at version 2, and no old chunk survives. The spec is in [Task.md](evals/proofbook/tasks/version-replace-rate/Task.md). Planned next: refusal, table lookup, delete, cross-user privacy and injection.

## AI setup

I built this with Claude Code. What it worked from:

- [CLAUDE.md](CLAUDE.md): twelve UI rules (one primary action, 8 px grid, five type sizes, one accent colour, AA contrast, no decorative shadows), plus `AGENTS.md` pointing at the Next.js 16 docs in `node_modules`.
- Rules turned into checks where possible: a lint rule in `eslint/design-scale.mjs` blocks off-scale type and spacing, and `app/tokens.test.ts` checks the type scale and contrast in light and dark mode.
- The writer prompt is `SYS` in [server/answer.ts](server/answer.ts).
- [.agents/skills/proofbook-world/SKILL.md](.agents/skills/proofbook-world/SKILL.md) describes the API, schema and eval conventions for writing new eval tasks.
- Installed skills for design and evals are listed in `skills-lock.json`.

### Where the AI was wrong

The first real eval run passed, but the evidence showed it passed by luck. DeepSeek answered "The rate is fixed at 8.15% … [1]. After that it resets … [1]", using `[1]` for two different quotes. The editor Claude wrote kept only the last quote for each marker, and it checked numbers against the whole chunk rather than the quote. So 8.15% was "proven" by a quote about the reset clause, which doesn't contain 8.15%. A user clicking the citation would have seen the wrong sentence.

I caught it by reading the full result instead of the pass/fail line. The fix (`8550a30`) gives each quote its own marker and requires a sentence's numbers to appear in its own quotes. The eval gained a check (`rate-quoted`) that fails this case, and two unit tests cover it.
