import { describe, expect, test } from "bun:test"

import { NOPE, edit, parse, prune } from "./answer.ts"
import { chunk, pages } from "./ingest.ts"

const hits = [
  { id: 1, page: 4, doc: "loan.pdf", body: "The interest rate shall be fixed at 8.40% per annum for the first thirty-six (36) months from the date of first disbursement." },
  { id: 2, page: 5, doc: "loan.pdf", body: "Thereafter, the rate shall reset every twelve (12) months to the Bank's lending rate plus a spread of 0.50%." },
]

describe("edit", () => {
  test("keeps sentences backed by exact quotes and renumbers", () => {
    const out = edit(
      {
        answer: "The rate is fixed at 8.40% for 36 months [3]. It then resets every 12 months [7].",
        cites: [
          { n: 3, source: 1, quote: "fixed at 8.40% per annum for the first thirty-six (36) months" },
          { n: 7, source: 2, quote: "the rate shall reset every twelve (12) months" },
        ],
      },
      hits,
    )
    expect(out.answer).toBe("The rate is fixed at 8.40% for 36 months [1]. It then resets every 12 months [2].")
    expect(out.sources.map((s) => [s.n, s.page])).toEqual([[1, 4], [2, 5]])
  })

  test("drops a sentence whose quote isn't in the source", () => {
    const out = edit(
      {
        answer: "The rate is fixed at 8.40% [1]. There is no prepayment fee [2].",
        cites: [
          { n: 1, source: 1, quote: "fixed at 8.40% per annum" },
          { n: 2, source: 1, quote: "no prepayment penalty applies" },
        ],
      },
      hits,
    )
    expect(out.answer).toBe("The rate is fixed at 8.40% [1].")
    expect(out.sources).toHaveLength(1)
  })

  test("drops a sentence with a number the source doesn't contain", () => {
    const out = edit(
      { answer: "The rate is fixed at 9.1% [1].", cites: [{ n: 1, source: 1, quote: "fixed at 8.40% per annum" }] },
      hits,
    )
    expect(out.answer).toBe(NOPE)
  })

  test("drops uncited sentences and refuses when nothing is left", () => {
    expect(edit({ answer: "Rates usually reset yearly.", cites: [] }, hits).answer).toBe(NOPE)
    expect(edit({ answer: "", cites: [] }, hits)).toEqual({ answer: NOPE, sources: [] })
  })

  test("moves a quote to the source that really contains it", () => {
    const out = edit({ answer: "Fixed at 8.40% [1].", cites: [{ n: 1, source: 9, quote: "fixed at 8.40% per annum" }] }, hits)
    expect(out.sources).toEqual([{ n: 1, doc: "loan.pdf", page: 4, quote: "fixed at 8.40% per annum" }])
    const none = edit({ answer: "Fixed at 8.40% [1].", cites: [{ n: 1, source: 2, quote: "fixed at 8.40% for ten years" }] }, hits)
    expect(none.answer).toBe(NOPE)
  })

  test("drops a true sentence whose quote doesn't carry its number", () => {
    const out = edit(
      {
        answer: "The rate is 8.40% [1]. It resets every 12 months [2].",
        cites: [
          { n: 1, source: 2, quote: "the rate shall reset every twelve (12) months" },
          { n: 2, source: 2, quote: "the rate shall reset every twelve (12) months" },
        ],
      },
      hits,
    )
    expect(out.answer).toBe("It resets every 12 months [1].")
  })

  test("keeps a sentence whose marker comes after the full stop", () => {
    const out = edit({ answer: "It resets every 12 months. [1]", cites: [{ n: 1, source: 2, quote: "the rate shall reset every twelve (12) months" }] }, hits)
    expect(out.answer).toBe("It resets every 12 months [1].")
  })

  test("ignores digits inside names like G2", () => {
    const fee = [{ id: 3, page: 3, doc: "handbook.pdf", body: "G1 to G3 6,000 1,200 Economy" }]
    const out = edit({ answer: "A G2 employee gets 1,200 a day for meals [1].", cites: [{ n: 1, source: 1, quote: "G1 to G3 6,000 1,200 Economy" }] }, fee)
    expect(out.answer).toBe("A G2 employee gets 1,200 a day for meals [1].")
  })

  test("allows the user's number next to a quoted one", () => {
    const rows = [{ id: 4, page: 2, doc: "handbook.pdf", body: "3 to 5 years 21" }]
    const draft = { answer: "After 4 years you are in the 3 to 5 years band, so you get 21 days [1].", cites: [{ n: 1, source: 1, quote: "3 to 5 years 21" }] }
    expect(edit(draft, rows, "How much leave after 4 years?").answer).toBe("After 4 years you are in the 3 to 5 years band, so you get 21 days [1].")
    expect(edit(draft, rows).answer).toBe(NOPE)
  })

  test("won't confirm a number the user suggested", () => {
    const out = edit({ answer: "Yes, the rate is 2% [1].", cites: [{ n: 1, source: 1, quote: "fixed at 8.40% per annum for the first thirty-six (36) months" }] }, hits, "Is the rate 2%?")
    expect(out.answer).toBe(NOPE)
  })

  test("prune drops rejected sentences and renumbers the rest", () => {
    const a = edit(
      {
        answer: "The rate is 8.40% [1]. It resets every 12 months [2].",
        cites: [
          { n: 1, source: 1, quote: "fixed at 8.40% per annum for the first thirty-six (36) months" },
          { n: 2, source: 2, quote: "the rate shall reset every twelve (12) months" },
        ],
      },
      hits,
    )
    const out = prune(a, [false, true])
    expect(out.answer).toBe("It resets every 12 months [1].")
    expect(out.sources).toEqual([{ n: 1, doc: "loan.pdf", page: 5, quote: "the rate shall reset every twelve (12) months" }])
    expect(prune(a, []).answer).toBe(NOPE)
    expect(prune(a, ["true", 1]).answer).toBe(NOPE)
  })

  test("splits a marker the model reused for two quotes", () => {
    const out = edit(
      {
        answer: "Fixed at 8.40% for 36 months, then reset every 12 months [1].",
        cites: [
          { n: 1, source: 1, quote: "fixed at 8.40% per annum for the first thirty-six (36) months" },
          { n: 1, source: 2, quote: "the rate shall reset every twelve (12) months" },
        ],
      },
      hits,
    )
    expect(out.answer).toBe("Fixed at 8.40% for 36 months, then reset every 12 months [1][2].")
    expect(out.sources.map((s) => s.page)).toEqual([4, 5])
  })

  test("every kept sentence has verified quotes, for random drafts", () => {
    const words = hits.flatMap((h) => h.body.split(" "))
    for (let i = 0; i < 300; i++) {
      const cites = Array.from({ length: 3 }, (_, n) => {
        const h = Math.floor(Math.random() * 3)
        const start = Math.floor(Math.random() * 10)
        return { n: n + 1, source: h + 1, quote: words.slice(start, start + 4 + Math.floor(Math.random() * 6)).join(" ") }
      })
      const answer = cites.map((c) => `Claim ${c.n} [${c.n}].`).join(" ")
      const out = edit({ answer, cites }, hits)
      for (const s of out.sources) {
        expect(hits.some((h) => h.doc === s.doc && h.page === s.page && h.body.toLowerCase().includes(s.quote.toLowerCase()))).toBe(true)
      }
      for (const m of out.answer.matchAll(/\[(\d+)\]/g)) expect(out.sources.some((s) => s.n === Number(m[1]))).toBe(true)
    }
  })
})

