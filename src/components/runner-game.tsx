import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  CircleDot,
  Compass,
  Gamepad2,
  Home,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

const WIDTH = 960
const HEIGHT = 540
const GROUND_Y = 438
const PLAYER_X = 142
const PLAYER_WIDTH = 42
const PLAYER_HEIGHT = 62
const GRAVITY = 2050
const JUMP_POWER = 760

type GameStatus = 'ready' | 'playing' | 'over'
type Obstacle = { x: number; width: number; height: number; kind: 'cactus' | 'rock' }
type Coin = { x: number; y: number; collected: boolean }
type GameModel = {
  playerY: number
  velocityY: number
  distance: number
  speed: number
  nextObstacle: number
  nextCoin: number
  obstacles: Obstacle[]
  coins: Coin[]
  keys: Set<string>
}

function createGame(): GameModel {
  return {
    playerY: GROUND_Y - PLAYER_HEIGHT,
    velocityY: 0,
    distance: 0,
    speed: 380,
    nextObstacle: 590,
    nextCoin: 430,
    obstacles: [],
    coins: [],
    keys: new Set(),
  }
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath()
  context.roundRect(x, y, width, height, radius)
  context.fill()
}

function drawBackground(context: CanvasRenderingContext2D, distance: number) {
  const sky = context.createLinearGradient(0, 0, 0, HEIGHT)
  sky.addColorStop(0, '#f7f9fc')
  sky.addColorStop(0.65, '#e8eef5')
  sky.addColorStop(1, '#dce5ee')
  context.fillStyle = sky
  context.fillRect(0, 0, WIDTH, HEIGHT)

  const glow = context.createRadialGradient(710, 150, 8, 710, 150, 270)
  glow.addColorStop(0, 'rgba(111, 158, 214, 0.2)')
  glow.addColorStop(1, 'rgba(111, 158, 214, 0)')
  context.fillStyle = glow
  context.fillRect(400, 0, 560, 390)

  context.fillStyle = '#ffffff'
  context.globalAlpha = 0.86
  context.beginPath()
  context.arc(710, 148, 42, 0, Math.PI * 2)
  context.fill()
  context.globalAlpha = 1

  for (let layer = 0; layer < 3; layer += 1) {
    const baseY = 315 + layer * 45
    const shift = (distance * (0.08 + layer * 0.1)) % 320
    context.fillStyle = ['#dfe7ef', '#cedae6', '#bdccdc'][layer]
    context.beginPath()
    context.moveTo(0, HEIGHT)
    for (let x = -320; x <= WIDTH + 320; x += 160) {
      const pointX = x - shift
      const peak = baseY - 38 - ((Math.floor((x + 320) / 160) * 29) % 54)
      context.lineTo(pointX, peak)
      context.lineTo(pointX + 80, baseY + 24)
    }
    context.lineTo(WIDTH, HEIGHT)
    context.closePath()
    context.fill()
  }

  context.fillStyle = '#eef2f6'
  context.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y)
  context.fillStyle = '#91a9c1'
  context.fillRect(0, GROUND_Y, WIDTH, 3)
  context.fillStyle = 'rgba(100, 125, 153, 0.16)'
  const groundShift = (distance * 0.8) % 68
  for (let x = -68; x < WIDTH + 68; x += 68) {
    context.fillRect(x - groundShift, GROUND_Y + 18, 30, 2)
    context.fillRect(x - groundShift + 23, GROUND_Y + 35, 18, 2)
  }
}

