import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUpRight,
  CircleDot,
  Compass,
  Gamepad2,
  Layers3,
  Moon,
  Rocket,
  Sun,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { PointerPosition } from '@/components/hero-scene'

const technologies = ['React 19', 'TypeScript', 'Tailwind CSS 4', 'shadcn/ui']
const HeroCanvas = lazy(() => import('@/components/hero-canvas'))
const SnakePage = lazy(() => import('@/components/snake-page'))
const TempleGame = lazy(() => import('@/components/temple-game'))
const ArkanoidGame = lazy(() => import('@/components/arkanoid-game'))
const ArcadeGame = lazy(() => import('@/components/arcade-game'))

function App() {
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains('dark'),
  )
  const pointer = useRef<PointerPosition>({ x: 0, y: 0 })
  const scrollProgress = useRef(0)

  const scrollToStack = () => {
    document.getElementById('stack')?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    const updateScrollProgress = () => {
      const scrollableHeight =
        document.documentElement.scrollHeight - window.innerHeight
      scrollProgress.current =
        scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0
    }

    updateScrollProgress()
    window.addEventListener('scroll', updateScrollProgress, { passive: true })
    window.addEventListener('resize', updateScrollProgress)
    return () => {
      window.removeEventListener('scroll', updateScrollProgress)
      window.removeEventListener('resize', updateScrollProgress)
    }
  }, [])

  const toggleTheme = () => {
    const nextIsDark = !isDark
    document.documentElement.classList.toggle('dark', nextIsDark)
    document.documentElement.style.colorScheme = nextIsDark ? 'dark' : 'light'
    localStorage.setItem('theme', nextIsDark ? 'dark' : 'light')
    setIsDark(nextIsDark)
  }

  if (window.location.pathname.replace(/\/+$/, '') === '/snake') {
    return (
      <Suspense
        fallback={
          <main className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
            Učitavanje igre...
          </main>
        }
      >
        <SnakePage />
      </Suspense>
    )
  }

  if (window.location.pathname.replace(/\/+$/, '') === '/adventure') {
    return (
      <Suspense
        fallback={
          <main className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
            Učitavanje igre...
          </main>
        }
      >
        <TempleGame />
      </Suspense>
    )
  }

  if (window.location.pathname.replace(/\/+$/, '') === '/arkanoid') {
    return (
      <Suspense
        fallback={
          <main className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
            Učitavanje igre...
          </main>
        }
      >
        <ArkanoidGame />
      </Suspense>
    )
  }

  if (
    ['/arcade', '/runner'].includes(
      window.location.pathname.replace(/\/+$/, ''),
    )
  ) {
    return (
      <Suspense
        fallback={
          <main className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
            Učitavanje igre...
          </main>
        }
      >
        <ArcadeGame />
      </Suspense>
    )
  }

  return (
    <div className="home-page min-h-screen overflow-hidden bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
        <a href="/" className="flex items-center gap-3 font-semibold tracking-tight">
          <span className="brand-mark flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Layers3 aria-hidden="true" className="size-5" />
          </span>
          <span>starter<span className="text-primary">.ui</span></span>
        </a>
        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            render={<a href="/snake" />}
            nativeButton={false}
            aria-label="Otvori Snake 3D"
            className="rounded-full px-3 sm:px-4"
          >
            <Gamepad2 aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Igraj Snake 3D</span>
          </Button>
          <Button
            render={<a href="/adventure" />}
            nativeButton={false}
            variant="outline"
            aria-label="Otvori 3D avanturu"
            className="rounded-full px-3 sm:px-4"
          >
            <Compass aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">3D avantura</span>
          </Button>
          <Button
            render={<a href="/arkanoid" target="_blank" rel="noreferrer" />}
            nativeButton={false}
            variant="outline"
            aria-label="Otvori Arkanoid u novom prozoru"
            className="rounded-full px-3 sm:px-4"
          >
            <CircleDot aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Arkanoid</span>
          </Button>
          <Button
            render={<a href="/arcade" />}
            nativeButton={false}
            variant="outline"
            aria-label="Otvori NOVA-84"
            className="rounded-full px-3 sm:px-4"
          >
            <Gamepad2 aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">NOVA-84</span>
          </Button>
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
          pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1
          pointer.current.y = 1 - (event.clientY / window.innerHeight) * 2
        }}
        onPointerLeave={() => {
          pointer.current.x = 0
          pointer.current.y = 0
        }}
      >
        <Suspense
          fallback={<div aria-hidden="true" className="hero-scene-canvas" />}
        >
          <HeroCanvas
            pointer={pointer}
            scrollProgress={scrollProgress}
            isDark={isDark}
          />
        </Suspense>

        <div className="hero-copy-panel relative z-10 flex w-full max-w-3xl flex-col items-center rounded-[2rem] border border-border/70 bg-card/30 px-5 py-8 shadow-2xl shadow-foreground/5 backdrop-blur-[2px] sm:px-12 sm:py-10">
          <div className="hero-badge mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-3.5 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
            <Rocket aria-hidden="true" className="size-4 text-primary" />
            React starter, spreman za lansiranje
          </div>

          <h1 className="hero-title max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-6xl sm:leading-[1.08]">
            Ideja zaslužuje
            <span className="block text-primary">dobar početak.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            Počni sa React-om i TypeScript-om, uz gotove UI komponente koje
            možeš lako da prilagodiš svom projektu.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
            <Button size="lg" className="hero-cta" onClick={scrollToStack}>
              Istraži tehnologije
              <ArrowDown aria-hidden="true" className="size-4" />
            </Button>
            <Button
              render={<a href="/arcade" />}
              nativeButton={false}
              size="lg"
              variant="outline"
              className="rounded-lg border-primary/40 bg-background/70"
            >
              <Gamepad2 aria-hidden="true" className="size-4" />
              Igraj NOVA-84
            </Button>
            <a
              href="https://ui.shadcn.com/docs"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-background/70 px-5 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Otvori shadcn dokumentaciju
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>

        <section
          id="stack"
          aria-label="Tehnologije projekta"
          className="relative z-10 mt-12 w-full max-w-2xl scroll-mt-8 rounded-2xl border border-border/70 bg-card/30 px-5 py-6 shadow-xl shadow-foreground/5 backdrop-blur-[2px] sm:mt-16 sm:px-8"
        >
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Tehnologije u projektu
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
