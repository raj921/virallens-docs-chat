import { extractText, getDocumentProxy } from "unpdf"

import { embed, ocr } from "./ai.ts"
import { sql } from "./db.ts"

const MAX = 1200
const OCR_MAX = 20
const env = process.env

export async function pages(buf: Buffer) {
  if (buf.subarray(0, 4).toString() !== "%PDF") {
    const t = buf.toString("utf8")
    if (/[\0\uFFFD]/.test(t)) throw Object.assign(new Error("This file isn't a readable PDF or UTF-8 text."), { status: 422 })
    return [t]
  }
  const pdf = await getDocumentProxy(new Uint8Array(buf)).catch(() => {
    throw Object.assign(new Error("This PDF couldn't be read. It may be damaged or password protected."), { status: 422 })
  })
  const { text } = await extractText(pdf, { mergePages: false })
  const blank = text.flatMap((t, i) => (t.trim() ? [] : [i]))
  if (!blank.length || !(env.OCR_API_KEY ?? env.EMBED_API_KEY)) return text
  if (blank.length === text.length && blank.length > OCR_MAX)
    throw Object.assign(new Error(`Scanned PDFs can be up to ${OCR_MAX} pages.`), { status: 422 })
  const b64 = buf.toString("base64")
  const todo = blank.slice(0, OCR_MAX)
  const read = await Promise.all(todo.map((i) => ocr(b64, i + 1)))
  todo.forEach((i, k) => (text[i] = read[k]))
  return text
}

export function chunk(pgs: string[]) {
  const out: { page: number; body: string }[] = []
  const split = pgs.map((t) => t.split(/\n\s*\n|(?<=[.!?])\s+(?=[A-Z(])|\n(?=\s*[-•*\d]+[.)]?\s)/).map((p) => p.trim()).filter(Boolean))
  const key = (p: string) => p.replace(/\s+/g, " ")
  const count = new Map<string, number>()
  for (const p of split.flat()) count.set(key(p), (count.get(key(p)) ?? 0) + 1)
  const seen = new Set<string>()
  split.forEach((all, i) => {
    const parts = all.filter((p) => count.get(key(p))! < 3 || (!seen.has(key(p)) && !!seen.add(key(p))))
    let cur: string[] = []
    const flush = () => {
      if (cur.length) out.push({ page: i + 1, body: cur.join("\n").replace(/[^\S\n]+/g, " ").replace(/ ?\n[\s]*/g, "\n") })
    }
    for (const p of parts) {
      if (cur.join(" ").length + p.length > MAX && cur.length) {
        flush()
        cur = cur.slice(-1)
      }
      cur.push(p)
    }
    flush()
  })
  return out
}

export async function ingest(uid: string, name: string, buf: Buffer) {
  const pgs = await pages(buf)
  const chs = chunk(pgs)
  if (!chs.length) throw Object.assign(new Error("No text found in this file."), { status: 422 })

  const heads = chs.map((c) => `${name} · page ${c.page}`)
  const vecs = await embed(chs.map((c, i) => `${heads[i]}\n${c.body}`), "document")

  const [prev] = await sql`select version from documents where user_id = ${uid} and name = ${name}`
  const id = crypto.randomUUID()
  const version = (prev?.version ?? 0) + 1

  await sql.transaction([
    sql`delete from documents where user_id = ${uid} and name = ${name}`,
    sql`insert into documents (id, user_id, name, version, pages) values (${id}, ${uid}, ${name}, ${version}, ${pgs.length})`,
    sql`insert into chunks (doc_id, user_id, page, head, body, embedding)
        select ${id}, ${uid}, t.page, t.head, t.body, t.emb::vector
        from unnest(${chs.map((c) => c.page)}::int[], ${heads}::text[], ${chs.map((c) => c.body)}::text[], ${vecs.map((v) => JSON.stringify(v))}::text[])
          as t(page, head, body, emb)`,
  ])

  return { id, name, pages: pgs.length, version, status: "ready" as const }
}
