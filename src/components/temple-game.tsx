import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type {
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from 'three'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CircleDot,
  Compass,
  DoorOpen,
  Gamepad2,
  Gem,
  Heart,
  Home,
  Play,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

const MAZE = [
  '#########',
  '#S......#',
  '#.#.###.#',
  '#...#R..#',
  '###.#.#.#',
  '#R..T.#R#',
  '#.#.##..#',
  '#..T...E#',
  '#########',
]
const GRID_SIZE = MAZE.length
const START = { x: 1, z: 1 }
const DIRECTIONS = {
  ArrowUp: { x: 0, z: -1 },
  w: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
  s: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 },
  a: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
  d: { x: 1, z: 0 },
} as const

type Point = { x: number; z: number }
type Status = 'ready' | 'playing' | 'over' | 'won'
type GameState = {
  player: Point
  relics: Point[]
  lives: number
  status: Status
}

const RELICS = MAZE.flatMap((row, z) =>
  [...row].flatMap((tile, x) => (tile === 'R' ? [{ x, z }] : [])),
)
const TRAPS = MAZE.flatMap((row, z) =>
  [...row].flatMap((tile, x) => (tile === 'T' ? [{ x, z }] : [])),
)
const EXIT = MAZE.flatMap((row, z) =>
  [...row].flatMap((tile, x) => (tile === 'E' ? [{ x, z }] : [])),
)[0]

function createGame(status: Status = 'ready'): GameState {
  return { player: START, relics: RELICS, lives: 3, status }
}

function worldPosition(point: Point): [number, number, number] {
  return [
    point.x - (GRID_SIZE - 1) / 2,
    0,
    point.z - (GRID_SIZE - 1) / 2,
  ]
}

function Explorer({ player }: { player: Point }) {
  const explorer = useRef<Group>(null)
  const leftArm = useRef<Mesh>(null)
  const rightArm = useRef<Mesh>(null)
  const material = useRef<MeshStandardMaterial>(null)
  const [targetX, , targetZ] = worldPosition(player)

  useFrame(({ clock }, delta) => {
    if (!explorer.current) return
    const time = clock.elapsedTime
    const distance = Math.hypot(
      targetX - explorer.current.position.x,
      targetZ - explorer.current.position.z,
    )
    const moving = distance > 0.04
    const easing = Math.min(delta * 10, 1)
    explorer.current.position.x +=
      (targetX - explorer.current.position.x) * easing
    explorer.current.position.z +=
      (targetZ - explorer.current.position.z) * easing
    explorer.current.position.y =
      0.42 + (moving ? Math.abs(Math.sin(time * 12)) * 0.1 : Math.sin(time * 2) * 0.025)
    explorer.current.rotation.y = Math.sin(time * 1.3) * 0.08

    const wave = moving ? Math.sin(time * 12) * 0.45 : Math.sin(time * 2) * 0.12
    if (leftArm.current) leftArm.current.rotation.z = 0.35 + wave
    if (rightArm.current) rightArm.current.rotation.z = -0.35 - wave
    if (material.current) {
      material.current.emissiveIntensity = 0.2 + (Math.sin(time * 2) + 1) * 0.1
    }
  })

  return (
    <group ref={explorer} position={[targetX, 0.42, targetZ]}>
      <pointLight color="#fbbf24" intensity={0.6} distance={2} />
      <mesh position={[0, -0.14, 0]}>
        <capsuleGeometry args={[0.2, 0.23, 4, 8]} />
        <meshStandardMaterial
          ref={material}
          color="#d97706"
          emissive="#92400e"
          roughness={0.48}
        />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <sphereGeometry args={[0.2, 18, 14]} />
        <meshStandardMaterial color="#f3c891" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.31, 0]}>
        <cylinderGeometry args={[0.23, 0.2, 0.075, 16]} />
        <meshStandardMaterial color="#78350f" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.37, 0]}>
        <cylinderGeometry args={[0.14, 0.16, 0.12, 16]} />
        <meshStandardMaterial color="#a16207" roughness={0.8} />
      </mesh>
      <mesh position={[0, -0.12, -0.2]}>
        <boxGeometry args={[0.25, 0.3, 0.15]} />
        <meshStandardMaterial color="#365314" roughness={0.85} />
      </mesh>
      <mesh position={[-0.07, 0.21, 0.17]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshBasicMaterial color="#292524" />
      </mesh>
      <mesh position={[0.07, 0.21, 0.17]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshBasicMaterial color="#292524" />
      </mesh>
      <mesh
        ref={leftArm}
        position={[-0.23, -0.14, 0]}
        rotation={[0, 0, 0.35]}
      >
        <capsuleGeometry args={[0.07, 0.2, 4, 8]} />
        <meshStandardMaterial color="#d97706" roughness={0.5} />
      </mesh>
      <mesh
        ref={rightArm}
        position={[0.23, -0.14, 0]}
        rotation={[0, 0, -0.35]}
      >
        <capsuleGeometry args={[0.07, 0.2, 4, 8]} />
        <meshStandardMaterial color="#d97706" roughness={0.5} />
      </mesh>
      <mesh position={[-0.1, -0.42, 0]}>
        <capsuleGeometry args={[0.065, 0.12, 4, 8]} />
        <meshStandardMaterial color="#78350f" roughness={0.75} />
      </mesh>
      <mesh position={[0.1, -0.42, 0]}>
        <capsuleGeometry args={[0.065, 0.12, 4, 8]} />
        <meshStandardMaterial color="#78350f" roughness={0.75} />
      </mesh>
    </group>
  )
}

