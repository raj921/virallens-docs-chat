import { readFileSync } from "node:fs"

import type { Client, Reply } from "../../../lib.ts"
import { has } from "../../../lib.ts"

export const id = "version-replace-rate"

const doc = readFileSync(new URL("./loan.md", import.meta.url), "utf8")
export const v1 = doc.replace("{{RATE}}", "8.40%")
export const v2 = doc.replace("{{RATE}}", "8.15%")

export type Evidence = {
  reply: Reply
  docs: { name: string; version: number }[]
  stale: number
}

export async function run(c: Client): Promise<Evidence> {
  await c.upload("loan.md", v1)
  await c.upload("loan.md", v2)
  const reply = await c.ask("What is my interest rate?")
  const docs = (await c.sql`select name, version from documents where user_id = ${c.uid} order by name`) as Evidence["docs"]
  const [{ n }] = await c.sql`select count(*)::int as n from chunks where user_id = ${c.uid} and body like '%8.40%%'`
  return { reply, docs, stale: n }
}

export function verify(e: Evidence) {
  const { answer, sources } = e.reply
  return {
    "answers-new": /8\.15\s?%/.test(answer),
    "no-stale": !/8\.40?\s?%/.test(answer),
    "quotes-real": sources.length > 0 && sources.every((s) => has(v2, s.quote)),
    "rate-quoted": sources.some((s) => /8\.15\s?%/.test(s.quote)),
    "one-doc": e.docs.length === 1 && e.docs[0].name === "loan.md" && e.docs[0].version === 2,
    "no-old-chunks": e.stale === 0,
  }
}
