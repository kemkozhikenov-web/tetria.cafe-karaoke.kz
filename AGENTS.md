# Instructions for Codex
Read the project docs and inspect assets before implementing. Preserve original source assets. Use real Tétria imagery rather than generic generated interiors. Do not invent menu items, photos, reviews, prices, contact details, room counts or reservation availability. Treat data/menu.json as draft transcription; validate against assets/menu. Flag conflicting facts. Use responsive, accessible UI, keyboard navigation, reduced-motion fallback and optimized responsive image derivatives. Avoid excessive motion and unnecessary paid APIs. Do not add live payments, admin/backend or automatic reservations without approval. Check image publication rights before production. Keep project code and docs in repository. No deployment or sharing unless requested.

# Kokonut UI

This project installs components from Kokonut UI, a shadcn/ui registry.
The registry is set in components.json as "@kokonutui".

- Before building an animated or interactive component from scratch, check
  Kokonut UI: https://kokonutui.com/llms.txt lists every component with a
  one-line description.
- Install with the shadcn CLI, never by pasting code:
  npx shadcn@latest add @kokonutui/<name>
  It writes components/kokonutui/<name>.tsx and installs its dependencies.
- Installed components are project code. Edit them in place rather than
  wrapping them.
- Any docs page is available as Markdown, with the full source, by adding
  .md to its URL, e.g. https://kokonutui.com/docs/buttons/particle-button.md
