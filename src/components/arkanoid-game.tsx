import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CircleDot,
  Compass,
  Gamepad2,
  Home,
  Play,
  RotateCcw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

const WIDTH = 800
const HEIGHT = 600
const PADDLE_WIDTH = 118
const PADDLE_HEIGHT = 14
const PADDLE_Y = 548
const BALL_RADIUS = 9
const BRICK_COLUMNS = 10
const BRICK_ROWS = 5
const BRICK_WIDTH = 62
const BRICK_HEIGHT = 22
const BRICK_GAP = 8
const BRICK_TOP = 82
const BRICK_LEFT = (WIDTH - BRICK_COLUMNS * BRICK_WIDTH - (BRICK_COLUMNS - 1) * BRICK_GAP) / 2
const BRICK_COLORS = ['#fb7185', '#f97316', '#facc15', '#34d399', '#38bdf8']

type Brick = {
  x: number
  y: number
  alive: boolean
  color: string
}

type GameStatus = 'ready' | 'playing' | 'won' | 'over'

type GameModel = {
  ballX: number
  ballY: number
  ballVX: number
  ballVY: number
  paddleX: number
  bricks: Brick[]
  keys: Set<string>
}

type BrickCollision = {
  brick: Brick
  time: number
  axis: 'horizontal' | 'vertical'
}

function createBricks(): Brick[] {
  return Array.from({ length: BRICK_ROWS * BRICK_COLUMNS }, (_, index) => {
    const column = index % BRICK_COLUMNS
    const row = Math.floor(index / BRICK_COLUMNS)

    return {
      x: BRICK_LEFT + column * (BRICK_WIDTH + BRICK_GAP),
      y: BRICK_TOP + row * (BRICK_HEIGHT + BRICK_GAP),
      alive: true,
      color: BRICK_COLORS[row],
    }
  })
}

function createGame(): GameModel {
  return {
    ballX: WIDTH / 2,
    ballY: PADDLE_Y - BALL_RADIUS - 2,
    ballVX: 210,
    ballVY: -320,
    paddleX: WIDTH / 2,
    bricks: createBricks(),
    keys: new Set(),
  }
}

function findBrickCollision(
  bricks: Brick[],
  startX: number,
  startY: number,
  movementX: number,
  movementY: number,
): BrickCollision | null {
  let nearestCollision: BrickCollision | null = null

  for (const brick of bricks) {
    if (!brick.alive) continue

    const left = brick.x - BALL_RADIUS
    const right = brick.x + BRICK_WIDTH + BALL_RADIUS
    const top = brick.y - BALL_RADIUS
    const bottom = brick.y + BRICK_HEIGHT + BALL_RADIUS
    let entryX = Number.NEGATIVE_INFINITY
    let exitX = Number.POSITIVE_INFINITY
    let entryY = Number.NEGATIVE_INFINITY
    let exitY = Number.POSITIVE_INFINITY

    if (movementX === 0) {
      if (startX < left || startX > right) continue
    } else {
      const firstX = (left - startX) / movementX
      const secondX = (right - startX) / movementX
      entryX = Math.min(firstX, secondX)
      exitX = Math.max(firstX, secondX)
    }

    if (movementY === 0) {
      if (startY < top || startY > bottom) continue
    } else {
      const firstY = (top - startY) / movementY
      const secondY = (bottom - startY) / movementY
      entryY = Math.min(firstY, secondY)
      exitY = Math.max(firstY, secondY)
    }

    const entry = Math.max(entryX, entryY)
    const exit = Math.min(exitX, exitY)
    if (entry > exit || exit < 0 || entry > 1) continue

    const alreadyOverlapping = entry < 0
    let axis: BrickCollision['axis']
    if (alreadyOverlapping) {
      const overlapX = Math.min(startX - left, right - startX)
      const overlapY = Math.min(startY - top, bottom - startY)
      axis = overlapX < overlapY ? 'horizontal' : 'vertical'
    } else {
      axis = entryX > entryY ? 'horizontal' : 'vertical'
    }
    const time = Math.max(entry, 0)

    if (nearestCollision && time >= nearestCollision.time) continue
    nearestCollision = { brick, time, axis }
  }

  return nearestCollision
}

