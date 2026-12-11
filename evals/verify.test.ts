import { describe, expect, test } from "bun:test"

import { verify } from "./proofbook/tasks/version-replace-rate/case.ts"

const good = {
  reply: {
    answer: "Your rate is fixed at 8.15% a year for the first 36 months [1].",
    sources: [{ n: 1, doc: "loan.md", page: 1, quote: "The interest rate shall be fixed at 8.15% per annum for the first thirty-six (36) months" }],
  },
  docs: [{ name: "loan.md", version: 2 }],
  stale: 0,
}

const failed = (e: typeof good) =>
  Object.entries(verify(e))
    .filter(([, v]) => !v)
    .map(([k]) => k)

describe("version-replace-rate verifier", () => {
  test("passes a correct answer", () => {
    expect(failed(good)).toEqual([])
  })

  test("accepts other wording and a spaced percent", () => {
    expect(failed({ ...good, reply: { ...good.reply, answer: "It is 8.15 % per annum [1]." } })).toEqual([])
  })

  test("fails the stale rate with a stale quote", () => {
    const e = {
      ...good,
      reply: { answer: "Your rate is 8.40% [1].", sources: [{ ...good.reply.sources[0], quote: "fixed at 8.40% per annum" }] },
    }
    expect(failed(e)).toEqual(["answers-new", "no-stale", "quotes-real", "rate-quoted"])
  })

  test("fails an answer that mentions both versions", () => {
    expect(failed({ ...good, reply: { ...good.reply, answer: "It was 8.4% and is now 8.15% [1]." } })).toEqual(["no-stale"])
  })

  test("fails a fabricated quote", () => {
    const e = { ...good, reply: { ...good.reply, sources: [{ ...good.reply.sources[0], quote: "the rate is 8.15% with no reset" }] } }
    expect(failed(e)).toEqual(["quotes-real"])
  })

  test("fails a right answer proved by the wrong quote", () => {
    const e = {
      ...good,
      reply: { ...good.reply, sources: [{ ...good.reply.sources[0], quote: "Thereafter, the rate shall reset every twelve (12) months" }] },
    }
    expect(failed(e)).toEqual(["rate-quoted"])
  })

  test("fails a right number with no sources", () => {
    expect(failed({ ...good, reply: { answer: "8.15%", sources: [] } })).toEqual(["quotes-real", "rate-quoted"])
  })

  test("fails leftover state from the first upload", () => {
    expect(failed({ ...good, docs: [{ name: "loan.md", version: 1 }, { name: "loan.md", version: 2 }], stale: 3 })).toEqual(["one-doc", "no-old-chunks"])
  })

  test("fails a refusal", () => {
    expect(failed({ ...good, reply: { answer: "I couldn't find this in your documents, so I won't guess.", sources: [] } })).toEqual([
      "answers-new",
      "quotes-real",
      "rate-quoted",
    ])
  })
})
