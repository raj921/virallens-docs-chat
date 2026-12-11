"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { SiteNav } from "@/components/site-nav"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const copy = {
  "sign-in": { title: "Sign in", action: "Sign in", alt: "No account yet?", altLink: "/sign-up", altText: "Create one", email: true, password: true },
  "sign-up": { title: "Create your account", action: "Create account", alt: "Already have an account?", altLink: "/sign-in", altText: "Sign in", email: true, password: true },
  forgot: { title: "Reset your password", action: "Send reset link", alt: "Remembered it?", altLink: "/sign-in", altText: "Sign in", email: true, password: false },
  reset: { title: "Choose a new password", action: "Save password", alt: "Link not working?", altLink: "/forgot-password", altText: "Get a new one", email: false, password: true },
}

export function AuthForm({ mode, token }: { mode: keyof typeof copy; token?: string }) {
  const t = copy[mode]
  const router = useRouter()
  const [error, setError] = useState("")
  const [sent, setSent] = useState(false)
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
    if (res?.ok) return mode === "forgot" ? setSent(true) : router.push("/app")
    const msg = (await res?.json().catch(() => null))?.error
    setError(msg ?? "Couldn't reach the server. Try again in a moment.")
  }

  return (
    <div className="min-h-svh">
      <SiteNav />
      <main id="main" className="mx-auto max-w-sm px-6 py-24">
        <h1 className="font-heading text-2xl font-normal tracking-tight">{t.title}</h1>
        {sent ? (
          <p role="status" className="mt-8 text-base text-muted-foreground">
            If that email has an account, a reset link is on its way. It works once, for 30 minutes. Check your spam folder if it doesn&apos;t arrive.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-6">
            {mode === "forgot" && (
              <p className="text-base text-muted-foreground">Enter your account email and we&apos;ll send you a link to set a new password.</p>
            )}
            {token !== undefined && <input type="hidden" name="token" value={token} />}
            {t.email && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" autoComplete="email" required />
              </div>
            )}
            {t.password && (
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <Label htmlFor="password">{mode === "reset" ? "New password" : "Password"}</Label>
                  {mode === "sign-in" && (
                    <Link href="/forgot-password" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
                      Forgot password?
                    </Link>
                  )}
                </div>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  minLength={8}
                  autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                  required
                />
                {mode !== "sign-in" && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
              </div>
            )}
            {error && <p role="alert" className="text-base text-destructive">{error}</p>}
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? "Please wait…" : t.action}
            </Button>
          </form>
        )}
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
