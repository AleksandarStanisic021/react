import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  Home,
  Play,
  RotateCcw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

const BOARD_SIZE = 16
const TICK_MS = 150

type Point = { x: number; z: number }
type Direction = Point
type GameStatus = 'ready' | 'playing' | 'over' | 'won'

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

function Board({ game }: { game: GameState }) {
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
      {game.snake.map((segment, index) => (
        <mesh
          key={`${segment.x}-${segment.z}`}
          position={[
            segment.x - (BOARD_SIZE - 1) / 2,
            0.2,
            segment.z - (BOARD_SIZE - 1) / 2,
          ]}
          castShadow
        >
          <boxGeometry args={[0.82, 0.42, 0.82]} />
          <meshStandardMaterial
            color={index === 0 ? '#67e8a5' : '#25c982'}
            emissive={index === 0 ? '#1d9b68' : '#0d6345'}
            emissiveIntensity={0.45}
            roughness={0.3}
          />
        </mesh>
      ))}
      {game.food && (
        <mesh
          position={[
            game.food.x - (BOARD_SIZE - 1) / 2,
            0.32,
            game.food.z - (BOARD_SIZE - 1) / 2,
          ]}
        >
          <sphereGeometry args={[0.3, 20, 16]} />
          <meshStandardMaterial
            color="#fb7185"
            emissive="#be123c"
            emissiveIntensity={0.65}
            roughness={0.25}
          />
        </mesh>
      )}
    </>
  )
}

function SnakePage() {
  const [game, setGame] = useState(() => createGame())
  const gameRef = useRef(game)
  const directionRef = useRef(game.direction)

  const startGame = useCallback(() => {
    const nextGame = createGame('playing')
    gameRef.current = nextGame
    directionRef.current = nextGame.direction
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
      const nextGame = advanceGame(gameRef.current, directionRef.current)
      gameRef.current = nextGame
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

  const score = game.snake.length - 3
  const gameMessage =
    game.status === 'ready'
      ? 'Spreman za igru?'
      : game.status === 'won'
        ? 'Svaka čast! Tabla je osvojena.'
        : 'Kraj igre'

  return (
    <main className="min-h-screen bg-[#080f1b] px-5 py-6 text-white sm:px-8 sm:py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col">
        <header className="mb-8 flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Home aria-hidden="true" className="size-4" />
            Početna
          </a>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
            <Gamepad2 aria-hidden="true" className="size-4" />
            THREE.JS ARCADE
          </span>
        </header>

        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Klasična igra, novo izdanje
            </p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Snake <span className="text-emerald-400">3D</span>
            </h1>
          </div>
          <div
            aria-live="polite"
            className="min-w-28 rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-right"
          >
            <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Rezultat
            </span>
            <span className="text-2xl font-semibold tabular-nums">{score}</span>
          </div>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[620px] overflow-hidden rounded-3xl border border-white/10 bg-[#08111f] shadow-2xl shadow-black/40">
          <Canvas
            camera={{ position: [0, 18, 15], fov: 38 }}
            dpr={[1, 1.5]}
            gl={{ antialias: true, powerPreference: 'low-power' }}
          >
            <Board game={game} />
          </Canvas>

          {game.status !== 'playing' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#08111f]/55 p-6 backdrop-blur-[2px]">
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
                  Pojedi svetleće kuglice i izbegavaj ivice i sopstveni rep.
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
