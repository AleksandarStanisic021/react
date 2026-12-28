import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CircleDot,
  Compass,
  Home,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

const BOARD_SIZE = 16
const TICK_MS = 150

type Point = { x: number; z: number }
type Direction = Point
type GameStatus = 'ready' | 'playing' | 'over' | 'won'
type Burst = { id: number; position: Point; kind: 'eat' | 'crash' }

type GameState = {
  snake: Point[]
  food: Point | null
  direction: Direction
  status: GameStatus
}

const directions: Record<string, Direction> = {
  ArrowUp: { x: 0, z: -1 },
  w: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
  s: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 },
  a: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
  d: { x: 1, z: 0 },
}

function createFood(snake: Point[]): Point | null {
  const available: Point[] = []

  for (let x = 0; x < BOARD_SIZE; x += 1) {
    for (let z = 0; z < BOARD_SIZE; z += 1) {
      if (!snake.some((segment) => segment.x === x && segment.z === z)) {
        available.push({ x, z })
      }
    }
  }

  return available.length
    ? available[Math.floor(Math.random() * available.length)]
    : null
}

function createGame(status: GameStatus = 'ready'): GameState {
  const snake = [
    { x: 7, z: 8 },
    { x: 6, z: 8 },
    { x: 5, z: 8 },
  ]

  return {
    snake,
    food: createFood(snake),
    direction: { x: 1, z: 0 },
    status,
  }
}

function advanceGame(game: GameState, direction: Direction): GameState {
  const head = game.snake[0]
  const nextHead = { x: head.x + direction.x, z: head.z + direction.z }
  const eating =
    game.food?.x === nextHead.x && game.food.z === nextHead.z
  const body = eating ? game.snake : game.snake.slice(0, -1)
  const hitWall =
    nextHead.x < 0 ||
    nextHead.x >= BOARD_SIZE ||
    nextHead.z < 0 ||
    nextHead.z >= BOARD_SIZE
  const hitSelf = body.some(
    (segment) => segment.x === nextHead.x && segment.z === nextHead.z,
  )

  if (hitWall || hitSelf) return { ...game, status: 'over' }

  const snake = [nextHead, ...body]
  const food = eating ? createFood(snake) : game.food

  return {
    ...game,
    snake,
    food,
    direction,
    status: eating && food === null ? 'won' : game.status,
  }
}

function SnakeSegment({
  segment,
  index,
}: {
  segment: Point
  index: number
}) {
  const mesh = useRef<Mesh>(null)
  const material = useRef<MeshStandardMaterial>(null)

  useFrame(({ clock }) => {
    const pulse = Math.sin(clock.elapsedTime * 4 - index * 0.35)
    if (mesh.current) {
      mesh.current.scale.set(1, 0.92 + (pulse + 1) * 0.055, 1)
    }
    if (material.current) {
      material.current.emissiveIntensity =
        (index === 0 ? 0.8 : 0.3) + (pulse + 1) * 0.18
    }
  })

  return (
    <mesh
      ref={mesh}
      position={[
        segment.x - (BOARD_SIZE - 1) / 2,
        0.2,
        segment.z - (BOARD_SIZE - 1) / 2,
      ]}
      castShadow
    >
      <boxGeometry args={[0.82, 0.42, 0.82]} />
      <meshStandardMaterial
        ref={material}
        color={index === 0 ? '#8bffc2' : '#25c982'}
        emissive={index === 0 ? '#1d9b68' : '#0d6345'}
        emissiveIntensity={0.45}
        roughness={0.3}
      />
    </mesh>
  )
}

