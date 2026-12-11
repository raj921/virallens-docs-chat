import { readFileSync } from "node:fs"

import { sql } from "./db.ts"

const ddl = readFileSync(new URL("./schema.sql", import.meta.url), "utf8")

for (const stmt of ddl.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) {
  await sql.query(stmt)
}

console.log("schema ok")
