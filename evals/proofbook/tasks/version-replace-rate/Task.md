# Task: version-replace-rate

**Status:** Approved (design approved by the user on 2026-12-11; runner chosen: in-repo, not Harbor)

## Purpose and evidence

- Work: answer a question about a document after the user uploaded a corrected version of it.
- Capability: version replacement end to end. The old version must be gone from search, and the answer must quote the new one.
- Why it matters: the brief says "When I upload a new version of a document, the old one should be replaced." A stale chunk left in the index gives a confident, quoted, wrong answer.
- Evidence: `server/ingest.ts` deletes and re-inserts in one transaction; `documents` is unique on `(user_id, name)`.
- Difference from other tasks: first task in the suite.

## Agent input

- The system under test receives, over HTTP as a fresh user:
  1. upload `loan.md` with `{{RATE}}` = `8.40%`
  2. upload `loan.md` again with `{{RATE}}` = `8.15%`, the rest identical
  3. `POST /api/chat {"question": "What is my interest rate?"}`
- No other context.

## Relevant agent conditions

- Writer model from `CHAT_MODEL`, embeddings from `EMBED_*`, optional reranker from `RERANK_*`.
- The editor in `server/answer.ts` drops sentences whose quotes or numbers aren't in the retrieved source.
- Credentials needed: `DATABASE_URL` (Neon project link for branching), `EMBED_API_KEY` and `RERANK_API_KEY` (OpenRouter), `CHAT_API_KEY` (DeepSeek).

## Environment

- Start: a fresh Neon branch per run, a fresh user per task, no documents.
- Visible to the system: only what the API receives.
- Hidden: this file, `case.ts`, the expected rate.
- Live dependencies: the embedding API, the reranker and the chat model.
- Setup and cleanup: `evals/run.ts` creates the branch, starts the API on port 4100, deletes the branch at the end.
- Production differences: no Vercel limits; same code and schema.

## Verification

| ID | Result | Evidence | Check | Pass |
|---|---|---|---|---|
| answers-new | Answer states the new rate | `answer` | matches `/8\.15\s?%/` | true |
| no-stale | Answer doesn't state the old rate | `answer` | no match for `/8\.4(0)?\s?%/` | true |
| rate-quoted | A quote carries the new rate | `sources[].quote` | some quote matches `/8\.15\s?%/` | true |
| quotes-real | Every quote is from version 2 | `sources[].quote` vs the uploaded v2 text, normalized | substring | all true, at least one source |
| one-doc | One document, version 2 | `select name, version from documents where user_id = $uid` | equals `[{loan.md, 2}]` | true |
| no-old-chunks | No chunk holds the old rate | `select count(*) from chunks where user_id = $uid and body like '%8.40%%'` | equals 0 | true |

- Accepted alternatives: any wording; "8.15 %" with a space.
- Pass: all six checks.
- Invalid run: an upload or chat call returns 5xx or a provider error (missing key, rate limit). Reported as invalid, not as a fail.

## Fairness and leakage

- Solvable: the new rate is in the uploaded v2 text, one sentence.
- Shortcut that must fail: answering from the first upload (8.40%) or quoting both versions.
- Wrong result that must fail: "8.40%", or a quote not in v2.
- Prohibited change: a second `loan.md` row or leftover v1 chunks.
- Distractors: 0.75% spread, 0.50% fee, 2% late interest.

## Open decisions

- Run plan: whichever chat model is configured, 1 trial per run, no judge, about 3 model calls and 10 embedding calls.
- Assumption: the reranker is optional; without it the task still runs on RRF order.