function AlienPickup({ food }: { food: Point }) {
  const alien = useRef<Group>(null)
  const leftArm = useRef<Mesh>(null)
  const rightArm = useRef<Mesh>(null)
  const antenna = useRef<Group>(null)
  const leftEye = useRef<Mesh>(null)
  const rightEye = useRef<Mesh>(null)
  const ring = useRef<Mesh>(null)

  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime
    if (alien.current) {
      alien.current.position.y = 0.92 + Math.sin(time * 3.5) * 0.12
      alien.current.rotation.y = Math.sin(time * 1.4) * 0.24
    }
    if (leftArm.current) {
      leftArm.current.rotation.z = 0.8 + Math.sin(time * 5) * 0.22
    }
    if (rightArm.current) {
      rightArm.current.rotation.z = -0.8 + Math.cos(time * 5) * 0.22
    }
    if (antenna.current) {
      antenna.current.rotation.z = Math.sin(time * 3) * 0.16
    }
    if (ring.current) ring.current.rotation.z += delta * 0.8

    const blink = Math.sin(time * 2.6) > 0.97 ? 0.12 : 1
    if (leftEye.current) leftEye.current.scale.y = blink
    if (rightEye.current) rightEye.current.scale.y = blink
  })

  return (
    <group
      position={[
        food.x - (BOARD_SIZE - 1) / 2,
        0,
        food.z - (BOARD_SIZE - 1) / 2,
      ]}
    >
      <pointLight color="#a78bfa" intensity={2.2} distance={3} />
      <mesh
        ref={ring}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.13, 0]}
      >
        <torusGeometry args={[0.42, 0.018, 8, 32]} />
        <meshBasicMaterial color="#c4b5fd" transparent opacity={0.8} />
      </mesh>
      <group ref={alien} position={[0, 0.92, 0]}>
        <mesh position={[0, -0.65, 0]}>
          <capsuleGeometry args={[0.12, 0.19, 4, 8]} />
          <meshStandardMaterial color="#a78bfa" roughness={0.36} />
        </mesh>
        <mesh position={[0, -0.24, 0]}>
          <capsuleGeometry args={[0.15, 0.22, 4, 8]} />
          <meshStandardMaterial
            color="#7c3aed"
            emissive="#4c1d95"
            emissiveIntensity={0.35}
            roughness={0.4}
          />
        </mesh>
        <group ref={antenna} position={[0, 0.32, 0]}>
          <mesh position={[0, 0.11, 0]}>
            <cylinderGeometry args={[0.018, 0.028, 0.2, 8]} />
            <meshStandardMaterial color="#c4b5fd" />
          </mesh>
          <mesh position={[0, 0.23, 0]}>
            <sphereGeometry args={[0.075, 12, 12]} />
            <meshStandardMaterial
              color="#fbbf24"
              emissive="#f59e0b"
              emissiveIntensity={1.3}
            />
          </mesh>
        </group>
        <mesh position={[0, 0.08, 0]}>
          <sphereGeometry args={[0.36, 24, 20]} />
          <meshStandardMaterial
            color="#a3e635"
            emissive="#4d7c0f"
            emissiveIntensity={0.35}
            roughness={0.3}
          />
        </mesh>
        <mesh ref={leftEye} position={[-0.145, 0.1, 0.29]} scale={[0.82, 1, 0.5]}>
          <sphereGeometry args={[0.12, 16, 12]} />
          <meshStandardMaterial
            color="#101827"
            emissive="#38bdf8"
            emissiveIntensity={0.5}
            roughness={0.18}
          />
        </mesh>
        <mesh ref={rightEye} position={[0.145, 0.1, 0.29]} scale={[0.82, 1, 0.5]}>
          <sphereGeometry args={[0.12, 16, 12]} />
          <meshStandardMaterial
            color="#101827"
            emissive="#38bdf8"
            emissiveIntensity={0.5}
            roughness={0.18}
          />
        </mesh>
        <mesh position={[-0.185, -0.045, 0.265]} scale={[1, 0.55, 0.3]}>
          <sphereGeometry args={[0.07, 12, 10]} />
          <meshBasicMaterial color="#fb7185" transparent opacity={0.8} />
        </mesh>
        <mesh position={[0.185, -0.045, 0.265]} scale={[1, 0.55, 0.3]}>
          <sphereGeometry args={[0.07, 12, 10]} />
          <meshBasicMaterial color="#fb7185" transparent opacity={0.8} />
        </mesh>
        <mesh position={[0, -0.075, 0.285]} scale={[1, 0.55, 0.35]}>
          <sphereGeometry args={[0.045, 12, 10]} />
          <meshBasicMaterial color="#365314" />
        </mesh>
        <mesh
          ref={leftArm}
          position={[-0.25, -0.22, 0]}
          rotation={[0, 0, 0.8]}
        >
          <capsuleGeometry args={[0.055, 0.22, 4, 8]} />
          <meshStandardMaterial color="#a3e635" roughness={0.35} />
        </mesh>
        <mesh
          ref={rightArm}
          position={[0.25, -0.22, 0]}
          rotation={[0, 0, -0.8]}
        >
          <capsuleGeometry args={[0.055, 0.22, 4, 8]} />
          <meshStandardMaterial color="#a3e635" roughness={0.35} />
        </mesh>
      </group>
    </group>
  )
}

