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
const PIXEL_SCALE = 4
const GROUND_Y = 438
const PLAYER_X = 112
const PLAYER_WIDTH = 90
const PLAYER_HEIGHT = 112
const GRAVITY = 2050
const JUMP_POWER = 760

type GameStatus = 'ready' | 'playing' | 'over'
type Obstacle = { x: number; width: number; height: number; kind: 'cactus' | 'rock' }
type Coin = { x: number; y: number; collected: boolean }
type GameModel = {
  playerY: number
  velocityY: number
  landing: number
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
    landing: 0,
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
  sky.addColorStop(0, '#66c9ff')
  sky.addColorStop(0.65, '#a9e3ff')
  sky.addColorStop(1, '#e9f8ff')
  context.fillStyle = sky
  context.fillRect(0, 0, WIDTH, HEIGHT)

  const glow = context.createRadialGradient(710, 150, 8, 710, 150, 270)
  glow.addColorStop(0, 'rgba(255, 213, 52, 0.44)')
  glow.addColorStop(1, 'rgba(255, 213, 52, 0)')
  context.fillStyle = glow
  context.fillRect(400, 0, 560, 390)

  context.fillStyle = '#ffd52e'
  context.globalAlpha = 0.98
  context.beginPath()
  context.arc(710, 148, 42, 0, Math.PI * 2)
  context.fill()
  context.globalAlpha = 1

  for (let layer = 0; layer < 3; layer += 1) {
    const baseY = 315 + layer * 45
    const shift = (distance * (0.08 + layer * 0.1)) % 320
    context.fillStyle = ['#9bd8f5', '#5ca9e8', '#39ad55'][layer]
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

  context.fillStyle = '#ffd84a'
  context.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y)
  context.fillStyle = '#2fac4f'
  context.fillRect(0, GROUND_Y, WIDTH, 5)
  context.fillStyle = '#e60012'
  context.fillRect(0, GROUND_Y + 5, WIDTH, 2)
  context.fillStyle = 'rgba(0, 86, 190, 0.22)'
  const groundShift = (distance * 0.8) % 68
  for (let x = -68; x < WIDTH + 68; x += 68) {
    context.fillRect(x - groundShift, GROUND_Y + 18, 30, 2)
    context.fillRect(x - groundShift + 23, GROUND_Y + 35, 18, 2)
  }
}

