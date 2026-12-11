import { execFileSync, spawn } from "node:child_process"
import { mkdirSync, readdirSync, writeFileSync } from "node:fs"

import { Invalid, client } from "./lib.ts"

type Case = { id: string; run: (c: Awaited<ReturnType<typeof client>>) => Promise<unknown>; verify: (e: never) => Record<string, boolean> }

const root = new URL("./proofbook/tasks/", import.meta.url)
const only = process.argv[2]
const cases: Case[] = []
for (const dir of readdirSync(root)) {
  if (only && dir !== only) continue
  cases.push(await import(new URL(`${dir}/case.ts`, root).href))
}
if (!cases.length) throw new Error(`no task ${only}`)

const neonctl = (...args: string[]) => execFileSync("npx", ["-y", "neonctl", ...args], { encoding: "utf8" }).trim()
const branch = `eval-${Date.now()}`
const port = 4100
const base = `http://localhost:${port}`

console.log(`branch ${branch}`)
neonctl("branches", "create", "--name", branch, "--output", "json")
const db = neonctl("connection-string", branch)

const api = spawn(process.execPath, ["server/index.ts"], {
  env: { ...process.env, DATABASE_URL: db, PORT: String(port) },
  stdio: ["ignore", "pipe", "inherit"],
})
await new Promise<void>((ok, fail) => {
  api.stdout.on("data", (d) => String(d).includes("api on") && ok())
  api.on("exit", (code) => fail(new Error(`api exited ${code}`)))
})

const results = []
try {
  for (const c of cases) {
    const t = Date.now()
    let rec
    try {
      const cl = await client(base, db)
      try {
        const evidence = await c.run(cl)
        const checks = c.verify(evidence as never)
        const pass = Object.values(checks).every(Boolean)
        rec = { id: c.id, status: pass ? "pass" : "fail", checks, evidence }
      } finally {
        await cl.drop()
      }
    } catch (e) {
      rec = { id: c.id, status: e instanceof Invalid ? "invalid" : "error", error: String(e) }
    }
    results.push({ ...rec, ms: Date.now() - t })
    const fails = "checks" in rec ? Object.entries(rec.checks).filter(([, v]) => !v).map(([k]) => k) : []
    console.log(`${rec.status.padEnd(8)} ${c.id}  ${fails.join(", ") || ("error" in rec ? rec.error : "")}`)
  }
} finally {
  api.kill()
  neonctl("branches", "delete", branch)
}

mkdirSync(new URL("./results/", import.meta.url), { recursive: true })
const out = new URL(`./results/${branch}.json`, import.meta.url)
writeFileSync(out, JSON.stringify(results, null, 2))
const passed = results.filter((r) => r.status === "pass").length
console.log(`\n${passed}/${results.length} passed · ${out.pathname}`)
process.exitCode = passed === results.length ? 0 : 1
