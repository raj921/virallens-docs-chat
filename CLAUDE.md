@AGENTS.md

## UI rules (no slop)

Apply to every screen. Reference: https://x.com/vineerpasam/status/2128862314304823655

1. Hierarchy: one primary action per view; size and weight show what matters first.
2. Whitespace: group with space before borders or cards.
3. 8px grid: spacing in steps of 8 (4 only inside controls).
4. Type scale: at most 5 sizes, 1.25 ratio.
5. One accent colour, only for actions and citations.
6. Contrast: WCAG AA, 4.5:1 text, 3:1 marks, in light and dark.
7. Optical alignment: align by eye for icons and numbers; tabular figures in tables.
8. Empty states: explain and offer one action.
9. Skeletons for loading, not spinners.
10. Micro-interaction: one, 150ms ease-out; respect reduced motion.
11. Affordance: anything clickable looks clickable and has a visible focus ring.
12. Restraint: no decorative gradient, glow, blur or shadow.

Components: official `@shadcn` registry first (this project uses the `ui-sdk` base). Don't add Radix- or Base UI-based registries.
