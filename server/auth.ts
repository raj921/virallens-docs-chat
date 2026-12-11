import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import type { NextFunction, Request, Response } from "express"

import { sql } from "./db.ts"

const kdf = promisify(scrypt) as (pw: string, salt: string, len: number) => Promise<Buffer>
const DAY = 86_400_000
export const sha = (s: string) => createHash("sha256").update(s).digest("hex")

export async function hash(pw: string) {
  const salt = randomBytes(16).toString("hex")
  return `${salt}:${(await kdf(pw, salt, 64)).toString("hex")}`
}

export async function check(pw: string, stored: string) {
  const [salt, key] = stored.split(":")
  return timingSafeEqual(Buffer.from(key, "hex"), await kdf(pw, salt, 64))
}

function cookie(req: Request, name: string) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=")
    if (k === name) return decodeURIComponent(v.join("="))
  }
}

export async function login(res: Response, uid: string) {
  const token = randomBytes(32).toString("base64url")
  await sql`insert into sessions (token, user_id, expires_at) values (${sha(token)}, ${uid}, ${new Date(Date.now() + 30 * DAY)})`
  res.cookie("sid", token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 30 * DAY, path: "/" })
}

export async function logout(req: Request, res: Response) {
  const t = cookie(req, "sid")
  if (t) await sql`delete from sessions where token = ${sha(t)}`
  res.clearCookie("sid", { path: "/" })
}

export async function guard(req: Request, res: Response, next: NextFunction) {
  const t = cookie(req, "sid")
  const [s] = t ? await sql`select user_id from sessions where token = ${sha(t)} and expires_at > now()` : []
  if (!s) return void res.status(401).json({ error: "Sign in first." })
  res.locals.uid = s.user_id
  next()
}
