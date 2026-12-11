import Link from "next/link"
import { ArrowRightIcon, FileTextIcon, ShieldCheckIcon } from "lucide-react"

import { SiteNav } from "@/components/site-nav"
import { buttonVariants } from "@/components/ui/button"

const steps = [
  { n: "01", title: "Upload your papers", body: "Loan agreements, statements, contracts. PDF, TXT or Markdown. A new version of a file replaces the old one." },
  { n: "02", title: "Ask in plain words", body: "“When does my rate reset?” Proofbook searches only your files, never the web." },
  { n: "03", title: "Check the quote", body: "Every claim links to the exact sentence and page. If no sentence supports it, you get no answer." },
]

export default function Page() {
  return (
    <div className="min-h-svh">
      <SiteNav>
        <Link href="/sign-in" className={buttonVariants({ variant: "ghost" })}>
          Sign in
        </Link>
      </SiteNav>

      <main id="main">
        <section className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-6xl content-center gap-16 px-6 py-16 lg:grid-cols-[1fr_28rem] lg:items-center">
          <div>
            <h1 className="font-heading text-2xl font-normal tracking-tight text-balance md:text-5xl md:leading-[1.05]">
              Ask your documents. Get answers you can check.
            </h1>
            <p className="mt-6 max-w-lg text-base text-muted-foreground md:text-xl">
              Proofbook answers from your files only, quotes the sentence it used, and says so when the answer isn&apos;t there.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/sign-up" className={buttonVariants({ size: "lg" })}>
                Upload a document
              </Link>
              <Link href="/app" className={buttonVariants({ size: "lg", variant: "ghost" })}>
                See the workspace
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            </div>
          </div>

          <ProductPreview />
        </section>

        <section aria-labelledby="how" className="border-t">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <h2 id="how" className="max-w-xl font-heading text-2xl font-normal tracking-tight text-balance">
              Built for papers you can&apos;t afford to misread.
            </h2>
            <ol className="mt-16 grid gap-12 md:grid-cols-3">
              {steps.map((s) => (
                <li key={s.n} className="border-t pt-6">
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">{s.n}</span>
                  <h3 className="mt-4 text-xl font-medium">{s.title}</h3>
                  <p className="mt-2 text-base text-muted-foreground">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <p className="mx-auto max-w-6xl px-6 py-8 text-xs text-muted-foreground">
          Proofbook · Your documents are searched only for your account and deleted completely when you remove them.
        </p>
      </footer>
    </div>
  )
}

// the real answer and source UI, stacked like two sheets of paper
function ProductPreview() {
  return (
    <div aria-hidden>
      <div className="rounded-3xl border bg-card p-6 pb-12">
        <p className="ml-auto w-fit rounded-2xl bg-muted px-4 py-2 text-base">When does my rate reset?</p>
        <p className="mt-6 text-base leading-relaxed">
          Fixed at 8.4% for the first 36 months
          <Chip n={1} />. Then it resets every 12 months to the lending rate plus 0.5%
          <Chip n={2} />.
        </p>
        <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheckIcon className="size-4" />2 quotes checked against your files
        </p>
      </div>
      <div className="relative -mt-6 ml-8 rounded-3xl border bg-background p-6 lg:ml-16">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <FileTextIcon className="size-4" />
          Home loan agreement.pdf · page 4
        </p>
        <blockquote className="mt-4 border-l-2 border-primary pl-4 font-heading text-xl italic leading-snug">
          The interest rate shall be fixed at 8.40% per annum for the first thirty-six (36) months.
        </blockquote>
      </div>
    </div>
  )
}

function Chip({ n }: { n: number }) {
  return (
    <span className="mx-1 rounded-md bg-primary/10 px-2 py-0.5 align-baseline text-xs font-medium text-primary tabular-nums">
      {n}
    </span>
  )
}
