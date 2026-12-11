import Link from "next/link"
import { FileTextIcon, LockIcon, QuoteIcon, Trash2Icon } from "lucide-react"

import { SiteNav } from "@/components/site-nav"
import { buttonVariants } from "@/components/ui/button"

const points = [
  { icon: QuoteIcon, title: "Every answer shows its source", body: "Answers quote the exact passage and page. If the quote isn't in your file, you get no answer." },
  { icon: LockIcon, title: "Your files stay yours", body: "Each account only ever searches its own documents." },
  { icon: Trash2Icon, title: "Delete means gone", body: "Removing a document removes every piece of it from search, at once." },
]

export default function Page() {
  return (
    <div className="min-h-svh">
      <SiteNav>
        <Link href="/sign-in" className={buttonVariants({ variant: "ghost" })}>
          Sign in
        </Link>
      </SiteNav>

      <main className="mx-auto grid max-w-6xl gap-16 px-6 py-24 lg:grid-cols-[1fr_440px] lg:items-center">
        <div>
          <h1 className="max-w-xl font-heading text-5xl font-semibold tracking-tight text-balance">
            Ask your documents. Get answers you can check.
          </h1>
          <p className="mt-6 max-w-lg text-base text-muted-foreground">
            Upload loan papers, contracts and statements, then ask in plain words.
            Proofbook answers from your files only, or says it doesn&apos;t know.
          </p>
          <Link href="/sign-up" className={buttonVariants({ size: "lg", className: "mt-8" })}>
            Upload a document
          </Link>
        </div>

        {/* real product UI, not an illustration */}
        <figure aria-label="Example answer" className="rounded-2xl border bg-card p-6 text-sm">
          <p className="font-medium">What is the interest rate, and when does it reset?</p>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            8.4% a year, fixed for the first 36 months{" "}
            <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary tabular-nums">1</span>
            . Then it resets every 12 months to the bank&apos;s lending rate plus 0.5%{" "}
            <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary tabular-nums">2</span>.
          </p>
          <blockquote className="mt-6 border-l-2 border-primary pl-4 text-muted-foreground">
            &ldquo;The interest rate shall be fixed at 8.40% per annum for the first thirty-six (36) months&hellip;&rdquo;
          </blockquote>
          <figcaption className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <FileTextIcon className="size-4" aria-hidden />
            Home loan agreement.pdf · page 4
          </figcaption>
        </figure>
      </main>

      <section aria-label="Why Proofbook" className="border-t">
        <ul className="mx-auto grid max-w-6xl gap-8 px-6 py-16 md:grid-cols-3">
          {points.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Icon className="size-5 text-muted-foreground" aria-hidden />
              <h2 className="mt-4 font-heading text-base font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