function BurstEffect({
  burst,
  onComplete,
}: {
  burst: Burst
  onComplete: (id: number) => void
}) {
  const group = useRef<Group>(null)
  const ring = useRef<Mesh>(null)
  const ringMaterial = useRef<MeshBasicMaterial>(null)
  const materials = useRef<(MeshStandardMaterial | null)[]>([])
  const age = useRef(0)
  const completed = useRef(false)
  const particles = useMemo(
    () =>
      Array.from(
        { length: burst.kind === 'crash' ? 32 : 18 },
        (_, index) => {
        const seed = (burst.id + 1) * 127 + (index + 1) * 311
        const random = (offset: number) => {
          const value = Math.sin(seed + offset) * 10_000
          return value - Math.floor(value)
        }
        const angle = random(1) * Math.PI * 2
        const speed = 1.2 + random(2) * 3.2
        return {
          velocity: {
            x: Math.cos(angle) * speed,
            y: 1 + random(3) * 3,
            z: Math.sin(angle) * speed,
          },
          size: 0.055 + random(4) * 0.09,
        }
        },
      ),
    [burst.id, burst.kind],
  )
  const color = burst.kind === 'crash' ? '#fb7185' : '#fcd34d'
  const duration = burst.kind === 'crash' ? 1.15 : 0.8

  useFrame((_, delta) => {
    age.current += delta
    const progress = Math.min(age.current / duration, 1)

    particles.forEach((particle, index) => {
      const mesh = group.current?.children[index] as Mesh | undefined
      if (!mesh) return
      const time = age.current
      mesh.position.set(
        particle.velocity.x * time,
        particle.velocity.y * time - 2.4 * time * time,
        particle.velocity.z * time,
      )
      mesh.scale.setScalar(particle.size * (1 - progress))
      const material = materials.current[index]
      if (material) material.opacity = 1 - progress
    })
    if (ring.current) {
      ring.current.scale.setScalar(0.4 + progress * 4)
    }
    if (ringMaterial.current) ringMaterial.current.opacity = 0.8 * (1 - progress)

    if (age.current >= duration && !completed.current) {
      completed.current = true
      onComplete(burst.id)
    }
  })

  return (
    <group
      ref={group}
      position={[
        burst.position.x - (BOARD_SIZE - 1) / 2,
        0.35,
        burst.position.z - (BOARD_SIZE - 1) / 2,
      ]}
    >
      {particles.map((_, index) => (
        <mesh key={index}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshStandardMaterial
            ref={(instance) => {
              materials.current[index] = instance
            }}
            color={color}
            emissive={color}
            emissiveIntensity={1.5}
            transparent
            opacity={1}
            depthWrite={false}
          />
        </mesh>
      ))}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.2, 0.035, 8, 32]} />
        <meshBasicMaterial
          ref={ringMaterial}
          color={color}
          transparent
          opacity={0.8}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

function Snowfall() {
  const flakes = useRef<Group>(null)
  const snow = useMemo(
    () =>
      Array.from({ length: 42 }, (_, index) => ({
        x: ((index * 37) % 148) / 10 - 7.4,
        y: 0.7 + ((index * 29) % 48) / 10,
        z: ((index * 53) % 148) / 10 - 7.4,
        size: 0.025 + (index % 4) * 0.009,
        speed: 0.45 + (index % 5) * 0.13,
      })),
    [],
  )

  useFrame(({ clock }, delta) => {
    flakes.current?.children.forEach((child, index) => {
      const flake = child as Mesh
      flake.position.y -= delta * snow[index].speed
      flake.position.x +=
        Math.sin(clock.elapsedTime * 0.8 + index) * delta * 0.08
      if (flake.position.y < 0.4) {
        flake.position.y = 5.5 + (index % 4) * 0.15
        flake.position.x = snow[index].x
      }
    })
  })

  return (
    <group ref={flakes}>
      {snow.map((flake, index) => (
        <mesh
          key={index}
          position={[flake.x, flake.y, flake.z]}
          scale={flake.size}
        >
          <sphereGeometry args={[1, 6, 6]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.75} />
        </mesh>
      ))}
    </group>
  )
}

function FestiveBulb({
  position,
  color,
  phase,
}: {
  position: [number, number, number]
  color: string
  phase: number
}) {
  const bulb = useRef<Mesh>(null)
  const material = useRef<MeshStandardMaterial>(null)

  useFrame(({ clock }) => {
    const twinkle = (Math.sin(clock.elapsedTime * 3 + phase) + 1) / 2
    if (bulb.current) bulb.current.scale.setScalar(0.8 + twinkle * 0.3)
    if (material.current) material.current.emissiveIntensity = 0.4 + twinkle * 1.8
  })

  return (
    <mesh ref={bulb} position={position}>
      <sphereGeometry args={[0.09, 10, 10]} />
      <meshStandardMaterial
        ref={material}
        color={color}
        emissive={color}
        emissiveIntensity={1}
        roughness={0.25}
      />
    </mesh>
  )
}