function drawPlayer(
  context: CanvasRenderingContext2D,
  game: GameModel,
  time: number,
) {
  const running = game.playerY >= GROUND_Y - PLAYER_HEIGHT - 1
  const stride = running ? Math.sin(time * 0.02) * 7 : 0
  const x = PLAYER_X
  const y = game.playerY

  context.fillStyle = 'rgba(31, 45, 61, 0.16)'
  context.beginPath()
  context.ellipse(x + 21, GROUND_Y + 5, running ? 26 : 17, 5, 0, 0, Math.PI * 2)
  context.fill()

  context.fillStyle = '#3478f6'
  context.shadowColor = 'rgba(52, 120, 246, 0.25)'
  context.shadowBlur = 16
  roundedRect(context, x + 7, y + 18, 29, 34, 11)
  context.shadowBlur = 0

  context.fillStyle = '#fbfdff'
  context.beginPath()
  context.arc(x + 22, y + 17, 18, Math.PI, Math.PI * 2)
  context.fill()
  roundedRect(context, x + 5, y + 14, 34, 9, 5)

  context.fillStyle = '#26364a'
  context.beginPath()
  context.arc(x + 28, y + 22, 2.4, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#a9c7f7'
  roundedRect(context, x + 13, y + 36, 16, 5, 2.5)

  context.strokeStyle = '#d7e4f7'
  context.lineWidth = 7
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(x + 12, y + 49)
  context.lineTo(x + 10 - stride, y + 59)
  context.moveTo(x + 30, y + 49)
  context.lineTo(x + 32 + stride, y + 59)
  context.stroke()
  context.strokeStyle = '#3478f6'
  context.lineWidth = 5
  context.beginPath()
  context.moveTo(x + 10 - stride, y + 60)
  context.lineTo(x + 17 - stride, y + 60)
  context.moveTo(x + 32 + stride, y + 60)
  context.lineTo(x + 39 + stride, y + 60)
  context.stroke()
}

function drawObstacle(context: CanvasRenderingContext2D, obstacle: Obstacle) {
  if (obstacle.kind === 'cactus') {
    context.fillStyle = '#8ba3bc'
    context.shadowColor = 'rgba(71, 103, 138, 0.2)'
    context.shadowBlur = 12
    roundedRect(
      context,
      obstacle.x + obstacle.width * 0.34,
      GROUND_Y - obstacle.height,
      obstacle.width * 0.34,
      obstacle.height,
      8,
    )
    roundedRect(
      context,
      obstacle.x,
      GROUND_Y - obstacle.height * 0.67,
      obstacle.width * 0.42,
      10,
      5,
    )
    roundedRect(
      context,
      obstacle.x,
      GROUND_Y - obstacle.height * 0.67 - 13,
      10,
      19,
      5,
    )
    roundedRect(
      context,
      obstacle.x + obstacle.width * 0.55,
      GROUND_Y - obstacle.height * 0.48,
      obstacle.width * 0.4,
      10,
      5,
    )
    roundedRect(
      context,
      obstacle.x + obstacle.width * 0.82,
      GROUND_Y - obstacle.height * 0.48 - 15,
      10,
      21,
      5,
    )
    context.shadowBlur = 0
    return
  }

  context.fillStyle = '#93a3b6'
  context.shadowColor = 'rgba(71, 93, 120, 0.18)'
  context.shadowBlur = 10
  context.beginPath()
  context.moveTo(obstacle.x, GROUND_Y)
  context.lineTo(obstacle.x + 6, GROUND_Y - obstacle.height * 0.58)
  context.lineTo(obstacle.x + obstacle.width * 0.43, GROUND_Y - obstacle.height)
  context.lineTo(obstacle.x + obstacle.width * 0.88, GROUND_Y - obstacle.height * 0.72)
  context.lineTo(obstacle.x + obstacle.width, GROUND_Y)
  context.closePath()
  context.fill()
  context.shadowBlur = 0
}

function drawGame(
  context: CanvasRenderingContext2D,
  game: GameModel,
  time: number,
) {
  drawBackground(context, game.distance)
  game.coins.forEach((coin) => {
    if (coin.collected) return
    const bob = Math.sin(time * 0.006 + coin.x) * 4
    context.fillStyle = 'rgba(207, 151, 48, 0.14)'
    context.beginPath()
    context.arc(coin.x, coin.y + bob, 20, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#e6b95e'
    context.shadowColor = 'rgba(196, 139, 34, 0.35)'
    context.shadowBlur = 16
    context.beginPath()
    context.arc(coin.x, coin.y + bob, 9, 0, Math.PI * 2)
    context.fill()
    context.shadowBlur = 0
    context.fillStyle = '#fff8e7'
    context.fillRect(coin.x - 1, coin.y + bob - 5, 2, 10)
  })
  game.obstacles.forEach((obstacle) => drawObstacle(context, obstacle))
  drawPlayer(context, game, time)
}

function RunnerGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<GameModel>(createGame())
  const statusRef = useRef<GameStatus>('ready')
  const coinCountRef = useRef(0)
  const [status, setStatus] = useState<GameStatus>('ready')
  const [score, setScore] = useState(0)
  const [coins, setCoins] = useState(0)
  const [best, setBest] = useState(() => {
    const saved = Number(localStorage.getItem('runner-best') ?? 0)
    return Number.isFinite(saved) ? saved : 0
  })

  const startGame = useCallback(() => {
    gameRef.current = createGame()
    coinCountRef.current = 0
    setScore(0)
    setCoins(0)
    statusRef.current = 'playing'
    setStatus('playing')
  }, [])

  const jump = useCallback(() => {
    if (statusRef.current === 'ready') {
      startGame()
      return
    }
    if (
      statusRef.current === 'playing' &&
      gameRef.current.playerY >= GROUND_Y - PLAYER_HEIGHT - 1
    ) {
      gameRef.current.velocityY = -JUMP_POWER
    }
  }, [startGame])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) {
      throw new Error('Runner canvas could not be initialized.')
    }

    let frameId = 0
    let previousTime = 0
    let scoreTick = 0

    const resizeCanvas = () => {
      const bounds = canvas.getBoundingClientRect()
      const scale = bounds.width / WIDTH
      const pixelRatio = window.devicePixelRatio || 1
      canvas.width = Math.round(WIDTH * scale * pixelRatio)
      canvas.height = Math.round(HEIGHT * scale * pixelRatio)
      context.setTransform(scale * pixelRatio, 0, 0, scale * pixelRatio, 0, 0)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if ([' ', 'arrowup', 'w'].includes(key)) {
        event.preventDefault()
        if (!event.repeat) jump()
      } else if (key === 'r' && statusRef.current !== 'playing') {
        startGame()
      }
      gameRef.current.keys.add(key)
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      gameRef.current.keys.delete(event.key.toLowerCase())
    }

    const clearKeys = () => gameRef.current.keys.clear()

    const animate = (time: number) => {
      const delta = previousTime
        ? Math.min((time - previousTime) / 1000, 0.035)
        : 0
      previousTime = time
      const game = gameRef.current

      if (statusRef.current === 'playing') {
        game.distance += game.speed * delta
        game.speed = Math.min(690, 380 + game.distance * 0.018)
        game.playerY += game.velocityY * delta
        game.velocityY += GRAVITY * delta
        if (game.playerY >= GROUND_Y - PLAYER_HEIGHT) {
          game.playerY = GROUND_Y - PLAYER_HEIGHT
          game.velocityY = 0
        }

        game.nextObstacle -= game.speed * delta
        if (game.nextObstacle <= 0) {
          const kind = Math.random() > 0.45 ? 'cactus' : 'rock'
          const height = kind === 'cactus' ? 43 + Math.random() * 26 : 28
          const width = kind === 'cactus' ? 36 : 48
          game.obstacles.push({ x: WIDTH + 10, width, height, kind })
          game.nextObstacle = 490 + Math.random() * 310
        }
        game.obstacles.forEach((obstacle) => {
          obstacle.x -= game.speed * delta
        })
        game.obstacles = game.obstacles.filter(
          (obstacle) => obstacle.x + obstacle.width > -10,
        )

        game.nextCoin -= game.speed * delta
        if (game.nextCoin <= 0) {
          game.coins.push({
            x: WIDTH + 20,
            y: GROUND_Y - 95 - Math.random() * 58,
            collected: false,
          })
          game.nextCoin = 360 + Math.random() * 360
        }
        game.coins.forEach((coin) => {
          coin.x -= game.speed * delta
          const playerCenterX = PLAYER_X + PLAYER_WIDTH / 2
          const playerCenterY = game.playerY + PLAYER_HEIGHT / 2
          if (
            !coin.collected &&
            Math.hypot(coin.x - playerCenterX, coin.y - playerCenterY) < 33
          ) {
            coin.collected = true
            coinCountRef.current += 1
            setCoins(coinCountRef.current)
          }
        })
        game.coins = game.coins.filter((coin) => coin.x > -24 && !coin.collected)

        const playerLeft = PLAYER_X + 8
        const playerRight = PLAYER_X + PLAYER_WIDTH - 3
        const playerTop = game.playerY + 7
        const playerBottom = game.playerY + PLAYER_HEIGHT
        const hitObstacle = game.obstacles.some((obstacle) => {
          const obstacleTop = GROUND_Y - obstacle.height
          return (
            playerRight > obstacle.x + 5 &&
            playerLeft < obstacle.x + obstacle.width - 5 &&
            playerTop < GROUND_Y &&
            playerBottom > obstacleTop + 4
          )
        })
        if (hitObstacle) {
          statusRef.current = 'over'
          setStatus('over')
          const finalScore = Math.floor(game.distance / 10) + coinCountRef.current * 25
          setScore(finalScore)
          setBest((currentBest) => {
            const nextBest = Math.max(currentBest, finalScore)
            localStorage.setItem('runner-best', String(nextBest))
            return nextBest
          })
        } else {
          const currentScore =
            Math.floor(game.distance / 10) + coinCountRef.current * 25
          if (time - scoreTick > 100) {
            scoreTick = time
            setScore(currentScore)
          }
        }
      }

      drawGame(context, game, time)
      frameId = window.requestAnimationFrame(animate)
    }

    resizeCanvas()
    frameId = window.requestAnimationFrame(animate)
    window.addEventListener('resize', resizeCanvas)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', clearKeys)
    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resizeCanvas)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', clearKeys)
    }
  }, [jump, startGame])

  const currentScore = Math.floor(score)
  const message =
    status === 'ready'
      ? 'Spreman za trku?'
      : 'Trka je završena!'

  return (
    <main className="min-h-screen bg-[#f5f5f7] px-4 py-5 text-[#1d1d1f] sm:px-8 sm:py-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col">
        <header className="mb-7 flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-[#6e6e73] transition-colors hover:text-[#1d1d1f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
          >
            <Home aria-hidden="true" className="size-4" />
            Početna
          </a>
          <nav aria-label="Ostale igre" className="flex items-center gap-1 sm:gap-3">
            <a href="/snake" className="rounded-lg px-2 py-2 text-sm text-[#6e6e73] hover:text-[#1d1d1f]">
              <Gamepad2 aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Snake 3D</span>
            </a>
            <a href="/adventure" className="rounded-lg px-2 py-2 text-sm text-[#6e6e73] hover:text-[#1d1d1f]">
              <Compass aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Avantura</span>
            </a>
            <a href="/arkanoid" className="rounded-lg px-2 py-2 text-sm text-[#6e6e73] hover:text-[#1d1d1f]">
              <CircleDot aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Arkanoid</span>
            </a>
          </nav>
        </header>

        <section className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#0071e3]">
              Endless runner <span className="size-1 rounded-full bg-[#e6b95e]" />
              Izbegni prepreke
            </p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Wild <span className="text-[#0071e3]">Dash</span>
            </h1>
          </div>
          <div className="flex gap-2 sm:gap-3">
            <div className="min-w-24 rounded-2xl border border-[#d2d2d7] bg-white/80 px-4 py-3 shadow-sm sm:min-w-28 sm:px-5">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#86868b]">Rezultat</span>
              <span aria-live="polite" className="text-2xl font-semibold tabular-nums">{currentScore}</span>
            </div>
            <div className="min-w-20 rounded-2xl border border-[#e7d8b8] bg-white/80 px-4 py-3 shadow-sm sm:min-w-24 sm:px-5">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8d7447]">Novčići</span>
              <span className="text-2xl font-semibold tabular-nums text-[#a87918]">{coins}</span>
            </div>
            <div className="hidden min-w-24 rounded-2xl border border-[#d2d2d7] bg-white/80 px-4 py-3 shadow-sm sm:block sm:px-5">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#86868b]">Rekord</span>
              <span className="text-2xl font-semibold tabular-nums">{best}</span>
            </div>
          </div>
        </section>

        <div
          className="relative mx-auto aspect-[16/9] w-full overflow-hidden rounded-[1.75rem] border border-[#d2d2d7] bg-[#e8eef5] shadow-[0_24px_64px_-32px_rgba(29,29,31,0.28)]"
          onPointerDown={() => {
            if (statusRef.current === 'playing') jump()
          }}
        >
          <canvas
            ref={canvasRef}
            aria-label="Wild Dash trkačka igra"
            className="block size-full touch-none"
          />
          {status !== 'playing' && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/55 p-5 backdrop-blur-[8px]">
              <div className="flex max-w-sm flex-col items-center text-center">
                <span className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-[#0071e3]/15 bg-[#0071e3]/[0.08] text-[#0071e3]">
                  {status === 'ready' ? <Play aria-hidden="true" className="size-6" /> : <Trophy aria-hidden="true" className="size-6" />}
                </span>
                <h2 className="text-2xl font-semibold">{message}</h2>
                <p className="mt-2 text-sm leading-6 text-[#6e6e73]">
                  {status === 'ready'
                    ? 'Trči što dalje, preskači prepreke i pokupi sjajne novčiće.'
                    : `Osvojio/la si ${currentScore} poena i sakupio/la ${coins} novčića.`}
                </p>
                <Button
                  type="button"
                  onClick={startGame}
                  className="mt-6 bg-[#0071e3] text-white shadow-sm hover:bg-[#0077ed]"
                >
                  {status === 'ready' ? 'Započni trku' : 'Igraj ponovo'}
                  {status === 'ready' ? <Play aria-hidden="true" className="size-4" /> : <RotateCcw aria-hidden="true" className="size-4" />}
                </Button>
              </div>
            </div>
          )}
        </div>

        <footer className="mx-auto mt-5 flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d2d2d7] bg-white/80 p-4 shadow-sm">
          <div>
            <h2 className="text-sm font-semibold">Kako se igra?</h2>
            <p className="mt-1 text-xs leading-5 text-[#6e6e73]">
              Pritisni Space, ↑ ili W za skok. Na telefonu dodirni tablu. Skoči ponovo tek kada sletiš.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={jump}
            className="border-[#0071e3]/20 bg-[#0071e3]/[0.06] text-[#0066cc] hover:bg-[#0071e3]/[0.12] hover:text-[#005bb5] sm:hidden"
          >
            <ArrowUp aria-hidden="true" className="size-4" />
            SKOČI
          </Button>
        </footer>
      </div>
    </main>
  )
}

export default RunnerGame
