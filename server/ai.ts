const env = process.env

async function post(url: string, key: string | undefined, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`${url} ${res.status} ${await res.text()}`)
  return res.json()
}

const embedUrl = env.EMBED_URL ?? "https://api.voyageai.com/v1"
const voyage = embedUrl.includes("voyageai")

export async function embed(input: string[], kind: "document" | "query") {
  const out: number[][] = []
  for (let i = 0; i < input.length; i += 64) {
    const body = voyage
      ? { model: env.EMBED_MODEL ?? "voyage-3.5", input: input.slice(i, i + 64), input_type: kind, output_dimension: 1024 }
      : { model: env.EMBED_MODEL ?? "text-embedding-3-small", input: input.slice(i, i + 64), dimensions: 1024 }
    const res = await post(`${embedUrl}/embeddings`, env.EMBED_API_KEY, body)
    out.push(...res.data.map((d: { embedding: number[] }) => d.embedding))
  }
  return out
}

export async function rerank(query: string, docs: string[], k: number) {
  if (!env.RERANK_API_KEY) return docs.slice(0, k).map((_, i) => i)
  const res = await post(`${env.RERANK_URL ?? "https://api.voyageai.com/v1"}/rerank`, env.RERANK_API_KEY, {
    model: env.RERANK_MODEL ?? "rerank-2.5",
    query,
    documents: docs,
    top_k: k,
  })
  return res.data.map((d: { index: number }) => d.index) as number[]
}

export async function chat(system: string, user: string) {
  const res = await post(`${env.OPENAI_BASE_URL}/chat/completions`, env.OPENAI_API_KEY, {
    model: env.CHAT_MODEL,
    temperature: 0,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  })
  return res.choices[0].message.content as string
}