function FestiveLights() {
  const bulbs = useMemo(() => {
    const colors = ['#ef4444', '#fbbf24', '#22c55e', '#38bdf8']

    return Array.from({ length: 36 }, (_, index) => {
      const side = Math.floor(index / 9)
      const along = (index % 9) * 1.8 - 7.2
      const position: [number, number, number] =
        side === 0
          ? [along, 0.14, -7.75]
          : side === 1
            ? [7.75, 0.14, along]
            : side === 2
              ? [-along, 0.14, 7.75]
              : [-7.75, 0.14, -along]

      return { position, color: colors[index % colors.length], phase: index * 0.7 }
    })
  }, [])

  return bulbs.map((bulb, index) => (
    <FestiveBulb key={index} {...bulb} />
  ))
}

function Board({
  game,
  bursts,
  onBurstComplete,
}: {
  game: GameState
  bursts: Burst[]
  onBurstComplete: (id: number) => void
}) {
  return (
    <>
      <color attach="background" args={['#08111f']} />
      <ambientLight intensity={1.6} />
      <directionalLight position={[4, 10, 5]} intensity={3} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]}>
        <planeGeometry args={[BOARD_SIZE, BOARD_SIZE]} />
        <meshStandardMaterial color="#101d30" roughness={0.8} />
      </mesh>
      <gridHelper
        args={[BOARD_SIZE, BOARD_SIZE, '#24506a', '#1a3047']}
        position={[0, -0.1, 0]}
      />
      <Snowfall />
      <FestiveLights />
      {game.snake.map((segment, index) => (
        <SnakeSegment
          key={`${segment.x}-${segment.z}`}
          segment={segment}
          index={index}
        />
      ))}
      {game.food && <AlienPickup food={game.food} />}
      {bursts.map((burst) => (
        <BurstEffect
          key={burst.id}
          burst={burst}
          onComplete={onBurstComplete}
        />
      ))}
    </>
  )
}

