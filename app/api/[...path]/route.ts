import type { AddressInfo } from "node:net"

import { app } from "@/server/app"

export const runtime = "nodejs"
export const maxDuration = 60

let base: Promise<string> | undefined

const up = () =>
  (base ??= new Promise((ok) => {
    const s = app.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${(s.address() as AddressInfo).port}`))
  }))

async function pass(req: Request) {
  const u = new URL(req.url)
  const res = await fetch((await up()) + u.pathname + u.search, {
    method: req.method,
    headers: req.headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer(),
    redirect: "manual",
  })
  return new Response(res.body, { status: res.status, headers: res.headers })
}

export { pass as GET, pass as POST, pass as DELETE }
