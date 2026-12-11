"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowUpIcon, FileTextIcon, FilesIcon, RotateCcwIcon, ShieldCheckIcon, Trash2Icon, UploadIcon, XIcon } from "lucide-react"

import { SiteNav } from "@/components/site-nav"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

type Doc = { id: string; name: string; pages: number; version: number; status: "ready" | "uploading" | "failed"; error?: string }
type Source = { n: number; doc: string; page: number; quote: string }
type Msg = { id: string; role: "user" | "assistant"; text: string; sources?: Source[]; status?: "pending" | "error" }

const MAX_BYTES = 4 * 1024 * 1024 // Vercel caps request bodies at 4.5 MB

// shortcut: sample data until the API exists; replace with GET /api/documents and /api/chat history
const sampleDocs: Doc[] = [
  { id: "d1", name: "Home loan agreement.pdf", pages: 18, version: 2, status: "ready" },
  { id: "d2", name: "Repayment schedule.pdf", pages: 6, version: 1, status: "ready" },
  { id: "d3", name: "Salary slips 2026.pdf", pages: 3, version: 1, status: "ready" },
]
const sampleMsgs: Msg[] = [
  { id: "m1", role: "user", text: "What is the interest rate on the home loan, and when does it reset?" },
  {
    id: "m2",
    role: "assistant",
    text: "The loan has a fixed rate of 8.4% a year for the first 36 months [1]. After that, it resets every 12 months to the bank's lending rate plus 0.5% [2].",
    sources: [
      { n: 1, doc: "Home loan agreement.pdf", page: 4, quote: "The interest rate shall be fixed at 8.40% per annum for the first thirty-six (36) months from the date of first disbursement." },
      { n: 2, doc: "Home loan agreement.pdf", page: 5, quote: "Thereafter, the rate shall reset every twelve (12) months to the Bank's Repo-Linked Lending Rate plus a spread of 0.50%." },
    ],
  },
  { id: "m3", role: "user", text: "Can I repay early without a fee?" },
  { id: "m4", role: "assistant", text: "I couldn't find this in your documents, so I won't guess. Try asking your lender, or upload the fee schedule." },
]

