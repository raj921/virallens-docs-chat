// Enforces the CLAUDE.md UI rules on Tailwind classes in app code (vendored components/ui and spectrumui are exempt).

export const TYPE_SIZES = ["xs", "base", "xl", "2xl", "5xl"]
// 8px grid; 0.5 and 1 (2px, 4px) are for spacing inside controls
export const SPACING = ["0", "px", "0.5", "1", "2", "4", "6", "8", "10", "12", "16", "20", "24", "32", "auto", "full"]

const PALETTE =
  "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|black|white"

const checks = [
  {
    re: /^text-(xs|sm|base|lg|xl|\d+xl)$/,
    bad: (m) => !TYPE_SIZES.includes(m[1]),
    msg: `Type size off the scale. Use one of text-${TYPE_SIZES.join(", text-")} (5 sizes, 1.25 ratio, defined in app/globals.css).`,
  },
  {
    re: /^text-\[\d/,
    bad: () => true,
    msg: `Arbitrary font size. Use one of text-${TYPE_SIZES.join(", text-")}.`,
  },
  {
    re: /^-?(?:p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|gap|gap-x|gap-y|space-x|space-y)-(.+)$/,
    bad: (m) => !SPACING.includes(m[1]),
    msg: `Spacing off the 8px grid. Use ${SPACING.join(", ")} (Tailwind units of 4px; 0.5 and 1 only inside controls).`,
  },
  {
    re: new RegExp(`^(?:bg|text|border|ring|outline|fill|stroke|from|via|to|decoration|divide|caret)-(?:(?:${PALETTE})(?:-\\d+)?|\\[(?:#|rgb|hsl|oklch))`),
    bad: () => true,
    msg: "Raw colour. Use semantic tokens: primary (actions and citations only), foreground, muted-foreground, border, destructive.",
  },
  {
    re: /^(?:shadow|drop-shadow|blur|backdrop-blur|bg-gradient|bg-linear|bg-radial|bg-conic)(?:-(.+))?$/,
    bad: (m) => m[1] !== "none",
    msg: "Decorative shadow, blur or gradient. Separate with whitespace or a border instead (UI rule 12: restraint).",
  },
]

const CLASS_CALLEES = new Set(["cn", "cva", "buttonVariants"])

function inClassContext(ancestors) {
  return ancestors.some(
    (a) =>
      (a.type === "JSXAttribute" && a.name.name === "className") ||
      (a.type === "CallExpression" && CLASS_CALLEES.has(a.callee.name)),
  )
}

const rule = {
  meta: { type: "problem", schema: [] },
  create(context) {
    function check(node, text) {
      if (!inClassContext(context.sourceCode.getAncestors(node))) return
      for (const token of text.split(/\s+/)) {
        const cls = token.split(":").pop()
        for (const c of checks) {
          const m = cls.match(c.re)
          if (m && c.bad(m)) context.report({ node, message: `"${token}": ${c.msg}` })
        }
      }
    }
    return {
      Literal: (node) => typeof node.value === "string" && check(node, node.value),
      TemplateElement: (node) => check(node, node.value.cooked ?? ""),
    }
  },
}

const plugin = { rules: { tokens: rule } }
export default plugin
