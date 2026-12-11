import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"

import { TYPE_SIZES } from "../eslint/design-scale.mjs"

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8")

function block(selector: string) {
  const body = css.split(`${selector} {`)[1].split("}")[0]
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

// oklch -> relative luminance (OKLab -> linear sRGB, per Björn Ottosson)
function luminance(value: string) {
  const [L, C, H] = value.match(/oklch\(([^)]+)\)/)![1].split(/\s+/).map(Number)
  const a = C * Math.cos((H * Math.PI) / 180)
  const b = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const clamp = (x: number) => Math.min(1, Math.max(0, x))
  const r = clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
  const g = clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
  const bl = clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl
}

const contrast = (x: string, y: string) => {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p)
  return (hi + 0.05) / (lo + 0.05)
}

test("luminance math matches known values", () => {
  expect(contrast("oklch(1 0 0)", "oklch(0 0 0)")).toBeCloseTo(21, 1)
  expect(contrast("oklch(0.5 0.1 190)", "oklch(0.5 0.1 190)")).toBeCloseTo(1, 5)
})

test("type scale: at most 5 sizes, all powers of 1.25 from 1rem", () => {
  const sizes = Object.entries(block("@theme"))
    .filter(([k]) => /^text-(xs|sm|base|lg|\d*xl)$/.test(k))
    .map(([, v]) => parseFloat(v))
  const distinct = [...new Set(sizes)]
  expect(distinct.length).toBeLessThanOrEqual(5)
  for (const size of distinct) {
    const step = Math.log(size) / Math.log(1.25)
    expect(Math.abs(step - Math.round(step))).toBeLessThan(0.01)
  }
  // the sizes lint allows must be defined
  for (const name of TYPE_SIZES) expect(block("@theme")[`text-${name}`]).toBeDefined()
})

// text pairs need 4.5:1; marks (focus ring) need 3:1 — WCAG AA
const pairs: [string, string, number][] = [
  ["foreground", "background", 4.5],
  ["muted-foreground", "background", 4.5],
  ["foreground", "muted", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["primary", "background", 4.5], // citation chips use primary as text
  ["destructive", "background", 4.5],
  ["ring", "background", 3],
]

for (const theme of [":root", ".dark"]) {
  test(`contrast in ${theme}`, () => {
    const vars = { ...block(":root"), ...(theme === ".dark" ? block(".dark") : {}) }
    const failures = pairs
      .map(([fg, bg, min]) => ({ pair: `${fg} on ${bg}`, ratio: +contrast(vars[fg], vars[bg]).toFixed(2), min }))
      .filter((p) => p.ratio < p.min)
    expect(failures).toEqual([])
  })
}
