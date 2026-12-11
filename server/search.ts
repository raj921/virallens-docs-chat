import { embed, rerank } from "./ai.ts"
import { sql } from "./db.ts"

export type Hit = { id: number; page: number; body: string; doc: string }

export async function search(uid: string, q: string, k = 6): Promise<Hit[]> {
  const [e] = await embed([q], "query")
  const v = JSON.stringify(e)

  const rows = (await sql`
    with d as (
      select id, row_number() over (order by embedding <=> ${v}::vector) r
      from chunks where user_id = ${uid}
      order by embedding <=> ${v}::vector limit 40
    ), t as (
      select id, row_number() over (order by ts_rank_cd(tsv, q) desc) r
      from chunks, to_tsquery('english', replace(plainto_tsquery('english', ${q})::text, '&', '|')) q
      where user_id = ${uid} and tsv @@ q
      order by ts_rank_cd(tsv, q) desc limit 40
    ), f as (
      select id, sum(1.0 / (60 + r)) s from (select * from d union all select * from t) x group by id
    )
    select c.id, c.page, c.body, doc.name as doc
    from f join chunks c using (id) join documents doc on doc.id = c.doc_id
    order by f.s desc limit 24
  `) as Hit[]

  if (!rows.length) return []
  const order = await rerank(q, rows.map((r) => `${r.doc} · page ${r.page}\n${r.body}`), k)
  return order.map((i) => rows[i])
}
