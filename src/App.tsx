import { lazy, Suspense, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, Layers3, Moon, Sparkles, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { PointerPosition } from '@/components/hero-scene'

const technologies = ['React 19', 'TypeScript', 'Tailwind CSS 4', 'shadcn/ui']
const HeroCanvas = lazy(() => import('@/components/hero-canvas'))

function App() {
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains('dark'),
  )
  const pointer = useRef<PointerPosition>({ x: 0, y: 0 })

  const scrollToStack = () => {
    document.getElementById('stack')?.scrollIntoView({ behavior: 'smooth' })
  }

  const toggleTheme = () => {
    const nextIsDark = !isDark
    document.documentElement.classList.toggle('dark', nextIsDark)
    document.documentElement.style.colorScheme = nextIsDark ? 'dark' : 'light'
    localStorage.setItem('theme', nextIsDark ? 'dark' : 'light')
    setIsDark(nextIsDark)
  }

  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
        <a href="/" className="flex items-center gap-3 font-semibold tracking-tight">
          <span className="brand-mark flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Layers3 aria-hidden="true" className="size-5" />
          </span>
          <span>starter<span className="text-primary">.ui</span></span>
        </a>
        <div className="flex items-center gap-3">
          <a
            href="https://ui.shadcn.com/docs"
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground sm:flex"
          >
            shadcn dokumentacija
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={isDark ? 'Uključi svetlu temu' : 'Uključi tamnu temu'}
            aria-pressed={isDark}
            title={isDark ? 'Uključi svetlu temu' : 'Uključi tamnu temu'}
            onClick={toggleTheme}
            className="rounded-full border border-border bg-card/80 text-muted-foreground shadow-sm backdrop-blur transition-all hover:bg-accent hover:text-foreground"
          >
            {isDark ? <Sun aria-hidden="true" className="size-4" /> : <Moon aria-hidden="true" className="size-4" />}
          </Button>
        </div>
      </header>

      <main
        className="hero-effects relative isolate mx-auto flex min-h-[calc(100svh-88px)] w-full max-w-6xl flex-col items-center justify-center px-6 pb-20 pt-12 text-center sm:px-10"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect()
          pointer.current.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1
          pointer.current.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1
        }}
        onPointerLeave={() => {
          pointer.current.x = 0
          pointer.current.y = 0
        }}
      >
        <Suspense
          fallback={<div aria-hidden="true" className="hero-scene-canvas" />}
        >
          <HeroCanvas pointer={pointer} isDark={isDark} />
        </Suspense>

        <div         className="hero-badge mb-7 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm text-muted-foreground shadow-sm">
          <Sparkles aria-hidden="true" className="size-4 text-primary" />
          Tvoj novi React projekat
        </div>

        <h1 className="hero-title max-w-3xl text-4xl font-semibold tracking-tight text-foreground sm:text-6xl sm:leading-[1.08]">
          Ideja zaslužuje
          <span className="block text-primary">dobar početak.</span>
        </h1>
        <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
          Sve što ti treba za izgradnju modernog interfejsa — brzo, tipizirano i
          spremno za prilagođavanje.
        </p>

        <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
          <Button size="lg" className="hero-cta" onClick={scrollToStack}>
            Pogledaj tehnologije
            <ArrowDown aria-hidden="true" className="size-4" />
          </Button>
          <a
            href="https://ui.shadcn.com/docs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center gap-1.5 rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Otvori shadcn docs
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
        </div>

        <section
          id="stack"
          aria-label="Tehnologije projekta"
          className="mt-20 w-full max-w-2xl scroll-mt-8"
        >
          <p className="mb-4 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Tvoj tehnološki stack
          </p>
          <ul className="flex flex-wrap justify-center gap-2">
            {technologies.map((technology) => (
              <li
                key={technology}
                className="stack-chip rounded-full border border-border bg-card px-4 py-2 text-sm text-card-foreground shadow-sm"
              >
                {technology}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}

export default App
