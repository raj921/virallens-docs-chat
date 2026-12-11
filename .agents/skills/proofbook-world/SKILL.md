---
name: proofbook-world
description: Project knowledge for building and running Proofbook evals. Use when writing an eval task, a fixture document, or a verifier for the Proofbook RAG API, or when running evals/run.ts.
---

# Proofbook world

Proofbook is a chat-with-your-documents app. The system under test is the Express API in `server/`, not a coding agent. A task drives it over HTTP like a user would, then checks the answer and the database.

## System

- Routes: `POST /api/auth/sign-up {email,password}` sets an httpOnly `sid` cookie. `GET /api/documents`. `POST /api/documents` with the raw file as body and `x-name` header (URL-encoded name, `.pdf|.txt|.md`, max 4 MB). `DELETE /api/documents/:id`. `POST /api/chat {question}` returns `{answer, sources: [{n, doc, page, quote}]}`.
- A refusal is exactly `NOPE` from `server/answer.ts` with `sources: []`.
- Answer sentences end in `[n]` markers; `n` matches `sources[].n`.
- Schema in `server/schema.sql`: `users`, `sessions`, `documents (user_id, name unique per user, version, pages)`, `chunks (doc_id, user_id, page, head, body, embedding, tsv)`. Deleting a document cascades to its chunks.
- Same-name upload replaces the old document in one transaction and bumps `version`.
- The model, embeddings and reranker are external: `CHAT_URL`/`CHAT_MODEL`/`CHAT_API_KEY`, `EMBED_*`, `RERANK_*` in `.env`. A run without them is invalid, not a failure.

## Running

- `npm run eval` (all tasks) or `npm run eval -- <task-id>`.
- `evals/run.ts` creates a Neon branch `eval-<timestamp>` from the linked project, starts the API on port 4100 against it, runs each task with a fresh user, then kills the API and deletes the branch. Nothing touches the main branch.
- Results go to `evals/results/<timestamp>.json`, one record per task with every check, the raw response and the DB evidence.

## Writing a task

- One folder per task: `evals/proofbook/tasks/<id>/` with `Task.md` (human spec) and `case.ts` exporting `id`, `run(client)` and `verify(evidence)`.
- `run` only uses the client (`signUp`, `upload`, `ask`, `del`, `sql`). It returns evidence; it never scores.
- `verify` is a pure function of the evidence. Every check is named, so a failure says what broke.
- Fixture documents live in the task folder as `.md`. Keep facts unique in the corpus: one sentence holds the target number so a quote check is unambiguous. Add distractor numbers nearby so a lazy answer can fail.
- Check that the quote carrying the target fact contains it, not just that the answer does. Run 1 of version-replace-rate passed with the rate proved by the wrong sentence.
- Check quotes against the fixture text you uploaded, normalized for case and whitespace. Never trust the API's own `sources` as truth.
- Check DB state through `client.sql` scoped to the task's user id.
- Add a verifier test in `evals/verify.test.ts` for a correct result, an accepted alternative wording, a wrong answer, a fabricated quote, and missing evidence.
