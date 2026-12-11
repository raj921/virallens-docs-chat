const env = process.env

async function post(url: string, key: string | undefined, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  })
  if (res.ok) return res.json()
  const msg = `${url} ${res.status} ${await res.text()}`
  if (res.status !== 429) throw new Error(msg)
  console.error(msg)
  throw Object.assign(new Error("The AI service is busy. Try again in a minute."), { status: 503 })
}

const OR = "https://openrouter.ai/api/v1"

export async function embed(input: string[], kind: "document" | "query") {
  const url = env.EMBED_URL ?? OR
  const out: number[][] = []
  for (let i = 0; i < input.length; i += 64) {
    const res = await post(`${url}/embeddings`, env.EMBED_API_KEY, {
      model: env.EMBED_MODEL ?? "nvidia/nemotron-3.5-embed-1b:free",
      input: input.slice(i, i + 64),
      ...(url.includes("voyageai") && { input_type: kind }),
    })
    out.push(...res.data.map((d: { embedding: number[] }) => d.embedding))
  }
  return out
}

export async function rerank(query: string, docs: string[], k: number) {
  const top = docs.slice(0, k).map((_, i) => i)
  if (!env.RERANK_API_KEY) return top
  const url = env.RERANK_URL ?? OR
  try {
    const res = await post(`${url}/rerank`, env.RERANK_API_KEY, {
      model: env.RERANK_MODEL ?? "nvidia/nemotron-3.5-rerank-8b:free",
      query,
      documents: docs,
      ...(url.includes("voyageai") ? { top_k: k } : { top_n: k }),
    })
    return ((res.results ?? res.data) as { index: number }[]).map((d) => d.index).slice(0, k)
  } catch (e) {
    console.error("rerank skipped:", (e as Error).message)
    return top
  }
}

export async function chat(system: string, user: string) {
  const res = await post(`${env.CHAT_URL ?? "https://api.deepseek.com"}/chat/completions`, env.CHAT_API_KEY, {
    model: env.CHAT_MODEL ?? "deepseek-chat",
    temperature: 0,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  })
  return res.choices[0].message.content as string
}