function drawGame(context: CanvasRenderingContext2D, game: GameModel) {
  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT)
  background.addColorStop(0, '#10182d')
  background.addColorStop(1, '#07111f')
  context.fillStyle = background
  context.fillRect(0, 0, WIDTH, HEIGHT)

  context.strokeStyle = 'rgba(148, 163, 184, 0.07)'
  context.lineWidth = 1
  for (let x = 40; x < WIDTH; x += 40) {
    context.beginPath()
    context.moveTo(x, 0)
    context.lineTo(x, HEIGHT)
    context.stroke()
  }
  for (let y = 40; y < HEIGHT; y += 40) {
    context.beginPath()
    context.moveTo(0, y)
    context.lineTo(WIDTH, y)
    context.stroke()
  }

  game.bricks.forEach((brick) => {
    if (!brick.alive) return
    context.fillStyle = brick.color
    context.shadowColor = brick.color
    context.shadowBlur = 14
    context.beginPath()
    context.roundRect(brick.x, brick.y, BRICK_WIDTH, BRICK_HEIGHT, 6)
    context.fill()
    context.shadowBlur = 0
    context.fillStyle = 'rgba(255, 255, 255, 0.25)'
    context.fillRect(brick.x + 7, brick.y + 4, BRICK_WIDTH - 14, 2)
  })

  const paddleGradient = context.createLinearGradient(
    game.paddleX - PADDLE_WIDTH / 2,
    PADDLE_Y,
    game.paddleX + PADDLE_WIDTH / 2,
    PADDLE_Y + PADDLE_HEIGHT,
  )
  paddleGradient.addColorStop(0, '#67e8f9')
  paddleGradient.addColorStop(1, '#818cf8')
  context.fillStyle = paddleGradient
  context.shadowColor = '#38bdf8'
  context.shadowBlur = 20
  context.beginPath()
  context.roundRect(
    game.paddleX - PADDLE_WIDTH / 2,
    PADDLE_Y,
    PADDLE_WIDTH,
    PADDLE_HEIGHT,
    8,
  )
  context.fill()

  context.fillStyle = '#f8fafc'
  context.shadowColor = '#67e8f9'
  context.shadowBlur = 18
  context.beginPath()
  context.arc(game.ballX, game.ballY, BALL_RADIUS, 0, Math.PI * 2)
  context.fill()
  context.shadowBlur = 0
}

function ArkanoidGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<GameModel>(createGame())
  const statusRef = useRef<GameStatus>('ready')
  const controlModeRef = useRef<'keyboard' | 'pointer'>('pointer')
  const livesRef = useRef(3)
  const [status, setStatus] = useState<GameStatus>('ready')
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(3)

  const updateStatus = useCallback((nextStatus: GameStatus) => {
    statusRef.current = nextStatus
    setStatus(nextStatus)
  }, [])

  const startGame = useCallback(() => {
    if (statusRef.current === 'over' || statusRef.current === 'won') {
      gameRef.current = createGame()
      livesRef.current = 3
      setScore(0)
      setLives(3)
    }
    updateStatus('playing')
  }, [updateStatus])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) {
      throw new Error('Arkanoid canvas could not be initialized.')
    }

    let frameId = 0
    let previousTime = 0

    const resizeCanvas = () => {
      const bounds = canvas.getBoundingClientRect()
      const scale = bounds.width / WIDTH
      const pixelRatio = window.devicePixelRatio || 1
      canvas.width = Math.round(WIDTH * scale * pixelRatio)
      canvas.height = Math.round(HEIGHT * scale * pixelRatio)
      context.setTransform(scale * pixelRatio, 0, 0, scale * pixelRatio, 0, 0)
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (controlModeRef.current !== 'pointer') return
      if (event.pointerType === 'mouse' && event.buttons === 0) return
      const bounds = canvas.getBoundingClientRect()
      const pointerX = ((event.clientX - bounds.left) / bounds.width) * WIDTH
      gameRef.current.paddleX = Math.max(
        PADDLE_WIDTH / 2,
        Math.min(WIDTH - PADDLE_WIDTH / 2, pointerX),
      )
    }

    const handlePointerDown = (event: PointerEvent) => {
      controlModeRef.current = 'pointer'
      handlePointerMove(event)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (['arrowleft', 'arrowright', 'a', 'd'].includes(key)) {
        event.preventDefault()
        controlModeRef.current = 'keyboard'
        gameRef.current.keys.add(key)
      } else if (
        (key === 'enter' || key === ' ') &&
        statusRef.current !== 'playing'
      ) {
        event.preventDefault()
        startGame()
      }
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      gameRef.current.keys.delete(event.key.toLowerCase())
    }

    const clearKeys = () => {
      gameRef.current.keys.clear()
    }

    const handleVisibilityChange = () => {
      if (document.hidden) clearKeys()
    }

    const animate = (time: number) => {
      const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.04) : 0
      previousTime = time
      const game = gameRef.current

      if (statusRef.current === 'playing') {
        const paddleSpeed = 520 * delta
        if (game.keys.has('arrowleft') || game.keys.has('a')) {
          game.paddleX -= paddleSpeed
        }
        if (game.keys.has('arrowright') || game.keys.has('d')) {
          game.paddleX += paddleSpeed
        }
        game.paddleX = Math.max(
          PADDLE_WIDTH / 2,
          Math.min(WIDTH - PADDLE_WIDTH / 2, game.paddleX),
        )

        const previousBallX = game.ballX
        const previousBallY = game.ballY
        const movementX = game.ballVX * delta
        const movementY = game.ballVY * delta
        game.ballX += movementX
        game.ballY += movementY

        if (game.ballX - BALL_RADIUS < 0) {
          game.ballX = BALL_RADIUS
          game.ballVX = Math.abs(game.ballVX)
        } else if (game.ballX + BALL_RADIUS > WIDTH) {
          game.ballX = WIDTH - BALL_RADIUS
          game.ballVX = -Math.abs(game.ballVX)
        }
        if (game.ballY - BALL_RADIUS < 0) {
          game.ballY = BALL_RADIUS
          game.ballVY = Math.abs(game.ballVY)
        }

        const paddleLeft = game.paddleX - PADDLE_WIDTH / 2
        if (
          game.ballVY > 0 &&
          game.ballY + BALL_RADIUS >= PADDLE_Y &&
          game.ballY - BALL_RADIUS <= PADDLE_Y + PADDLE_HEIGHT &&
          game.ballX >= paddleLeft - BALL_RADIUS &&
          game.ballX <= paddleLeft + PADDLE_WIDTH + BALL_RADIUS
        ) {
          const hitPosition = (game.ballX - game.paddleX) / (PADDLE_WIDTH / 2)
          const angle = hitPosition * (Math.PI / 3)
          const speed = Math.hypot(game.ballVX, game.ballVY)
          game.ballY = PADDLE_Y - BALL_RADIUS
          game.ballVX = Math.sin(angle) * speed
          game.ballVY = -Math.cos(angle) * speed
        }

        const collision = findBrickCollision(
          game.bricks,
          previousBallX,
          previousBallY,
          movementX,
          movementY,
        )
        if (collision) {
          collision.brick.alive = false
          game.ballX = previousBallX + movementX * collision.time
          game.ballY = previousBallY + movementY * collision.time
          if (collision.axis === 'horizontal') {
            game.ballVX =
              movementX > 0 ? -Math.abs(game.ballVX) : Math.abs(game.ballVX)
          } else {
            game.ballVY =
              movementY > 0 ? -Math.abs(game.ballVY) : Math.abs(game.ballVY)
          }
          setScore((current) => current + 10)
          if (game.bricks.every((brick) => !brick.alive)) {
            updateStatus('won')
          }
        }

        if (game.ballY - BALL_RADIUS > HEIGHT) {
          const nextLives = livesRef.current - 1
          livesRef.current = nextLives
          setLives(nextLives)
          if (nextLives === 0) {
            updateStatus('over')
          } else {
            game.ballX = game.paddleX
            game.ballY = PADDLE_Y - BALL_RADIUS - 2
            game.ballVX = 210
            game.ballVY = -320
          }
        }
      }

      drawGame(context, game)
      frameId = window.requestAnimationFrame(animate)
    }

    resizeCanvas()
    frameId = window.requestAnimationFrame(animate)
    window.addEventListener('resize', resizeCanvas)
    canvas.addEventListener('pointermove', handlePointerMove)
    canvas.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', clearKeys)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resizeCanvas)
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', clearKeys)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [startGame, updateStatus])

  const message =
    status === 'ready'
      ? 'Spreman za Arkanoid?'
      : status === 'won'
        ? 'Svaka čast, pobedio si!'
        : 'Kraj igre'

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
          <nav aria-label="Ostale igre" className="flex items-center gap-1 sm:gap-2">
            <a
              href="/snake"
              aria-label="Otvori Snake 3D"
              className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Gamepad2 aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Snake 3D</span>
            </a>
            <a
              href="/adventure"
              aria-label="Otvori 3D avanturu"
              className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Compass aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Avantura</span>
            </a>
          </nav>
        </header>

        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <CircleDot aria-hidden="true" className="size-4" />
              Arkadna klasika
            </p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Arkanoid <span className="text-primary">DX</span>
            </h1>
          </div>
          <div className="flex gap-3">
            <div
              aria-live="polite"
              className="min-w-28 rounded-2xl border border-border bg-card px-5 py-3 shadow-sm"
            >
              <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Rezultat
              </span>
              <span className="text-2xl font-semibold tabular-nums">{score}</span>
            </div>
            <div
              aria-label={`${lives} preostala života`}
              className="rounded-2xl border border-border bg-card px-5 py-3 shadow-sm"
            >
              <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Životi
              </span>
              <span className="text-2xl font-semibold tabular-nums">{lives}</span>
            </div>
          </div>
        </div>

        <div className="relative mx-auto aspect-[4/3] w-full max-w-[800px] overflow-hidden rounded-3xl border border-border bg-[#0b1220] shadow-xl shadow-black/10">
          <canvas
            ref={canvasRef}
            aria-label="Arkanoid tabla"
            className="block size-full touch-none"
          />
          {status !== 'playing' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#080d19]/65 p-6 backdrop-blur-[2px]">
              <div className="flex max-w-sm flex-col items-center text-center">
                <span className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300">
                  {status === 'ready' ? (
                    <Play aria-hidden="true" className="size-6" />
                  ) : (
                    <RotateCcw aria-hidden="true" className="size-6" />
                  )}
                </span>
                <h2 className="text-2xl font-semibold">{message}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Odbij lopticu i razbij sve cigle. Sačuvaj lopticu da bi
                  pobedio!
                </p>
                <Button
                  type="button"
                  onClick={startGame}
                  className="mt-6 bg-cyan-300 text-slate-950 hover:bg-cyan-200"
                >
                  {status === 'ready' ? 'Započni igru' : 'Igraj ponovo'}
                  {status === 'ready' ? (
                    <Play aria-hidden="true" className="size-4" />
                  ) : (
                    <RotateCcw aria-hidden="true" className="size-4" />
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>

        <footer className="mx-auto mt-5 flex w-full max-w-[800px] flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div>
            <h2 className="text-sm font-semibold">Kako se igra?</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Tastatura: strelice ili A / D. Miš ili dodir: klikni i prevlači
              po tabli.
            </p>
          </div>
          <div className="flex items-center gap-2" aria-hidden="true">
            <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-background text-foreground">
              <ArrowLeft className="size-4" />
            </span>
            <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-background text-foreground">
              <ArrowRight className="size-4" />
            </span>
          </div>
        </footer>
      </div>
    </main>
  )
}

export default ArkanoidGame