function drawPlayer(
  context: CanvasRenderingContext2D,
  game: GameModel,
) {
  const grounded = game.playerY >= GROUND_Y - PLAYER_HEIGHT - 1
  const airborne = !grounded
  const phase = game.distance / 22
  const leftStep = Math.sin(phase)
  const rightStep = Math.sin(phase + Math.PI)
  const leftLift = airborne ? 12 : Math.max(0, leftStep) * 10
  const rightLift = airborne ? 9 : Math.max(0, rightStep) * 10
  const leftArmSwing = airborne ? -9 : leftStep * 9
  const rightArmSwing = airborne ? 9 : rightStep * 9
  const x = PLAYER_X
  const y = game.playerY + (grounded ? Math.abs(Math.sin(phase * 2)) * 1.5 : 0)

  context.fillStyle = 'rgba(28, 54, 91, 0.2)'
  context.beginPath()
  context.ellipse(
    x + 45,
    GROUND_Y + 5,
    grounded ? 42 : 25,
    6,
    0,
    0,
    Math.PI * 2,
  )
  context.fill()

  const riseStretch =
    airborne && game.velocityY < 0
      ? Math.min(-game.velocityY / JUMP_POWER, 1) * 0.1
      : 0
  context.save()
  context.translate(x + 45, y + PLAYER_HEIGHT)
  context.rotate(
    airborne ? (game.velocityY < 0 ? -0.08 : 0.08) : Math.sin(phase) * 0.02,
  )
  context.scale(1 + game.landing * 0.1, 1 + riseStretch - game.landing * 0.18)
  context.translate(-(x + 45), -(y + PLAYER_HEIGHT))

  context.fillStyle = '#f2a274'
  context.strokeStyle = '#f2a274'
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.lineWidth = 16
  context.beginPath()
  context.moveTo(x + 23, y + 38)
  context.lineTo(
    x + 14 + leftArmSwing * 0.45,
    airborne ? y + 28 : y + 49 + Math.cos(phase) * 4,
  )
  context.lineTo(
    x + 20 + leftArmSwing,
    airborne ? y + 15 : y + 65 + Math.sin(phase) * 4,
  )
  context.moveTo(x + 67, y + 38)
  context.lineTo(
    x + 76 + rightArmSwing * 0.45,
    airborne ? y + 28 : y + 49 + Math.cos(phase + Math.PI) * 4,
  )
  context.lineTo(
    x + 70 + rightArmSwing,
    airborne ? y + 15 : y + 65 + Math.sin(phase + Math.PI) * 4,
  )
  context.stroke()

  context.fillStyle = '#e60012'
  context.shadowColor = 'rgba(170, 0, 14, 0.24)'
  context.shadowBlur = 12
  context.beginPath()
  context.moveTo(x + 19, y + 38)
  context.quadraticCurveTo(x + 21, y + 31, x + 30, y + 33)
  context.lineTo(x + 59, y + 33)
  context.quadraticCurveTo(x + 69, y + 33, x + 71, y + 41)
  context.lineTo(x + 63, y + 75)
  context.quadraticCurveTo(x + 45, y + 82, x + 27, y + 75)
  context.closePath()
  context.fill()
  context.shadowBlur = 0

  context.fillStyle = '#f2a274'
  context.beginPath()
  context.ellipse(x + 15, y + 48, 11, 13, -0.15, 0, Math.PI * 2)
  context.ellipse(x + 75, y + 48, 11, 13, 0.15, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = 'rgba(255, 220, 190, 0.75)'
  context.beginPath()
  context.ellipse(x + 12, y + 44, 3, 6, -0.3, 0, Math.PI * 2)
  context.ellipse(x + 78, y + 44, 3, 6, 0.3, 0, Math.PI * 2)
  context.fill()

  context.fillStyle = 'rgba(255, 255, 255, 0.65)'
  context.beginPath()
  context.moveTo(x + 28, y + 43)
  context.quadraticCurveTo(x + 45, y + 38, x + 62, y + 43)
  context.strokeStyle = context.fillStyle
  context.lineWidth = 3
  context.stroke()
  context.beginPath()
  context.moveTo(x + 45, y + 46)
  context.lineTo(x + 45, y + 69)
  context.stroke()

  context.fillStyle = '#1769d2'
  roundedRect(context, x + 28, y + 72, 34, 15, 4)
  context.fillStyle = '#ffd52e'
  roundedRect(context, x + 30, y + 72, 30, 4, 2)

  context.fillStyle = '#f2a274'
  context.fillRect(x + 39, y + 26, 13, 11)
  context.beginPath()
  context.arc(x + 46, y + 17, 12, 0, Math.PI * 2)
  context.fill()

  context.fillStyle = '#3a211c'
  context.beginPath()
  context.moveTo(x + 34, y + 18)
  context.quadraticCurveTo(x + 32, y + 4, x + 46, y + 4)
  context.quadraticCurveTo(x + 59, y + 4, x + 60, y + 16)
  context.lineTo(x + 53, y + 12)
  context.lineTo(x + 47, y + 14)
  context.lineTo(x + 40, y + 11)
  context.closePath()
  context.fill()
  context.fillStyle = '#33211d'
  context.beginPath()
  context.arc(x + 52, y + 18, 2, 0, Math.PI * 2)
  context.fill()

  context.fillStyle = '#f2a274'
  context.strokeStyle = '#f2a274'
  context.lineWidth = 13
  context.lineCap = 'round'
  context.beginPath()
  const leftKneeX = x + 36 + (airborne ? -7 : leftStep * 7)
  const rightKneeX = x + 54 + (airborne ? 7 : rightStep * 7)
  const leftAnkleX = x + 35 + (airborne ? -12 : leftStep * 12)
  const rightAnkleX = x + 55 + (airborne ? 12 : rightStep * 12)
  const leftAnkleY = y + 107 - leftLift
  const rightAnkleY = y + 107 - rightLift
  context.moveTo(x + 37, y + 83)
  context.lineTo(leftKneeX, y + 94 - leftLift * 0.4)
  context.lineTo(leftAnkleX, leftAnkleY)
  context.moveTo(x + 53, y + 83)
  context.lineTo(rightKneeX, y + 94 - rightLift * 0.4)
  context.lineTo(rightAnkleX, rightAnkleY)
  context.stroke()

  context.fillStyle = '#1769d2'
  roundedRect(context, x + 29, y + 78, 16, 11, 3)
  roundedRect(context, x + 46, y + 78, 16, 11, 3)

  context.strokeStyle = '#e60012'
  context.lineWidth = 8
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(leftAnkleX - 7, leftAnkleY + 2)
  context.lineTo(leftAnkleX + 6, leftAnkleY + 2)
  context.moveTo(rightAnkleX - 6, rightAnkleY + 2)
  context.lineTo(rightAnkleX + 7, rightAnkleY + 2)
  context.stroke()

  context.fillStyle = '#ffd52e'
  context.beginPath()
  context.arc(x + 18 + leftArmSwing, airborne ? y + 15 : y + 65 + Math.sin(phase) * 4, 7, 0, Math.PI * 2)
  context.arc(x + 70 + rightArmSwing, airborne ? y + 15 : y + 65 + Math.sin(phase + Math.PI) * 4, 7, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

function drawObstacle(context: CanvasRenderingContext2D, obstacle: Obstacle) {
  if (obstacle.kind === 'cactus') {
    context.fillStyle = '#1769d2'
    context.shadowColor = 'rgba(0, 76, 184, 0.24)'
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

  context.fillStyle = '#e60012'
  context.shadowColor = 'rgba(150, 0, 17, 0.2)'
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
    context.fillStyle = 'rgba(255, 213, 46, 0.28)'
    context.beginPath()
    context.arc(coin.x, coin.y + bob, 20, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#ffd52e'
    context.shadowColor = 'rgba(215, 153, 0, 0.42)'
    context.shadowBlur = 16
    context.beginPath()
    context.arc(coin.x, coin.y + bob, 9, 0, Math.PI * 2)
    context.fill()
    context.shadowBlur = 0
    context.fillStyle = '#fff9d8'
    context.fillRect(coin.x - 1, coin.y + bob - 5, 2, 10)
  })
  game.obstacles.forEach((obstacle) => drawObstacle(context, obstacle))
  drawPlayer(context, game)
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
      gameRef.current.landing = 0
    }
  }, [startGame])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) {
      throw new Error('Runner canvas could not be initialized.')
    }

    const pixelCanvas = document.createElement('canvas')
    pixelCanvas.width = WIDTH / PIXEL_SCALE
    pixelCanvas.height = HEIGHT / PIXEL_SCALE
    const pixelContext = pixelCanvas.getContext('2d')
    if (!pixelContext) {
      throw new Error('Runner pixel-art canvas could not be initialized.')
    }
    pixelContext.scale(
      pixelCanvas.width / WIDTH,
      pixelCanvas.height / HEIGHT,
    )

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
        game.landing *= Math.exp(-delta * 8)
        game.playerY += game.velocityY * delta
        game.velocityY += GRAVITY * delta
        if (game.playerY >= GROUND_Y - PLAYER_HEIGHT) {
          if (game.velocityY > 0) {
            game.landing = Math.min(1, game.velocityY / JUMP_POWER)
          }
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
            Math.hypot(coin.x - playerCenterX, coin.y - playerCenterY) < 38
          ) {
            coin.collected = true
            coinCountRef.current += 1
            setCoins(coinCountRef.current)
          }
        })
        game.coins = game.coins.filter((coin) => coin.x > -24 && !coin.collected)

        const playerLeft = PLAYER_X + 7
        const playerRight = PLAYER_X + PLAYER_WIDTH - 2
        const playerTop = game.playerY + 5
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

      drawGame(pixelContext, game, time)
      context.save()
      context.imageSmoothingEnabled = false
      context.drawImage(pixelCanvas, 0, 0, WIDTH, HEIGHT)
      context.restore()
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
    <main className="min-h-screen bg-[#fff8df] px-4 py-5 text-[#202238] sm:px-8 sm:py-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col">
        <header className="mb-7 flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-[#45516a] transition-colors hover:text-[#202238] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769d2]"
          >
            <Home aria-hidden="true" className="size-4" />
            Početna
          </a>
          <nav aria-label="Ostale igre" className="flex items-center gap-1 sm:gap-3">
            <a href="/snake" className="rounded-lg px-2 py-2 text-sm text-[#45516a] hover:text-[#202238]">
              <Gamepad2 aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Snake 3D</span>
            </a>
            <a href="/adventure" className="rounded-lg px-2 py-2 text-sm text-[#45516a] hover:text-[#202238]">
              <Compass aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Avantura</span>
            </a>
            <a href="/arkanoid" className="rounded-lg px-2 py-2 text-sm text-[#45516a] hover:text-[#202238]">
              <CircleDot aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Arkanoid</span>
            </a>
          </nav>
        </header>

        <section className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#1769d2]">
              Endless runner <span className="size-1 rounded-full bg-[#e60012]" />
              Izbegni prepreke
            </p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Wild <span className="text-[#1769d2]">Dash</span>
            </h1>
          </div>
          <div className="flex gap-2 sm:gap-3">
            <div className="min-w-24 rounded-2xl border border-[#b8d8f2] bg-white/85 px-4 py-3 shadow-sm sm:min-w-28 sm:px-5">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1769d2]">Rezultat</span>
              <span aria-live="polite" className="text-2xl font-semibold tabular-nums">{currentScore}</span>
            </div>
            <div className="min-w-20 rounded-2xl border border-[#f1d36d] bg-white/85 px-4 py-3 shadow-sm sm:min-w-24 sm:px-5">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#a47600]">Novčići</span>
              <span className="text-2xl font-semibold tabular-nums text-[#bd8700]">{coins}</span>
            </div>
            <div className="hidden min-w-24 rounded-2xl border border-[#f0c4c6] bg-white/85 px-4 py-3 shadow-sm sm:block sm:px-5">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c90010]">Rekord</span>
              <span className="text-2xl font-semibold tabular-nums">{best}</span>
            </div>
          </div>
        </section>

        <div
          className="relative mx-auto aspect-[16/9] w-full overflow-hidden rounded-[1.75rem] border border-[#8fc8ec] bg-[#a9e3ff] shadow-[0_24px_64px_-32px_rgba(0,70,160,0.28)]"
          onPointerDown={() => {
            if (statusRef.current === 'playing') jump()
          }}
        >
          <canvas
            ref={canvasRef}
            aria-label="Wild Dash trkačka igra"
            className="block size-full touch-none"
            style={{ imageRendering: 'pixelated' }}
          />
          {status !== 'playing' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#fff8df]/65 p-5 backdrop-blur-[8px]">
              <div className="flex max-w-sm flex-col items-center text-center">
                <span className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-[#e60012]/20 bg-[#e60012]/[0.08] text-[#e60012]">
                  {status === 'ready' ? <Play aria-hidden="true" className="size-6" /> : <Trophy aria-hidden="true" className="size-6" />}
                </span>
                <h2 className="text-2xl font-semibold">{message}</h2>
                <p className="mt-2 text-sm leading-6 text-[#51566a]">
                  {status === 'ready'
                    ? 'Trči što dalje, preskači prepreke i pokupi sjajne novčiće.'
                    : `Osvojio/la si ${currentScore} poena i sakupio/la ${coins} novčića.`}
                </p>
                <Button
                  type="button"
                  onClick={startGame}
                  className="mt-6 bg-[#e60012] text-white shadow-sm hover:bg-[#c90010]"
                >
                  {status === 'ready' ? 'Započni trku' : 'Igraj ponovo'}
                  {status === 'ready' ? <Play aria-hidden="true" className="size-4" /> : <RotateCcw aria-hidden="true" className="size-4" />}
                </Button>
              </div>
            </div>
          )}
        </div>

        <footer className="mx-auto mt-5 flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#f0d978] bg-white/85 p-4 shadow-sm">
          <div>
            <h2 className="text-sm font-semibold">Kako se igra?</h2>
            <p className="mt-1 text-xs leading-5 text-[#51566a]">
              Pritisni Space, ↑ ili W za skok. Na telefonu dodirni tablu. Skoči ponovo tek kada sletiš.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={jump}
            className="border-[#1769d2]/25 bg-[#1769d2]/[0.08] text-[#1458b0] hover:bg-[#1769d2]/[0.15] hover:text-[#104a99] sm:hidden"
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
