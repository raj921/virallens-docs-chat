import express, { type NextFunction, type Request, type Response } from "express"

import { answer } from "./answer.ts"
import { randomBytes } from "node:crypto"

import { check, guard, hash, login, logout, sha } from "./auth.ts"
import { sql } from "./db.ts"
import { ingest } from "./ingest.ts"
import { mail } from "./mail.ts"
import { search } from "./search.ts"

export const app = express()

app.disable("x-powered-by")
app.use(express.json({ limit: "16kb" }))

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UUID = /^[0-9a-f-]{36}$/i
const TYPES = /\.(pdf|txt|md)$/i

function creds(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase()
  const password = String(req.body?.password ?? "")
  if (!EMAIL.test(email) || password.length < 8 || password.length > 200) {
    res.status(400).json({ error: "Enter a valid email and a password of at least 8 characters." })
    return
  }
  return { email, password }
}

app.post("/api/auth/sign-up", async (req, res) => {
  const c = creds(req, res)
  if (!c) return
  const [u] = await sql`insert into users (email, hash) values (${c.email}, ${await hash(c.password)}) on conflict (email) do nothing returning id`
  if (!u) return void res.status(409).json({ error: "That email already has an account." })
  await login(res, u.id)
  res.status(201).json({ email: c.email })
})

app.post("/api/auth/sign-in", async (req, res) => {
  const c = creds(req, res)
  if (!c) return
  const [u] = await sql`select id, hash from users where email = ${c.email}`
  if (!u || !(await check(c.password, u.hash))) return void res.status(401).json({ error: "That email and password don't match." })
  await login(res, u.id)
  res.json({ email: c.email })
})

app.post("/api/auth/forgot", async (req, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase()
  if (!EMAIL.test(email)) return void res.status(400).json({ error: "Enter a valid email." })
  const [u] = await sql`select id from users where email = ${email}`
  const [recent] = u ? await sql`select 1 from resets where user_id = ${u.id} and created_at > now() - interval '1 minute'` : []
  if (u && !recent) {
    const token = randomBytes(32).toString("base64url")
    await sql.transaction([
      sql`delete from resets where user_id = ${u.id}`,
      sql`insert into resets (token, user_id, expires_at) values (${sha(token)}, ${u.id}, now() + interval '30 minutes')`,
    ])
    const link = `${process.env.APP_URL ?? "http://localhost:3000"}/reset-password?token=${token}`
    await mail(email, "Reset your Proofbook password", `Someone asked to reset the password for this Proofbook account.\n\nSet a new password here (the link works once, for 30 minutes):\n${link}\n\nIf it wasn't you, ignore this email. Your password stays the same.`)
  }
  res.json({ ok: true })
})

app.post("/api/auth/reset", async (req, res) => {
  const password = String(req.body?.password ?? "")
  if (password.length < 8 || password.length > 200) return void res.status(400).json({ error: "Use a password of at least 8 characters." })
  const [r] = await sql`delete from resets where token = ${sha(String(req.body?.token ?? ""))} and expires_at > now() returning user_id`
  if (!r) return void res.status(400).json({ error: "This reset link has expired or was already used. Ask for a new one." })
  await sql.transaction([
    sql`update users set hash = ${await hash(password)} where id = ${r.user_id}`,
    sql`delete from sessions where user_id = ${r.user_id}`,
    sql`delete from resets where user_id = ${r.user_id}`,
  ])
  await login(res, r.user_id)
  res.json({ ok: true })
})

app.post("/api/auth/sign-out", async (req, res) => {
  await logout(req, res)
  res.status(204).end()
})

app.use("/api/documents", guard)
app.use("/api/chat", guard)

app.get("/api/documents", async (_req, res) => {
  const docs = await sql`
    select id, name, pages, version, 'ready' as status from documents
    where user_id = ${res.locals.uid} order by created_at desc`
  res.json(docs)
})

app.post("/api/documents", express.raw({ type: () => true, limit: "4mb" }), async (req, res) => {
  const name = decodeURIComponent(String(req.headers["x-name"] ?? "")).trim().slice(0, 200)
  if (!TYPES.test(name)) return void res.status(400).json({ error: "Upload a PDF, TXT or Markdown file." })
  if (!Buffer.isBuffer(req.body) || !req.body.length) return void res.status(400).json({ error: "The file is empty." })
  res.status(201).json(await ingest(res.locals.uid, name, req.body))
})

app.delete("/api/documents/:id", async (req, res) => {
  if (!UUID.test(req.params.id)) return void res.status(404).end()
  const [d] = await sql`delete from documents where id = ${req.params.id}::uuid and user_id = ${res.locals.uid} returning id`
  res.status(d ? 204 : 404).end()
})

app.post("/api/chat", async (req, res) => {
  const q = String(req.body?.question ?? "").trim()
  if (!q || q.length > 1000) return void res.status(400).json({ error: "Ask a question under 1000 characters." })
  const docs = await sql`select name, pages, version from documents where user_id = ${res.locals.uid} order by name`
  const lib = docs.map((d) => `${d.name} has ${d.pages} ${d.pages === 1 ? "page" : "pages"} and is version ${d.version}.`)
  const hits = await search(res.locals.uid, q)
  res.json(await answer(q, lib.length ? [...hits, { id: 0, page: 0, doc: "Your library", body: `You have ${lib.length} ${lib.length === 1 ? "document" : "documents"}.\n${lib.join("\n")}` }] : hits))
})

app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err.type === "entity.too.large") return void res.status(413).json({ error: "Files can be up to 4 MB." })
  if (err.status && err.status !== 500) return void res.status(err.status).json({ error: err.message })
  console.error(err)
  res.status(500).json({ error: "Something went wrong on our side." })
})
