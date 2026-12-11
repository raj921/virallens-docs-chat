"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { SiteNav } from "@/components/site-nav"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const copy = {
  "sign-in": { title: "Sign in", action: "Sign in", alt: "No account yet?", altLink: "/sign-up", altText: "Create one" },
  "sign-up": { title: "Create your account", action: "Create account", alt: "Already have an account?", altLink: "/sign-in", altText: "Sign in" },
}

export function AuthForm({ mode }: { mode: keyof typeof copy }) {
  const t = copy[mode]
  const router = useRouter()
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    setPending(true)
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
    }).catch(() => null)
    setPending(false)
    if (res?.ok) return router.push("/app")
    const msg = (await res?.json().catch(() => null))?.error
    setError(msg ?? "Couldn't reach the server. Try again in a moment.")
  }

  return (
    <div className="min-h-svh">
      <SiteNav />
      <main id="main" className="mx-auto max-w-sm px-6 py-24">
        <h1 className="font-heading text-2xl font-normal tracking-tight">{t.title}</h1>
        <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              minLength={8}
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
              required
            />
            {mode === "sign-up" && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
          </div>
          {error && <p role="alert" className="text-base text-destructive">{error}</p>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Please wait…" : t.action}
          </Button>
        </form>
        <p className="mt-8 text-base text-muted-foreground">
          {t.alt}{" "}
          <Link href={t.altLink} className="font-medium text-foreground underline underline-offset-4">
            {t.altText}
          </Link>
        </p>
      </main>
    </div>
  )
}
