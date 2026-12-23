# starter.ui

Početni projekat za izradu modernih interfejsa pomoću Reacta, TypeScripta,
Tailwind CSS-a i shadcn/ui komponenti.

## Pokretanje

```bash
npm install
npm run dev
```

## Komande

- `npm run dev` — pokreće razvojni server.
- `npm run build` — proverava TypeScript i pravi produkcioni build.
- `npm run lint` — pokreće Oxlint.
- `npm run preview` — lokalno prikazuje produkcioni build.

## Struktura

- `src/components/ui/` — shadcn/ui komponente.
- `src/lib/utils.ts` — `cn` helper za spajanje Tailwind klasa.
- `src/index.css` — Tailwind CSS i tema projekta.
- `components.json` — shadcn/ui konfiguracija.

Komponente u aplikaciji uvozi preko aliasa `@/`, na primer:
`import { Button } from '@/components/ui/button'`.