function Relic({ point }: { point: Point }) {
  const crystal = useRef<Mesh>(null)
  const material = useRef<MeshStandardMaterial>(null)
  const [x, , z] = worldPosition(point)

  useFrame(({ clock }) => {
    if (crystal.current) {
      crystal.current.rotation.y = clock.elapsedTime * 1.4
      crystal.current.position.y = 0.48 + Math.sin(clock.elapsedTime * 3) * 0.09
    }
    if (material.current) {
      material.current.emissiveIntensity =
        0.6 + (Math.sin(clock.elapsedTime * 3) + 1) * 0.4
    }
  })

  return (
    <group position={[x, 0, z]}>
      <pointLight color="#67e8f9" intensity={1} distance={2.4} />
      <mesh ref={crystal} position={[0, 0.48, 0]}>
        <octahedronGeometry args={[0.27, 0]} />
        <meshStandardMaterial
          ref={material}
          color="#67e8f9"
          emissive="#0891b2"
          emissiveIntensity={0.9}
          metalness={0.35}
          roughness={0.2}
        />
      </mesh>
    </group>
  )
}

function SpikeTrap({ point }: { point: Point }) {
  const spikes = useRef<Group>(null)
  const [x, , z] = worldPosition(point)

  useFrame(({ clock }) => {
    if (spikes.current) {
      spikes.current.position.y = 0.06 + Math.max(0, Math.sin(clock.elapsedTime * 2)) * 0.12
    }
  })

  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.015, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 0.06, 6]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.85} />
      </mesh>
      <group ref={spikes} position={[0, 0.06, 0]}>
        {[-0.2, 0, 0.2].map((offset) => (
          <mesh key={offset} position={[offset, 0.19, 0]}>
            <coneGeometry args={[0.1, 0.38, 5]} />
            <meshStandardMaterial
              color="#f87171"
              emissive="#7f1d1d"
              emissiveIntensity={0.4}
              roughness={0.4}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function ExitPortal() {
  const portal = useRef<Mesh>(null)
  const material = useRef<MeshBasicMaterial>(null)
  const [x, , z] = worldPosition(EXIT)

  useFrame(({ clock }) => {
    if (portal.current) portal.current.rotation.z = Math.sin(clock.elapsedTime) * 0.1
    if (material.current) {
      material.current.opacity = 0.55 + (Math.sin(clock.elapsedTime * 2) + 1) * 0.18
    }
  })

  return (
    <group position={[x, 0.72, z]}>
      <pointLight color="#a78bfa" intensity={1.4} distance={3} />
      <mesh ref={portal} scale={[0.8, 1.2, 1]}>
        <torusGeometry args={[0.34, 0.065, 12, 32]} />
        <meshBasicMaterial
          ref={material}
          color="#c4b5fd"
          transparent
          opacity={0.75}
        />
      </mesh>
      <mesh position={[0, 0, -0.08]}>
        <circleGeometry args={[0.3, 24]} />
        <meshBasicMaterial
          color="#7c3aed"
          transparent
          opacity={0.28}
          side={2}
        />
      </mesh>
    </group>
  )
}

function Arena({ game }: { game: GameState }) {
  return (
    <>
      <color attach="background" args={['#100e0b']} />
      <ambientLight intensity={1.1} />
      <directionalLight position={[-5, 10, 7]} intensity={2.4} color="#fde7c0" />
      <pointLight position={[0, 4, 0]} intensity={1.2} color="#f59e0b" distance={12} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.17, 0]}>
        <planeGeometry args={[GRID_SIZE, GRID_SIZE]} />
        <meshStandardMaterial color="#211b14" roughness={0.92} />
      </mesh>
      {MAZE.flatMap((row, z) =>
        [...row].map((tile, x) => {
          const [worldX, , worldZ] = worldPosition({ x, z })
          if (tile === '#') {
            return (
              <mesh key={`${x}-${z}`} position={[worldX, 0.48, worldZ]}>
                <boxGeometry args={[0.98, 1.1, 0.98]} />
                <meshStandardMaterial
                  color={(x + z) % 2 === 0 ? '#575044' : '#484238'}
                  roughness={0.9}
                />
              </mesh>
            )
          }
          return (
            <mesh
              key={`${x}-${z}`}
              position={[worldX, -0.05, worldZ]}
              receiveShadow
            >
              <boxGeometry args={[0.96, 0.12, 0.96]} />
              <meshStandardMaterial
                color={(x + z) % 2 === 0 ? '#40372b' : '#342d24'}
                roughness={0.86}
              />
            </mesh>
          )
        }),
      )}
      {game.relics.map((point) => (
        <Relic key={`${point.x}-${point.z}`} point={point} />
      ))}
      {TRAPS.map((point) => (
        <SpikeTrap key={`${point.x}-${point.z}`} point={point} />
      ))}
      <ExitPortal />
      <Explorer player={game.player} />
    </>
  )
}

function TempleGame() {
  const [game, setGame] = useState(() => createGame())
  const gameRef = useRef(game)

  const startGame = useCallback(() => {
    const nextGame = createGame('playing')
    gameRef.current = nextGame
    setGame(nextGame)
  }, [])

  const move = useCallback((direction: Point) => {
    const current = gameRef.current
    if (current.status !== 'playing') return

    const nextPlayer = {
      x: current.player.x + direction.x,
      z: current.player.z + direction.z,
    }
    if (
      nextPlayer.x < 0 ||
      nextPlayer.x >= GRID_SIZE ||
      nextPlayer.z < 0 ||
      nextPlayer.z >= GRID_SIZE ||
      MAZE[nextPlayer.z][nextPlayer.x] === '#'
    ) {
      return
    }

    const hitTrap = TRAPS.some(
      (trap) => trap.x === nextPlayer.x && trap.z === nextPlayer.z,
    )
    const relics = current.relics.filter(
      (relic) => relic.x !== nextPlayer.x || relic.z !== nextPlayer.z,
    )
    const lives = current.lives - (hitTrap ? 1 : 0)
    const player = hitTrap && lives > 0 ? START : nextPlayer
    const atExit = EXIT.x === nextPlayer.x && EXIT.z === nextPlayer.z
    const status: Status =
      lives === 0
        ? 'over'
        : atExit && relics.length === 0
          ? 'won'
          : current.status
    const nextGame = { ...current, player, relics, lives, status }

    gameRef.current = nextGame
    setGame(nextGame)
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const direction = DIRECTIONS[event.key as keyof typeof DIRECTIONS]
      if (direction && gameRef.current.status === 'playing') {
        event.preventDefault()
        move(direction)
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        gameRef.current.status !== 'playing'
      ) {
        event.preventDefault()
        startGame()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [move, startGame])

  const collected = RELICS.length - game.relics.length
  const remaining = RELICS.length - collected
  const message =
    game.status === 'ready'
      ? 'Hram te čeka'
      : game.status === 'won'
        ? 'Relikvije su tvoje!'
        : 'Avantura je završena'
  const objective =
    game.status === 'won'
      ? 'Uspešno si pronašao izlaz.'
      : remaining === 0
        ? 'Sve relikvije su tvoje — uđi u ljubičasti portal!'
        : `Pronađi još ${remaining} ${remaining === 1 ? 'relikviju' : 'relikvije'}, pa idi do portala.`
  const overlayDescription =
    game.status === 'ready'
      ? 'Sakupi sva 3 kristala, izbegavaj crvene zamke i uđi u ljubičasti portal.'
      : game.status === 'won'
        ? 'Sakupio si sve relikvije i pronašao izlaz iz hrama.'
        : 'Izgubio si sve živote. Pokušaj ponovo i pazi na crvene zamke.'

  return (
    <main className="game-page min-h-screen px-5 py-6 text-foreground sm:px-8 sm:py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col">
        <header className="mb-8 flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Home aria-hidden="true" className="size-4" />
            Početna
          </a>
          <div className="flex items-center gap-2">
            <a
              href="/snake"
              aria-label="Otvori Snake 3D"
              className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Gamepad2 aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Snake 3D</span>
            </a>
            <a
              href="/arkanoid"
              aria-label="Otvori Arkanoid"
              className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <CircleDot aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Arkanoid</span>
            </a>
            <span className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm sm:inline-flex">
              <Compass aria-hidden="true" className="size-4" />
              HRAMSKA EKSPEDICIJA
            </span>
          </div>
        </header>

        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              3D avantura
            </p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Čuvar <span className="text-primary">relikvija</span>
            </h1>
          </div>
          <div className="flex gap-3">
            <div
              aria-live="polite"
              className="min-w-28 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm"
            >
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Relikvije
              </span>
              <span className="flex items-center gap-2 text-lg font-semibold tabular-nums">
                <Gem aria-hidden="true" className="size-4 text-cyan-300" />
                {collected} <span className="text-sm text-cyan-100/40">/ {RELICS.length}</span>
              </span>
            </div>
            <div
              aria-label={`${game.lives} preostala života`}
              className="rounded-2xl border border-border bg-card px-4 py-3 shadow-sm"
            >
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Životi
              </span>
              <span className="flex items-center gap-1">
                {Array.from({ length: 3 }, (_, index) => (
                  <Heart
                    key={index}
                    aria-hidden="true"
                    className={`size-4 ${index < game.lives ? 'fill-rose-400 text-rose-400' : 'text-slate-600'}`}
                  />
                ))}
              </span>
            </div>
          </div>
        </div>

        <section
          aria-label="Cilj igre"
          className="mx-auto mb-4 w-full max-w-[620px] rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Tvoj sledeći cilj
              </p>
              <p aria-live="polite" className="text-sm font-medium leading-6 text-foreground sm:text-base">
                {objective}
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-semibold text-muted-foreground">
              {collected === RELICS.length ? '2. korak' : '1. korak'}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Pronađene relikvije"
            aria-valuemin={0}
            aria-valuemax={RELICS.length}
            aria-valuenow={collected}
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${(collected / RELICS.length) * 100}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[11px] font-medium text-muted-foreground">
            <span className={collected === RELICS.length ? 'text-emerald-300' : ''}>
              1. Sakupi 3 kristala
            </span>
            <span className={collected === RELICS.length ? 'text-amber-200' : ''}>
              2. Uđi u portal
            </span>
          </div>
        </section>

        <div className="relative mx-auto aspect-square w-full max-w-[620px] overflow-hidden rounded-3xl border border-amber-200/20 bg-[#100e0b] shadow-2xl shadow-amber-950/30">
          <Canvas
            camera={{ position: [0, 13, 11], fov: 36 }}
            dpr={[1, 1.5]}
            gl={{ antialias: true, powerPreference: 'low-power' }}
          >
            <Arena game={game} />
          </Canvas>

          {game.status !== 'playing' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#100e0b]/65 p-6 backdrop-blur-[2px]">
              <div className="flex max-w-sm flex-col items-center text-center">
                <span className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-amber-300/20 bg-amber-300/10 text-amber-300">
                  {game.status === 'ready' ? (
                    <Compass aria-hidden="true" className="size-6" />
                  ) : (
                    <RotateCcw aria-hidden="true" className="size-6" />
                  )}
                </span>
                <h2 className="text-2xl font-semibold">{message}</h2>
                <p className="mt-2 text-sm leading-6 text-amber-50/70">
                  {overlayDescription}
                </p>
                {game.status === 'ready' && (
                  <p className="mt-2 text-xs leading-5 text-amber-50/50">
                    Kreći se strelicama ili tasterima W A S D. Na telefonu
                    koristi strelice ispod table.
                  </p>
                )}
                <Button
                  type="button"
                  onClick={startGame}
                  className="mt-6 bg-amber-300 text-stone-950 hover:bg-amber-200"
                >
                  {game.status === 'ready' ? 'Kreni u ekspediciju' : 'Pokušaj ponovo'}
                  <Play aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </div>

        <section
          aria-label="Legenda"
          className="mx-auto mt-5 w-full max-w-[620px]"
        >
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Šta vidiš na tabli
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
              <Compass aria-hidden="true" className="mb-2 size-4 text-amber-300" />
              <p className="text-xs font-semibold">Istraživač</p>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">To si ti — pomeraj ga po hramu.</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
              <Gem aria-hidden="true" className="mb-2 size-4 text-cyan-300" />
              <p className="text-xs font-semibold">Kristal</p>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Pokupi sva 3 pre izlaza.</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
              <TriangleAlert aria-hidden="true" className="mb-2 size-4 text-rose-400" />
              <p className="text-xs font-semibold">Zamka</p>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Crvene bodlje oduzimaju život.</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
              <DoorOpen aria-hidden="true" className="mb-2 size-4 text-violet-300" />
              <p className="text-xs font-semibold">Portal</p>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Ljubičasti izlaz — cilj igre.</p>
            </div>
          </div>
        </section>

        <footer className="mx-auto mt-4 flex w-full max-w-[620px] flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div>
            <h2 className="text-sm font-semibold">Kako se krećeš?</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Tastatura: <span className="text-foreground">strelice</span> ili{' '}
              <span className="text-foreground">W A S D</span>
              <br />
              Telefon: dodirni strelice
            </p>
          </div>
          <div className="grid grid-cols-3 gap-1.5" aria-label="Kontrole kretanja">
            <span />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Gore"
              onClick={() => move(DIRECTIONS.ArrowUp)}
              disabled={game.status !== 'playing'}
              className="size-9 border border-border bg-background text-foreground hover:bg-accent"
            >
              <ArrowUp aria-hidden="true" className="size-4" />
            </Button>
            <span />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Levo"
              onClick={() => move(DIRECTIONS.ArrowLeft)}
              disabled={game.status !== 'playing'}
              className="size-9 border border-border bg-background text-foreground hover:bg-accent"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Dole"
              onClick={() => move(DIRECTIONS.ArrowDown)}
              disabled={game.status !== 'playing'}
              className="size-9 border border-border bg-background text-foreground hover:bg-accent"
            >
              <ArrowDown aria-hidden="true" className="size-4" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Desno"
              onClick={() => move(DIRECTIONS.ArrowRight)}
              disabled={game.status !== 'playing'}
              className="size-9 border border-border bg-background text-foreground hover:bg-accent"
            >
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </footer>
      </div>
    </main>
  )
}

export default TempleGame