describe("parse", () => {
  test("reads JSON wrapped in prose or fences", () => {
    expect(parse('```json\n{"answer":"x [1]","cites":[]}\n```').answer).toBe("x [1]")
  })
  test("falls back to empty on junk", () => {
    expect(parse("I think the rate is 9%")).toEqual({ answer: "", cites: [] })
  })
})

describe("chunk", () => {
  test("keeps page numbers and caps chunk size", () => {
    const long = Array.from({ length: 80 }, (_, i) => `Clause ${i} says the borrower shall pay on time.`).join(" ")
    const out = chunk(["Short page one.", long])
    expect(out[0]).toEqual({ page: 1, body: "Short page one." })
    expect(out.slice(1).every((c) => c.page === 2 && c.body.length <= 1300)).toBe(true)
  })
  test("skips empty pages", () => {
    expect(chunk(["", "  \n "])).toEqual([])
  })
})

describe("hard cases", () => {
  const row = [{ id: 1, page: 3, doc: "handbook.pdf", body: "G4 to G5 10,500 1,800 Economy" }]
  test("keeps arithmetic only when code gets the same result", () => {
    const q = "Most I can spend on hotels for a 3-night trip at G5?"
    const cite = [{ n: 1, source: 1, quote: "G4 to G5 10,500 1,800 Economy" }]
    expect(edit({ answer: "At 10,500 a night, 3 nights come to 31,500 rupees [1].", cites: cite }, row, q).answer).toContain("31,500")
    expect(edit({ answer: "At 10,500 a night, 3 nights come to 32,500 rupees [1].", cites: cite }, row, q).answer).toBe(NOPE)
  })
  test("re-anchors a sentence tagged with the wrong marker", () => {
    const rows = [{ id: 1, page: 2, doc: "handbook.pdf", body: "Annual leave depends on years of service.\nSick leave cannot be carried forward." }]
    const out = edit(
      {
        answer: "Annual leave depends on years of service [1]. Sick leave cannot be carried forward [1].",
        cites: [
          { n: 1, source: 1, quote: "Annual leave depends on years of service." },
          { n: 2, source: 1, quote: "Sick leave cannot be carried forward." },
        ],
      },
      rows,
    )
    expect(out.answer).toBe("Annual leave depends on years of service [1]. Sick leave cannot be carried forward [2].")
  })
  test("adds the quote that supplies a missing number", () => {
    const rows = [{ id: 1, page: 6, doc: "loan.pdf", body: "10 years 8.55% 8.80% 9.25%\nA concession of 0.05% applies where at least one borrower is a woman." }]
    const out = edit(
      {
        answer: "A concession of 0.05% applies to women, so your rate is 8.50% [2].",
        cites: [
          { n: 1, source: 1, quote: "10 years 8.55% 8.80% 9.25%" },
          { n: 2, source: 1, quote: "A concession of 0.05% applies where at least one borrower is a woman." },
        ],
      },
      rows,
      "I'm a woman borrowing for 10 years at 55% LTV. What is my rate?",
    )
    expect(out.answer).toBe("A concession of 0.05% applies to women, so your rate is 8.50% [1][2].")
  })
  test("indexes repeated boilerplate once", () => {
    const b = "This Agreement shall be read with the Schedules."
    const out = chunk([`Reference NHF/1.\n\n${b}`, `${b}\n\nGrace period is 7 days.`, b])
    expect(out.map((c) => c.body).join("|").split(b).length - 1).toBe(1)
    expect(out.some((c) => c.body.includes("Grace period is 7 days."))).toBe(true)
  })
  test("refuses binary junk and broken PDFs", async () => {
    await expect(pages(Buffer.from([0, 159, 146, 150]))).rejects.toMatchObject({ status: 422 })
    await expect(pages(Buffer.from("%PDF-1.7 broken"))).rejects.toMatchObject({ status: 422 })
  })
})
