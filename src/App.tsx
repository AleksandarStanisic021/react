import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUpRight,
  CircleDot,
  Compass,
  Gamepad2,
  Moon,
  Rocket,
  Sun,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { PointerPosition } from '@/components/hero-scene'

const games = [
  { label: 'Snake 3D', href: '/snake' },
  { label: 'Čuvar relikvija', href: '/adventure' },
  { label: 'Arkanoid DX', href: '/arkanoid' },
  { label: 'NOVA-84', href: '/arcade' },
]
const HeroCanvas = lazy(() => import('@/components/hero-canvas'))
const SnakePage = lazy(() => import('@/components/snake-page'))
const TempleGame = lazy(() => import('@/components/temple-game'))
const ArkanoidGame = lazy(() => import('@/components/arkanoid-game'))
const ArcadeGame = lazy(() => import('@/components/arcade-game'))

function getCurrentPath() {
  return window.location.pathname.replace(/\/+$/, '') || '/'
}

function isStorageAccessError(error: unknown) {
  return (
    error instanceof DOMException &&
    ['SecurityError', 'QuotaExceededError'].includes(error.name)
  )
}

function App() {
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains('dark'),
  )
  const pointer = useRef<PointerPosition>({ x: 0, y: 0 })
  const scrollProgress = useRef(0)
  const currentPath = getCurrentPath()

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
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', nextIsDark ? '#000000' : '#f5f5f7')
    setIsDark(nextIsDark)

    try {
      localStorage.setItem('theme', nextIsDark ? 'dark' : 'light')
    } catch (error) {
      if (!isStorageAccessError(error)) throw error
      console.warn('Theme preference could not be saved.', error)
    }
  }

  if (currentPath === '/snake') {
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

  if (currentPath === '/adventure') {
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

  if (currentPath === '/arkanoid') {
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
    ['/arcade', '/runner'].includes(currentPath)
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
        <a
          href="/"
          aria-label="NOVA Play, početna stranica"
          className="flex shrink-0 items-center gap-3 font-semibold tracking-tight"
        >
          <span className="brand-mark flex size-9 items-center justify-center rounded-[13px] bg-primary text-primary-foreground">
            <svg aria-hidden="true" viewBox="0 0 36 36" className="size-6" fill="none">
              <path
                d="M9 27V10.5c0-2 2.6-2.7 3.6-1l10.8 17c1.1 1.7 3.6 1 3.6-1V9"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3.2"
              />
              <circle cx="27" cy="7" r="2" fill="currentColor" />
            </svg>
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.04em]">
            nova<span className="text-primary">.play</span>
          </span>
        </a>
        <nav aria-label="Igre" className="hidden items-center gap-2 sm:flex">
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
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:ml-3">
          <Button
            render={<a href="/arcade" />}
            nativeButton={false}
            className="rounded-full px-3 sm:hidden"
          >
            <Gamepad2 aria-hidden="true" className="size-4" />
            Igraj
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

        <div className="hero-copy-panel relative z-10 flex w-full max-w-3xl flex-col items-center rounded-[2rem] border border-border/70 bg-card/30 px-5 py-10 shadow-2xl shadow-foreground/5 backdrop-blur-[2px] sm:px-12 sm:py-14">
          <div className="hero-badge mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-3.5 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
            <Rocket aria-hidden="true" className="size-4 text-primary" />
            NOVA PLAY · PROSTOR ZA IGRE
          </div>

          <h1 className="hero-title max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-6xl sm:leading-[1.08]">
            Mali predah.
            <span className="block text-primary">Velika avantura.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            Odaberi svoju igru, uskoči u akciju i vrati se po još jednu rundu.
            Tvoj novi omiljeni trenutak počinje ovdje.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
            <Button
              render={<a href="#games" />}
              nativeButton={false}
              size="lg"
              className="hero-cta"
            >
              Otkrij igre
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
              href="/arkanoid"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-background/70 px-5 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Igraj Arkanoid
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>

        <section
          id="games"
          aria-label="Dostupne igre"
          className="relative z-10 mt-12 w-full max-w-2xl scroll-mt-8 rounded-2xl border border-border/70 bg-card/30 px-5 py-6 shadow-xl shadow-foreground/5 backdrop-blur-[2px] sm:mt-16 sm:px-8"
        >
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Odaberi svoju igru
          </p>
          <ul className="flex flex-wrap justify-center gap-2">
            {games.map((game) => (
              <li key={game.href}>
                <a
                  href={game.href}
                  className="stack-chip inline-flex rounded-full border border-border bg-card px-4 py-2 text-sm text-card-foreground shadow-sm"
                >
                  {game.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}

export default App
