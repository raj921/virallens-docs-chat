import { neon } from "@neondatabase/serverless"

export type Reply = { answer: string; sources: { n: number; doc: string; page: number; quote: string }[] }

export class Invalid extends Error {}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim()
export const has = (text: string, quote: string) => quote.trim().length > 0 && norm(text).includes(norm(quote))

export async function client(base: string, db: string) {
  const sql = neon(db)
  let sid = ""

  async function call(path: string, init: RequestInit = {}) {
    const res = await fetch(base + path, { ...init, headers: { ...init.headers, cookie: sid } })
    if (res.status >= 500) throw new Invalid(`${path} ${res.status} ${await res.text()}`)
    return res
  }

  const email = `eval-${crypto.randomUUID()}@example.com`
  const res = await call("/api/auth/sign-up", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: crypto.randomUUID() }),
  })
  if (res.status !== 201) throw new Invalid(`sign-up ${res.status}`)
  sid = (res.headers.get("set-cookie") ?? "").split(";")[0]
  const [{ id: uid }] = await sql`select id from users where email = ${email}`

  return {
    uid: uid as string,
    sql,
    async upload(name: string, body: string) {
      const r = await call("/api/documents", { method: "POST", headers: { "x-name": encodeURIComponent(name) }, body })
      if (r.status !== 201) throw new Invalid(`upload ${name} ${r.status} ${await r.text()}`)
      return r.json() as Promise<{ id: string; version: number }>
    },
    async del(id: string) {
      return (await call(`/api/documents/${id}`, { method: "DELETE" })).status
    },
    async ask(question: string) {
      const r = await call("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question }) })
      if (!r.ok) throw new Invalid(`chat ${r.status} ${await r.text()}`)
      return r.json() as Promise<Reply>
    },
    async drop() {
      await sql`delete from users where id = ${uid}`
    },
  }
}

export type Client = Awaited<ReturnType<typeof client>>