export function Workspace() {
  const [docs, setDocs] = useState(sampleDocs)
  const [msgs, setMsgs] = useState(sampleMsgs)
  const [source, setSource] = useState<Source | null>(null)
  const [toDelete, setToDelete] = useState<Doc | null>(null)
  const [docsOpen, setDocsOpen] = useState(false)

  async function upload(file: File) {
    const id = crypto.randomUUID()
    const tooBig = file.size > MAX_BYTES
    setDocs((d) => [{ id, name: file.name, pages: 0, version: 1, status: tooBig ? "failed" : "uploading", error: tooBig ? "Larger than 4 MB" : undefined }, ...d])
    if (tooBig) return
    const body = new FormData()
    body.set("file", file)
    const res = await fetch("/api/documents", { method: "POST", body }).catch(() => null)
    const saved: Doc | null = res?.ok ? await res.json() : null
    setDocs((d) => d.map((x) => (x.id !== id ? x : saved ?? { ...x, status: "failed", error: "Upload failed" })))
  }

  async function remove(doc: Doc) {
    setToDelete(null)
    setDocs((d) => d.filter((x) => x.id !== doc.id))
    const res = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" }).catch(() => null)
    if (!res?.ok) setDocs((d) => [{ ...doc, status: "failed", error: "Couldn't delete. Still stored." }, ...d])
  }

  async function ask(question: string, retryId?: string) {
    const id = retryId ?? crypto.randomUUID()
    setMsgs((m) => [
      ...m.filter((x) => x.id !== id),
      ...(retryId ? [] : [{ id: `${id}-q`, role: "user" as const, text: question }]),
      { id, role: "assistant", text: question, status: "pending" },
    ])
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question }),
    }).catch(() => null)
    const data: { answer: string; sources: Source[] } | null = res?.ok ? await res.json() : null
    setMsgs((m) =>
      m.map((x) => (x.id !== id ? x : data ? { id, role: "assistant", text: data.answer, sources: data.sources } : { ...x, status: "error" })),
    )
  }

  return (
    <div className="flex h-svh flex-col">
      <SiteNav>
        <Button variant="ghost" className="lg:hidden" onClick={() => setDocsOpen(true)}>
          <FilesIcon data-icon="inline-start" />
          Documents
        </Button>
      </SiteNav>

      <div className="flex min-h-0 flex-1">
        <DocumentList
          docs={docs}
          open={docsOpen}
          onClose={() => setDocsOpen(false)}
          onUpload={upload}
          onDelete={setToDelete}
        />

        <main id="main" className="flex min-w-0 flex-1 flex-col">
          <Messages msgs={msgs} onCite={setSource} onRetry={(m) => ask(m.text, m.id)} hasDocs={docs.some((d) => d.status === "ready")} />
          <Composer onSend={ask} />
        </main>

        {source && <SourcePanel source={source} onClose={() => setSource(null)} />}
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The file and every passage from it are removed from search. Past answers that quoted it lose their source. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <Button variant="destructive" onClick={() => toDelete && remove(toDelete)}>
              Delete document
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function DocumentList({
  docs,
  open,
  onClose,
  onUpload,
  onDelete,
}: {
  docs: Doc[]
  open: boolean
  onClose: () => void
  onUpload: (f: File) => void
  onDelete: (d: Doc) => void
}) {
  const input = useRef<HTMLInputElement>(null)

  return (
    <aside
      aria-label="Documents"
      className={cn(
        "w-72 shrink-0 flex-col border-r bg-sidebar",
        open ? "fixed inset-0 z-40 flex w-full lg:static lg:w-72" : "hidden lg:flex",
      )}
    >
      <div className="flex items-center justify-between gap-2 p-4">
        <h2 className="text-base font-semibold">
          Documents <span className="font-normal text-muted-foreground tabular-nums">{docs.length}</span>
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
            <UploadIcon data-icon="inline-start" />
            Upload
          </Button>
          {open && (
            <Button variant="ghost" size="icon-sm" aria-label="Close documents" className="lg:hidden" onClick={onClose}>
              <XIcon />
            </Button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept=".pdf,.txt,.md"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            Array.from(e.target.files ?? []).forEach(onUpload)
            e.target.value = ""
          }}
        />
      </div>

      {docs.length === 0 ? (
        <Empty className="p-6">
          <EmptyHeader>
            <EmptyTitle className="text-base">No documents yet</EmptyTitle>
            <EmptyDescription>Upload a PDF, TXT or Markdown file up to 4 MB. Uploading a file with the same name replaces the old version.</EmptyDescription>
          </EmptyHeader>
          <Button onClick={() => input.current?.click()}>Upload a document</Button>
        </Empty>
      ) : (
        <ul className="flex-1 overflow-y-auto px-2 pb-4">
          {docs.map((d) => (
            <li key={d.id} className="group flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-muted">
              <FileTextIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-base" title={d.name}>{d.name}</p>
                {d.status === "uploading" ? (
                  <Skeleton className="mt-2 h-2 w-24" aria-label="Uploading" />
                ) : (
                  <p className={cn("text-xs tabular-nums", d.status === "failed" ? "text-destructive" : "text-muted-foreground")}>
                    {d.status === "failed" ? d.error : `${d.pages} pages · v${d.version}`}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${d.name}`}
                className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-lg:opacity-100"
                onClick={() => onDelete(d)}
              >
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}

function Messages({ msgs, hasDocs, onCite, onRetry }: { msgs: Msg[]; hasDocs: boolean; onCite: (s: Source) => void; onRetry: (m: Msg) => void }) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [msgs])

  if (msgs.length === 0)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Ask anything about your documents</EmptyTitle>
          <EmptyDescription>
            {hasDocs ? "Every answer quotes the passage it came from." : "Upload a document first, then ask about it here."}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )

  return (
    <div className="flex-1 overflow-y-auto" aria-live="polite">
      <ol className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-8">
        {msgs.map((m) =>
          m.role === "user" ? (
            <li key={m.id} className="self-end rounded-2xl bg-muted px-4 py-2 text-base">{m.text}</li>
          ) : (
            <li key={m.id} className="text-base leading-relaxed">
              {m.status === "pending" ? (
                <div className="flex flex-col gap-2" aria-label="Writing answer">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                </div>
              ) : m.status === "error" ? (
                <div role="alert" className="flex items-center gap-4 text-destructive">
                  Couldn&apos;t get an answer. The server didn&apos;t respond.
                  <Button variant="outline" size="sm" onClick={() => onRetry(m)}>
                    <RotateCcwIcon data-icon="inline-start" />
                    Retry
                  </Button>
                </div>
              ) : (
                <Answer msg={m} onCite={onCite} />
              )}
            </li>
          ),
        )}
      </ol>
      <div ref={end} />
    </div>
  )
}

function Answer({ msg, onCite }: { msg: Msg; onCite: (s: Source) => void }) {
  const parts = msg.text.split(/\[(\d+)\]/)
  return (
    <>
      <p>
        {parts.map((p, i) => {
          if (i % 2 === 0) return p
          const s = msg.sources?.find((x) => x.n === Number(p))
          if (!s) return null
          return (
            <button
              key={i}
              onClick={() => onCite(s)}
              aria-label={`Source ${s.n}: ${s.doc}, page ${s.page}`}
              className="mx-0.5 rounded-md bg-primary/10 px-2 py-0.5 align-baseline text-xs font-medium text-primary tabular-nums transition-colors duration-150 ease-out outline-none hover:bg-primary/20 focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none"
            >
              {s.n}
            </button>
          )
        })}
      </p>
      {msg.sources?.length ? (
        <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
          <ShieldCheckIcon className="size-4" aria-hidden />
          {msg.sources.length} quotes checked against your files
        </p>
      ) : null}
    </>
  )
}

function Composer({ onSend }: { onSend: (q: string) => void }) {
  const [q, setQ] = useState("")
  const send = () => {
    if (!q.trim()) return
    onSend(q.trim())
    setQ("")
  }
  return (
    <form
      className="mx-auto w-full max-w-2xl px-6 pb-6"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <div className="flex items-end gap-2 rounded-3xl border bg-card p-2 focus-within:ring-[3px] focus-within:ring-ring/50">
        <Textarea
          aria-label="Ask a question"
          placeholder="Ask about your documents"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          className="max-h-40 min-h-10 border-0 bg-transparent py-2 focus-visible:ring-0"
        />
        <Button type="submit" size="icon" aria-label="Send" disabled={!q.trim()}>
          <ArrowUpIcon />
        </Button>
      </div>
    </form>
  )
}

function SourcePanel({ source, onClose }: { source: Source; onClose: () => void }) {
  return (
    <aside
      aria-label="Source"
      className="fixed inset-0 z-40 flex flex-col bg-background lg:static lg:w-96 lg:shrink-0 lg:border-l"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="flex items-center justify-between gap-2 p-4">
        <h2 className="text-base font-semibold">Source {source.n}</h2>
        <Button variant="ghost" size="icon-sm" aria-label="Close source" onClick={onClose} autoFocus>
          <XIcon />
        </Button>
      </div>
      <div className="flex flex-col gap-4 px-4 pb-4">
        <p className="flex items-center gap-2 text-base">
          <FileTextIcon className="size-4 text-muted-foreground" aria-hidden />
          {source.doc}
          <span className="text-muted-foreground tabular-nums">· page {source.page}</span>
        </p>
        <blockquote className="border-l-2 border-primary pl-4 font-heading text-xl italic leading-snug">
          <mark className="bg-transparent text-foreground">{source.quote}</mark>
        </blockquote>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <ShieldCheckIcon className="size-4" aria-hidden />
          This exact text was found in the file.
        </p>
      </div>
    </aside>
  )
}
