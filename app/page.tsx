import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"

export default function Page() {
  return (
    <div className="min-h-svh">
      <header className="border-b">
        <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="font-heading text-base font-semibold">
            Proofbook
          </Link>
          <Link href="/sign-in" className={buttonVariants({ variant: "ghost" })}>
            Sign in
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-24">
        <h1 className="max-w-2xl font-heading text-5xl font-semibold tracking-tight text-balance">
          Ask your documents. Get answers you can check.
        </h1>
        <p className="mt-6 max-w-xl text-base text-muted-foreground">
          Upload PDFs and notes, then ask questions. Every answer quotes the
          exact passage it came from, or says it doesn&apos;t know.
        </p>
        <Link href="/sign-up" className={buttonVariants({ size: "lg", className: "mt-8" })}>
          Upload a document
        </Link>
      </main>
    </div>
  )
}
