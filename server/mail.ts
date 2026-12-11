const env = process.env

export async function mail(to: string, subject: string, text: string) {
  const key = env.MAIL_API_KEY
  if (!key) {
    if (env.NODE_ENV === "production") console.error("MAIL_API_KEY is not set, so no email went to", to)
    else console.log(`\nmail to ${to}: ${subject}\n${text}\n`)
    return
  }
  const from = env.MAIL_FROM ?? ""
  const brevo = key.startsWith("xkeysib-")
  const res = await fetch(brevo ? "https://api.brevo.com/v3/smtp/email" : "https://api.resend.com/emails", {
    method: "POST",
    headers: { "content-type": "application/json", ...(brevo ? { "api-key": key } : { authorization: `Bearer ${key}` }) },
    body: JSON.stringify(
      brevo ? { sender: { email: from, name: "Proofbook" }, to: [{ email: to }], subject, textContent: text } : { from: `Proofbook <${from}>`, to, subject, text },
    ),
  })
  if (!res.ok) throw new Error(`mail ${res.status} ${await res.text()}`)
}