function SnakePage() {
  const [game, setGame] = useState(() => createGame())
  const [bursts, setBursts] = useState<Burst[]>([])
  const gameRef = useRef(game)
  const directionRef = useRef(game.direction)
  const nextBurstId = useRef(0)

  const startGame = useCallback(() => {
    const nextGame = createGame('playing')
    gameRef.current = nextGame
    directionRef.current = nextGame.direction
    setBursts([])
    setGame(nextGame)
  }, [])

  const changeDirection = useCallback((nextDirection: Direction) => {
    const currentDirection = directionRef.current
    if (
      (nextDirection.x + currentDirection.x === 0 &&
        nextDirection.z + currentDirection.z === 0) ||
      (nextDirection.x + gameRef.current.direction.x === 0 &&
        nextDirection.z + gameRef.current.direction.z === 0)
    ) {
      return
    }
    directionRef.current = nextDirection
  }, [])

  useEffect(() => {
    if (game.status !== 'playing') return

    const interval = window.setInterval(() => {
      const previousGame = gameRef.current
      const nextGame = advanceGame(previousGame, directionRef.current)
      gameRef.current = nextGame
      const burst =
        nextGame.status === 'over' && previousGame.status !== 'over'
          ? { position: previousGame.snake[0], kind: 'crash' as const }
          : nextGame.snake.length > previousGame.snake.length &&
              previousGame.food
            ? { position: previousGame.food, kind: 'eat' as const }
            : null
      if (burst) {
        const id = nextBurstId.current
        nextBurstId.current += 1
        setBursts((current) => [...current, { ...burst, id }])
      }
      setGame(nextGame)
    }, TICK_MS)

    return () => window.clearInterval(interval)
  }, [game.status])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const nextDirection = directions[event.key]
      if (nextDirection && gameRef.current.status === 'playing') {
        event.preventDefault()
        changeDirection(nextDirection)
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
  }, [changeDirection, startGame])

  const removeBurst = useCallback((id: number) => {
    setBursts((current) => current.filter((burst) => burst.id !== id))
  }, [])

  const score = game.snake.length - 3
  const gameMessage =
    game.status === 'ready'
      ? 'Spreman za igru?'
      : game.status === 'won'
        ? 'Svaka čast! Tabla je osvojena.'
        : 'Kraj igre'

  return (
    <main
      className="min-h-screen px-5 py-6 text-white sm:px-8 sm:py-10"
      style={{
        background:
          'radial-gradient(ellipse at 12% 0%, rgba(34, 197, 94, 0.1), transparent 36%), radial-gradient(ellipse at 88% 8%, rgba(239, 68, 68, 0.1), transparent 34%), #080f1b',
      }}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col">
        <header className="mb-8 flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Home aria-hidden="true" className="size-4" />
            Početna
          </a>
          <div className="flex items-center gap-2">
            <a
              href="/adventure"
              aria-label="Otvori 3D avanturu"
              className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Compass aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Čuvar relikvija</span>
            </a>
            <a
              href="/arkanoid"
              aria-label="Otvori Arkanoid"
              className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <CircleDot aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Arkanoid</span>
            </a>
            <span className="hidden items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1.5 text-xs font-medium text-amber-200 sm:inline-flex">
              <Snowflake aria-hidden="true" className="size-4" />
              PRAZNIČNA EDICIJA · 2027
            </span>
          </div>
        </header>

        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
              <Sparkles aria-hidden="true" className="size-4" />
              Novogodišnje izdanje
            </p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Snake <span className="text-emerald-300">3D</span>
            </h1>
          </div>
          <div
            aria-live="polite"
            className="min-w-28 rounded-2xl border border-amber-200/15 bg-white/5 px-5 py-3 text-right"
          >
            <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Rezultat
            </span>
            <span className="text-2xl font-semibold tabular-nums">{score}</span>
          </div>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[620px] overflow-hidden rounded-3xl border border-emerald-300/20 bg-[#08111f] shadow-2xl shadow-emerald-950/40">
          <Canvas
            camera={{ position: [0, 18, 15], fov: 38 }}
            dpr={[1, 1.5]}
            gl={{ antialias: true, powerPreference: 'low-power' }}
          >
            <Board
              game={game}
              bursts={bursts}
              onBurstComplete={removeBurst}
            />
          </Canvas>

          {game.status !== 'playing' && (
            <div
              className={`absolute inset-0 flex items-center justify-center p-6 backdrop-blur-[2px] ${
                game.status === 'over'
                  ? 'bg-[#08111f]/30'
                  : 'bg-[#08111f]/55'
              }`}
            >
              <div className="flex max-w-sm flex-col items-center text-center">
                <span className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-emerald-300/20 bg-emerald-300/10 text-emerald-300">
                  {game.status === 'ready' ? (
                    <Play aria-hidden="true" className="size-6" />
                  ) : (
                    <RotateCcw aria-hidden="true" className="size-6" />
                  )}
                </span>
                <h2 className="text-2xl font-semibold">{gameMessage}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Uhvatite vanzemaljce i izbegavajte ivice i sopstveni rep.
                </p>
                <Button
                  type="button"
                  onClick={startGame}
                  className="mt-6 bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                >
                  {game.status === 'ready' ? 'Započni igru' : 'Igraj ponovo'}
                  {game.status === 'ready' ? (
                    <Play aria-hidden="true" className="size-4" />
                  ) : (
                    <RotateCcw aria-hidden="true" className="size-4" />
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>

        <footer className="mx-auto mt-6 flex w-full max-w-[620px] flex-wrap items-center justify-between gap-5">
          <p className="text-sm text-slate-400">
            Koristi <span className="text-slate-200">strelice</span> ili{' '}
            <span className="text-slate-200">W A S D</span> za kretanje
          </p>
          <div className="grid grid-cols-3 gap-1.5" aria-label="Kontrole igre">
            <span />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Gore"
              onClick={() => changeDirection(directions.ArrowUp)}
              disabled={game.status !== 'playing'}
              className="size-9 bg-white/10 text-white hover:bg-white/20"
            >
              <ArrowUp aria-hidden="true" className="size-4" />
            </Button>
            <span />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Levo"
              onClick={() => changeDirection(directions.ArrowLeft)}
              disabled={game.status !== 'playing'}
              className="size-9 bg-white/10 text-white hover:bg-white/20"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Dole"
              onClick={() => changeDirection(directions.ArrowDown)}
              disabled={game.status !== 'playing'}
              className="size-9 bg-white/10 text-white hover:bg-white/20"
            >
              <ArrowDown aria-hidden="true" className="size-4" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Desno"
              onClick={() => changeDirection(directions.ArrowRight)}
              disabled={game.status !== 'playing'}
              className="size-9 bg-white/10 text-white hover:bg-white/20"
            >
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </footer>
      </div>
    </main>
  )
}

export default SnakePage
