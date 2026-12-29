import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CircleDot,
  Compass,
  Gamepad2,
  Heart,
  Home,
  Play,
  RotateCcw,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

const WIDTH = 480
const HEIGHT = 640
const PIXEL_SCALE = 4
const PLAYER_SPEED = 300
const PLAYER_Y_MIN = 385
const PLAYER_Y_MAX = 586

type GameStatus = 'ready' | 'playing' | 'over' | 'won'
type Star = { x: number; y: number; speed: number; size: number; color: string }
type Bullet = { x: number; y: number; speed: number; vx: number }
type EnemyBullet = { x: number; y: number; vx: number; vy: number }
type PowerUpKind = 'spread' | 'rapid' | 'shield' | 'repair'
type PowerUp = {
  x: number
  y: number
  speed: number
  phase: number
  kind: PowerUpKind
}
type EnemyKind = 'scout' | 'zigzag' | 'tank' | 'hunter'
type Enemy = {
  x: number
  y: number
  speed: number
  hp: number
  phase: number
  kind: EnemyKind
}
type Boss = {
  x: number
  y: number
  hp: number
  maxHp: number
  shotTimer: number
}
type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: string
}
type GameModel = {
  playerX: number
  playerY: number
  pointerX: number
  pointerY: number
  pointerActive: boolean
  score: number
  lives: number
  weaponLevel: number
  rapidTimer: number
  shieldTimer: number
  elapsed: number
  spawnTimer: number
  powerUpTimer: number
  shotCooldown: number
  invulnerable: number
  bossSpawned: boolean
  boss: Boss | null
  stars: Star[]
  bullets: Bullet[]
  enemyBullets: EnemyBullet[]
  powerUps: PowerUp[]
  enemies: Enemy[]
  particles: Particle[]
  keys: Set<string>
}

function createGame(): GameModel {
  const starColors = ['#ffffff', '#72e8ff', '#ffd94a', '#8affb3']

  return {
    playerX: WIDTH / 2,
    playerY: HEIGHT - 74,
    pointerX: WIDTH / 2,
    pointerY: HEIGHT - 74,
    pointerActive: false,
    score: 0,
    lives: 3,
    weaponLevel: 1,
    rapidTimer: 0,
    shieldTimer: 0,
    elapsed: 0,
    spawnTimer: 0.6,
    powerUpTimer: 2.5,
    shotCooldown: 0,
    invulnerable: 0,
    bossSpawned: false,
    boss: null,
    stars: Array.from({ length: 70 }, () => ({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      speed: 24 + Math.random() * 110,
      size: Math.random() > 0.82 ? 4 : 2,
      color: starColors[Math.floor(Math.random() * starColors.length)],
    })),
    bullets: [],
    enemyBullets: [],
    powerUps: [],
    enemies: [],
    particles: [],
    keys: new Set(),
  }
}

function drawBackground(context: CanvasRenderingContext2D, game: GameModel) {
  const sky = context.createLinearGradient(0, 0, 0, HEIGHT)
  sky.addColorStop(0, '#080b28')
  sky.addColorStop(0.55, '#111344')
  sky.addColorStop(1, '#1d1851')
  context.fillStyle = sky
  context.fillRect(0, 0, WIDTH, HEIGHT)

  const glow = context.createRadialGradient(WIDTH / 2, 250, 12, WIDTH / 2, 250, 240)
  glow.addColorStop(0, 'rgba(0, 130, 255, 0.18)')
  glow.addColorStop(1, 'rgba(0, 130, 255, 0)')
  context.fillStyle = glow
  context.fillRect(0, 0, WIDTH, HEIGHT)

  game.stars.forEach((star) => {
    context.globalAlpha = 0.45 + (Math.sin(game.elapsed * 3 + star.x) + 1) * 0.25
    context.fillStyle = star.color
    context.fillRect(Math.round(star.x), Math.round(star.y), star.size, star.size)
  })
  context.globalAlpha = 1

  context.strokeStyle = 'rgba(61, 110, 255, 0.18)'
  context.lineWidth = 1
  for (let x = 0; x <= WIDTH; x += 48) {
    context.beginPath()
    context.moveTo(WIDTH / 2, 430)
    context.lineTo(x, HEIGHT)
    context.stroke()
  }
  const gridOffset = (game.elapsed * 90) % 38
  for (let y = 430 + gridOffset; y < HEIGHT; y += 38) {
    context.beginPath()
    context.moveTo(0, y)
    context.lineTo(WIDTH, y)
    context.stroke()
  }
}

function drawShip(context: CanvasRenderingContext2D, game: GameModel) {
  if (game.invulnerable > 0 && Math.floor(game.elapsed * 18) % 2 === 0) return

  const x = Math.round(game.playerX)
  const y = Math.round(game.playerY)
  const flameHeight = Math.floor(game.elapsed * 24) % 2 === 0 ? 13 : 8

  if (game.shieldTimer > 0) {
    context.globalAlpha = 0.35 + (Math.sin(game.elapsed * 9) + 1) * 0.18
    context.fillStyle = '#42dcff'
    context.fillRect(x - 31, y + 2, 4, 38)
    context.fillRect(x + 27, y + 2, 4, 38)
    context.fillRect(x - 25, y - 5, 50, 3)
    context.fillRect(x - 25, y + 44, 50, 3)
    context.globalAlpha = 1
  }

  context.fillStyle = '#ffb52e'
  context.fillRect(x - 9, y + 22, 6, flameHeight)
  context.fillRect(x + 3, y + 22, 6, flameHeight)
  context.fillStyle = '#ff3b4e'
  context.fillRect(x - 7, y + 23, 3, flameHeight - 3)
  context.fillRect(x + 4, y + 23, 3, flameHeight - 3)

  context.fillStyle = '#c60035'
  context.fillRect(x - 24, y + 11, 12, 14)
  context.fillRect(x + 12, y + 11, 12, 14)
  context.fillStyle = '#ff385b'
  context.fillRect(x - 20, y + 8, 8, 17)
  context.fillRect(x + 12, y + 8, 8, 17)

  context.fillStyle = '#f2f3ff'
  context.fillRect(x - 8, y + 7, 16, 23)
  context.fillStyle = '#ffffff'
  context.fillRect(x - 4, y + 2, 8, 13)
  context.fillRect(x - 2, y - 5, 4, 10)

  context.fillStyle = '#30d8ff'
  context.fillRect(x - 4, y + 7, 8, 10)
  context.fillStyle = '#ffe04b'
  context.fillRect(x - 2, y + 20, 4, 7)
  context.fillStyle = '#7b8cff'
  context.fillRect(x - 21, y + 20, 6, 3)
  context.fillRect(x + 15, y + 20, 6, 3)
  if (game.rapidTimer > 0) {
    context.fillStyle = '#8affb3'
    context.fillRect(x - 26, y + 13, 4, 4)
    context.fillRect(x + 22, y + 13, 4, 4)
  }

  const pods =
    game.weaponLevel === 3 ? [-36, -26, 26, 36] : game.weaponLevel === 2 ? [-29, 29] : []
  pods.forEach((offset, index) => {
    const podY = y + 11 + Math.round(Math.sin(game.elapsed * 5 + index) * 2)
    context.fillStyle = 'rgba(45, 255, 190, 0.22)'
    context.fillRect(x + offset - 8, podY - 8, 16, 16)
    context.fillStyle = '#126c70'
    context.fillRect(x + offset - 6, podY - 6, 12, 12)
    context.fillStyle = '#43ffcb'
    context.fillRect(x + offset - 4, podY - 4, 8, 8)
    context.fillStyle = '#ffffff'
    context.fillRect(x + offset - 2, podY - 3, 3, 3)
    context.fillStyle = '#103550'
    context.fillRect(x + offset + 1, podY - 1, 2, 3)
  })
}

function drawEnemy(context: CanvasRenderingContext2D, enemy: Enemy) {
  const x = Math.round(enemy.x)
  const y = Math.round(enemy.y)
  if (enemy.kind === 'tank') {
    context.fillStyle = '#087542'
    context.fillRect(x - 26, y - 5, 52, 18)
    context.fillRect(x - 18, y - 14, 36, 20)
    context.fillStyle = '#32d06f'
    context.fillRect(x - 20, y - 9, 40, 12)
    context.fillRect(x - 32, y + 4, 14, 8)
    context.fillRect(x + 18, y + 4, 14, 8)
    context.fillStyle = '#ffe04b'
    context.fillRect(x - 6, y - 7, 12, 7)
  } else if (enemy.kind === 'zigzag') {
    context.fillStyle = '#742cc0'
    context.fillRect(x - 10, y - 12, 20, 24)
    context.fillRect(x - 23, y - 3, 13, 18)
    context.fillRect(x + 10, y - 3, 13, 18)
    context.fillRect(x - 31, y + 9, 12, 6)
    context.fillRect(x + 19, y + 9, 12, 6)
    context.fillStyle = '#bd5cff'
    context.fillRect(x - 6, y - 8, 12, 15)
    context.fillStyle = '#42dcff'
    context.fillRect(x - 3, y - 4, 6, 5)
  } else if (enemy.kind === 'hunter') {
    context.fillStyle = '#a76905'
    context.fillRect(x - 18, y - 7, 36, 18)
    context.fillRect(x - 29, y + 2, 13, 8)
    context.fillRect(x + 16, y + 2, 13, 8)
    context.fillStyle = '#ffb52e'
    context.fillRect(x - 12, y - 12, 24, 18)
    context.fillRect(x - 24, y + 5, 12, 4)
    context.fillRect(x + 12, y + 5, 12, 4)
    context.fillStyle = '#ffffff'
    context.fillRect(x - 3, y - 8, 6, 5)
  } else {
    context.fillStyle = '#ad173f'
    context.fillRect(x - 19, y - 1, 38, 9)
    context.fillRect(x - 11, y - 10, 22, 16)
    context.fillRect(x - 27, y + 6, 12, 7)
    context.fillRect(x + 15, y + 6, 12, 7)
    context.fillStyle = '#ff405c'
    context.fillRect(x - 12, y - 7, 24, 11)
    context.fillRect(x - 23, y + 5, 13, 5)
    context.fillRect(x + 10, y + 5, 13, 5)
    context.fillStyle = '#ffe04b'
    context.fillRect(x - 4, y - 4, 8, 5)
  }
  context.fillStyle = '#ffab3d'
  context.fillRect(x - 5, y + 12, 4, 6)
  context.fillRect(x + 1, y + 12, 4, 6)
}

function drawBoss(context: CanvasRenderingContext2D, boss: Boss) {
  const x = Math.round(boss.x)
  const y = Math.round(boss.y)
  const danger = boss.hp < boss.maxHp * 0.35
  const bodyColor = danger ? '#ff405c' : '#743cff'

  context.fillStyle = 'rgba(255, 40, 95, 0.18)'
  context.fillRect(x - 82, y - 30, 164, 64)
  context.fillStyle = '#24104e'
  context.fillRect(x - 66, y - 22, 132, 45)
  context.fillRect(x - 84, y - 4, 30, 25)
  context.fillRect(x + 54, y - 4, 30, 25)
  context.fillRect(x - 45, y - 32, 90, 15)
  context.fillStyle = bodyColor
  context.fillRect(x - 54, y - 18, 108, 30)
  context.fillRect(x - 75, y, 34, 13)
  context.fillRect(x + 41, y, 34, 13)
  context.fillStyle = '#42dcff'
  context.fillRect(x - 34, y - 10, 21, 8)
  context.fillRect(x + 13, y - 10, 21, 8)
  context.fillStyle = '#ffe04b'
  context.fillRect(x - 12, y - 8, 24, 20)
  context.fillStyle = '#ffffff'
  context.fillRect(x - 5, y - 3, 10, 10)
  context.fillStyle = '#ff9d31'
  context.fillRect(x - 37, y + 17, 12, 9)
  context.fillRect(x - 6, y + 18, 12, 11)
  context.fillRect(x + 25, y + 17, 12, 9)
}

function drawPowerUp(
  context: CanvasRenderingContext2D,
  powerUp: PowerUp,
  elapsed: number,
) {
  const x = Math.round(powerUp.x)
  const y = Math.round(powerUp.y + Math.sin(elapsed * 4 + powerUp.phase) * 3)
  const pulse = Math.floor((Math.sin(elapsed * 7 + powerUp.phase) + 1) * 2)

  if (powerUp.kind === 'spread') {
    context.fillStyle = 'rgba(67, 255, 203, 0.2)'
    context.fillRect(x - 12 - pulse, y - 12 - pulse, 24 + pulse * 2, 24 + pulse * 2)
    context.fillStyle = '#126c70'
    context.fillRect(x - 9, y - 9, 18, 18)
    context.fillStyle = '#43ffcb'
    context.fillRect(x - 6, y - 6, 12, 12)
    context.fillStyle = '#ffffff'
    context.fillRect(x - 4, y - 4, 5, 5)
    context.fillStyle = '#103550'
    context.fillRect(x + 1, y - 1, 4, 5)
  } else if (powerUp.kind === 'rapid') {
    context.fillStyle = 'rgba(255, 224, 75, 0.22)'
    context.fillRect(x - 12 - pulse, y - 12 - pulse, 24 + pulse * 2, 24 + pulse * 2)
    context.fillStyle = '#a76905'
    context.fillRect(x - 9, y - 10, 18, 20)
    context.fillStyle = '#ffe04b'
    context.fillRect(x - 3, y - 8, 7, 7)
    context.fillRect(x - 7, y - 2, 8, 5)
    context.fillRect(x - 1, y + 2, 7, 7)
  } else if (powerUp.kind === 'shield') {
    context.fillStyle = 'rgba(66, 220, 255, 0.2)'
    context.fillRect(x - 12 - pulse, y - 12 - pulse, 24 + pulse * 2, 24 + pulse * 2)
    context.fillStyle = '#154eaa'
    context.fillRect(x - 7, y - 11, 14, 4)
    context.fillRect(x - 11, y - 7, 22, 14)
    context.fillRect(x - 7, y + 7, 14, 5)
    context.fillStyle = '#42dcff'
    context.fillRect(x - 5, y - 6, 10, 11)
    context.fillStyle = '#ffffff'
    context.fillRect(x - 2, y - 4, 4, 5)
  } else {
    context.fillStyle = 'rgba(255, 64, 92, 0.22)'
    context.fillRect(x - 12 - pulse, y - 12 - pulse, 24 + pulse * 2, 24 + pulse * 2)
    context.fillStyle = '#ad173f'
    context.fillRect(x - 9, y - 8, 18, 16)
    context.fillStyle = '#ff405c'
    context.fillRect(x - 8, y - 7, 7, 8)
    context.fillRect(x + 1, y - 7, 7, 8)
    context.fillRect(x - 6, y, 12, 6)
    context.fillStyle = '#ffffff'
    context.fillRect(x - 2, y - 4, 3, 3)
  }
}

function drawGame(context: CanvasRenderingContext2D, game: GameModel) {
  drawBackground(context, game)

  game.bullets.forEach((bullet) => {
    context.fillStyle = 'rgba(255, 224, 75, 0.28)'
    context.fillRect(bullet.x - 6, bullet.y - 12, 12, 22)
    context.fillStyle = '#ffe04b'
    context.fillRect(bullet.x - 2, bullet.y - 11, 4, 16)
    context.fillStyle = '#ffffff'
    context.fillRect(bullet.x - 1, bullet.y - 9, 2, 8)
  })

  game.enemyBullets.forEach((bullet) => {
    context.fillStyle = 'rgba(255, 64, 92, 0.3)'
    context.fillRect(bullet.x - 7, bullet.y - 7, 14, 14)
    context.fillStyle = '#ff405c'
    context.fillRect(bullet.x - 3, bullet.y - 3, 6, 8)
    context.fillStyle = '#ffe04b'
    context.fillRect(bullet.x - 1, bullet.y - 1, 2, 3)
  })

  game.enemies.forEach((enemy) => drawEnemy(context, enemy))
  if (game.boss) drawBoss(context, game.boss)
  game.powerUps.forEach((powerUp) =>
    drawPowerUp(context, powerUp, game.elapsed),
  )

  game.particles.forEach((particle) => {
    context.globalAlpha = Math.max(0, particle.life / 0.45)
    context.fillStyle = particle.color
    const size = Math.max(2, Math.ceil(particle.life * 11))
    context.fillRect(Math.round(particle.x), Math.round(particle.y), size, size)
  })
  context.globalAlpha = 1

  drawShip(context, game)
}

function makeExplosion(game: GameModel, x: number, y: number, color: string) {
  for (let index = 0; index < 12; index += 1) {
    const angle = (Math.PI * 2 * index) / 12
    const speed = 45 + Math.random() * 115
    game.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.25 + Math.random() * 0.3,
      color: Math.random() > 0.6 ? '#ffe04b' : color,
    })
  }
}

function ArcadeGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<GameModel>(createGame())
  const statusRef = useRef<GameStatus>('ready')
  const [status, setStatus] = useState<GameStatus>('ready')
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(3)
  const [weaponLevel, setWeaponLevel] = useState(1)
  const [rapidSeconds, setRapidSeconds] = useState(0)
  const [shieldSeconds, setShieldSeconds] = useState(0)
  const [bossHealth, setBossHealth] = useState(-1)
  const [best, setBest] = useState(() => {
    const saved = Number(localStorage.getItem('nova-84-best') ?? 0)
    return Number.isFinite(saved) ? saved : 0
  })

  const startGame = useCallback(() => {
    gameRef.current = createGame()
    statusRef.current = 'playing'
    setScore(0)
    setLives(3)
    setWeaponLevel(1)
    setRapidSeconds(0)
    setShieldSeconds(0)
    setBossHealth(-1)
    setStatus('playing')
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) {
      throw new Error('Arcade canvas could not be initialized.')
    }

    const pixelCanvas = document.createElement('canvas')
    pixelCanvas.width = WIDTH / PIXEL_SCALE
    pixelCanvas.height = HEIGHT / PIXEL_SCALE
    const pixelContext = pixelCanvas.getContext('2d')
    if (!pixelContext) {
      throw new Error('Arcade pixel-art canvas could not be initialized.')
    }
    pixelContext.scale(pixelCanvas.width / WIDTH, pixelCanvas.height / HEIGHT)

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

    const pointerPosition = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect()
      return {
        x: ((event.clientX - bounds.left) / bounds.width) * WIDTH,
        y: ((event.clientY - bounds.top) / bounds.height) * HEIGHT,
      }
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (statusRef.current === 'ready') startGame()
      if (statusRef.current !== 'playing') return
      const position = pointerPosition(event)
      const game = gameRef.current
      game.pointerActive = true
      game.pointerX = position.x
      game.pointerY = position.y
      canvas.setPointerCapture(event.pointerId)
    }

    const handlePointerMove = (event: PointerEvent) => {
      const game = gameRef.current
      if (!game.pointerActive) return
      const position = pointerPosition(event)
      game.pointerX = position.x
      game.pointerY = position.y
    }

    const handlePointerUp = () => {
      gameRef.current.pointerActive = false
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (
        ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'w', 'a', 's', 'd'].includes(key)
      ) {
        event.preventDefault()
      }
      if (
        statusRef.current !== 'playing' &&
        (key === 'enter' || key === ' ')
      ) {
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
        ? Math.min((time - previousTime) / 1000, 0.04)
        : 0
      previousTime = time
      const game = gameRef.current

      if (statusRef.current === 'playing') {
        game.elapsed += delta
        game.invulnerable = Math.max(0, game.invulnerable - delta)
        game.shotCooldown -= delta
        game.stars.forEach((star) => {
          star.y += star.speed * delta
          if (star.y > HEIGHT) {
            star.y = -star.size
            star.x = Math.random() * WIDTH
          }
        })

        const horizontal =
          Number(game.keys.has('arrowright') || game.keys.has('d')) -
          Number(game.keys.has('arrowleft') || game.keys.has('a'))
        const vertical =
          Number(game.keys.has('arrowdown') || game.keys.has('s')) -
          Number(game.keys.has('arrowup') || game.keys.has('w'))
        game.playerX += horizontal * PLAYER_SPEED * delta
        game.playerY += vertical * PLAYER_SPEED * delta
        if (game.pointerActive) {
          const easing = Math.min(delta * 12, 1)
          game.playerX += (game.pointerX - game.playerX) * easing
          game.playerY += (game.pointerY - game.playerY) * easing
        }
        game.playerX = Math.max(30, Math.min(WIDTH - 30, game.playerX))
        game.playerY = Math.max(PLAYER_Y_MIN, Math.min(PLAYER_Y_MAX, game.playerY))

        const shooting = game.keys.has(' ') || game.pointerActive
        if (shooting && game.shotCooldown <= 0) {
          const shotOffsets =
            game.weaponLevel === 3
              ? [-36, -22, -8, 8, 22, 36]
              : game.weaponLevel === 2
                ? [-28, -9, 9, 28]
                : [-10, 10]
          shotOffsets.forEach((offset) => {
            game.bullets.push({
              x: game.playerX + offset,
              y: game.playerY - 16,
              speed: 430,
              vx: offset * 1.5,
            })
          })
          game.shotCooldown = 0.18
        }

        game.bullets.forEach((bullet) => {
          bullet.x += bullet.vx * delta
          bullet.y -= bullet.speed * delta
        })
        game.bullets = game.bullets.filter(
          (bullet) => bullet.y > -20 && bullet.x > -10 && bullet.x < WIDTH + 10,
        )

        game.powerUpTimer -= delta
        if (game.weaponLevel < 3 && game.powerUpTimer <= 0) {
          game.powerUps.push({
            x: 34 + Math.random() * (WIDTH - 68),
            y: -16,
            speed: 74,
            phase: Math.random() * Math.PI * 2,
          })
          game.powerUpTimer = 9 + Math.random() * 3
        }
        game.powerUps.forEach((powerUp) => {
          powerUp.y += powerUp.speed * delta
        })
        for (
          let powerUpIndex = game.powerUps.length - 1;
          powerUpIndex >= 0;
          powerUpIndex -= 1
        ) {
          const powerUp = game.powerUps[powerUpIndex]
          if (Math.hypot(powerUp.x - game.playerX, powerUp.y - game.playerY) > 27) {
            continue
          }
          game.powerUps.splice(powerUpIndex, 1)
          game.weaponLevel = Math.min(3, game.weaponLevel + 1)
          game.score += 50
          setWeaponLevel(game.weaponLevel)
          makeExplosion(game, powerUp.x, powerUp.y, '#43ffcb')
        }
        game.powerUps = game.powerUps.filter(
          (powerUp) => powerUp.y < HEIGHT + 20,
        )

        game.spawnTimer -= delta
        if (game.spawnTimer <= 0) {
          const kind = Math.random() > 0.28 ? 'scout' : 'heavy'
          game.enemies.push({
            x: 30 + Math.random() * (WIDTH - 60),
            y: -24,
            speed: 76 + Math.random() * 65 + Math.min(game.score / 60, 75),
            hp: kind === 'heavy' ? 3 : 1,
            phase: Math.random() * Math.PI * 2,
            kind,
          })
          game.spawnTimer = Math.max(0.34, 0.94 - game.score / 5000) + Math.random() * 0.28
        }

        game.enemies.forEach((enemy) => {
          enemy.y += enemy.speed * delta
          enemy.x += Math.sin(game.elapsed * 2.2 + enemy.phase) * 38 * delta
          enemy.x = Math.max(28, Math.min(WIDTH - 28, enemy.x))
        })

        for (let bulletIndex = game.bullets.length - 1; bulletIndex >= 0; bulletIndex -= 1) {
          const bullet = game.bullets[bulletIndex]
          const enemyIndex = game.enemies.findIndex(
            (enemy) =>
              Math.abs(enemy.x - bullet.x) < (enemy.kind === 'heavy' ? 25 : 19) &&
              Math.abs(enemy.y - bullet.y) < 16,
          )
          if (enemyIndex === -1) continue
          game.bullets.splice(bulletIndex, 1)
          const enemy = game.enemies[enemyIndex]
          enemy.hp -= 1
          if (enemy.hp <= 0) {
            makeExplosion(game, enemy.x, enemy.y, enemy.kind === 'heavy' ? '#38e27c' : '#ff405c')
            game.enemies.splice(enemyIndex, 1)
            game.score += enemy.kind === 'heavy' ? 250 : 100
          }
        }

        if (game.invulnerable <= 0) {
          const hitIndex = game.enemies.findIndex(
            (enemy) => Math.hypot(enemy.x - game.playerX, enemy.y - game.playerY) < 28,
          )
          if (hitIndex !== -1) {
            const hit = game.enemies.splice(hitIndex, 1)[0]
            makeExplosion(game, hit.x, hit.y, '#ff405c')
            game.lives -= 1
            game.invulnerable = 1.35
            setLives(game.lives)
            if (game.lives <= 0) {
              statusRef.current = 'over'
              setStatus('over')
              setBest((currentBest) => {
                const nextBest = Math.max(currentBest, game.score)
                localStorage.setItem('nova-84-best', String(nextBest))
                return nextBest
              })
            }
          }
        }

        game.enemies = game.enemies.filter((enemy) => enemy.y < HEIGHT + 30)
        game.particles.forEach((particle) => {
          particle.x += particle.vx * delta
          particle.y += particle.vy * delta
          particle.life -= delta
        })
        game.particles = game.particles.filter((particle) => particle.life > 0)

        if (time - scoreTick > 100) {
          scoreTick = time
          setScore(game.score)
        }
      } else {
        game.elapsed += delta
        game.stars.forEach((star) => {
          star.y += star.speed * 0.2 * delta
          if (star.y > HEIGHT) star.y = -star.size
        })
      }

      drawGame(pixelContext, game)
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
    canvas.addEventListener('pointerdown', handlePointerDown)
    canvas.addEventListener('pointermove', handlePointerMove)
    canvas.addEventListener('pointerup', handlePointerUp)
    canvas.addEventListener('pointercancel', handlePointerUp)

    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resizeCanvas)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', clearKeys)
      canvas.removeEventListener('pointerdown', handlePointerDown)
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('pointerup', handlePointerUp)
      canvas.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [startGame])

  const message = status === 'ready' ? 'Pilote, spreman?' : 'Misija završena'

  return (
    <main className="min-h-screen bg-[#07091a] px-4 py-5 text-[#eff5ff] sm:px-8 sm:py-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col">
        <header className="mb-6 flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-[#aebbdc] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <Home aria-hidden="true" className="size-4" />
            Početna
          </a>
          <nav aria-label="Ostale igre" className="flex items-center gap-1 sm:gap-3">
            <a href="/snake" className="rounded-lg px-2 py-2 text-sm text-[#aebbdc] hover:text-white">
              <Gamepad2 aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Snake 3D</span>
            </a>
            <a href="/adventure" className="rounded-lg px-2 py-2 text-sm text-[#aebbdc] hover:text-white">
              <Compass aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Avantura</span>
            </a>
            <a href="/arkanoid" className="rounded-lg px-2 py-2 text-sm text-[#aebbdc] hover:text-white">
              <CircleDot aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Arkanoid</span>
            </a>
          </nav>
        </header>

        <section className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">
              Arcade shooter <span className="size-1 rounded-full bg-[#ff405c]" />
              Pixel mission // 1984
            </p>
            <h1 className="text-4xl font-black tracking-[0.08em] sm:text-5xl">
              NOVA<span className="text-[#ff405c]">-84</span>
            </h1>
          </div>
          <div className="flex gap-2 sm:gap-3">
            <div className="min-w-24 rounded-xl border border-cyan-300/20 bg-[#111735] px-4 py-3 shadow-[0_0_24px_rgba(27,198,255,0.08)] sm:min-w-28 sm:px-5">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-200/65">Rezultat</span>
              <span aria-live="polite" className="text-2xl font-bold tabular-nums text-[#fff1a8]">{score.toString().padStart(5, '0')}</span>
            </div>
            <div className="rounded-xl border border-[#ff405c]/25 bg-[#111735] px-4 py-3">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#ff8999]">Životi</span>
              <span aria-label={`${lives} preostala života`} className="flex items-center gap-1 pt-1">
                {Array.from({ length: lives }, (_, index) => (
                  <Heart key={index} aria-hidden="true" className="size-4 fill-[#ff405c] text-[#ff405c]" />
                ))}
              </span>
            </div>
            <div className="rounded-xl border border-[#43ffcb]/20 bg-[#111735] px-4 py-3">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#43ffcb]/70">Oružje</span>
              <span
                aria-label={`Nivo oružja ${weaponLevel} od 3`}
                className="flex items-center gap-1.5 pt-2"
              >
                {Array.from({ length: 3 }, (_, index) => (
                  <span
                    key={index}
                    className={`size-2.5 border border-[#43ffcb]/60 ${
                      index < weaponLevel
                        ? 'bg-[#43ffcb] shadow-[0_0_8px_rgba(67,255,203,0.8)]'
                        : 'bg-transparent'
                    }`}
                  />
                ))}
              </span>
            </div>
            <div className="hidden min-w-24 rounded-xl border border-[#ffe04b]/20 bg-[#111735] px-4 py-3 sm:block sm:px-5">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#ffe04b]/65">Rekord</span>
              <span className="text-2xl font-bold tabular-nums text-[#ffe04b]">{best.toString().padStart(5, '0')}</span>
            </div>
          </div>
        </section>

        <div className="relative mx-auto aspect-[3/4] w-full max-w-[480px] overflow-hidden rounded-2xl border-2 border-cyan-300/35 bg-[#080b28] shadow-[0_0_60px_rgba(0,194,255,0.15)]">
          <canvas
            ref={canvasRef}
            aria-label="NOVA-84 pixel arcade shooter"
            className="block size-full touch-none"
            style={{ imageRendering: 'pixelated' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.13]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(transparent 0 3px, rgba(0,0,0,.7) 4px)',
            }}
          />
          {status !== 'playing' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#080b28]/75 p-5 backdrop-blur-[2px]">
              <div className="flex max-w-sm flex-col items-center text-center">
                <span className="mb-4 flex size-14 items-center justify-center rounded-xl border border-cyan-300/25 bg-cyan-300/10 text-cyan-200 shadow-[0_0_26px_rgba(0,220,255,0.14)]">
                  {status === 'ready' ? <Zap aria-hidden="true" className="size-6" /> : <RotateCcw aria-hidden="true" className="size-6" />}
                </span>
                <h2 className="text-2xl font-bold tracking-wide text-white">{message}</h2>
                <p className="mt-2 text-sm leading-6 text-[#bdc9e6]">
                  {status === 'ready'
                    ? 'Probij se kroz talase neprijateljskih letelica i pokupi svetleće orbove za jači rafal.'
                    : `Misija završena. Osvojeni rezultat: ${score}.`}
                </p>
                <Button
                  type="button"
                  onClick={startGame}
                  className="mt-6 border border-[#ffe04b]/60 bg-[#ff405c] font-bold text-white shadow-[0_0_24px_rgba(255,64,92,0.24)] hover:bg-[#ff6077]"
                >
                  {status === 'ready' ? 'ZAPOČNI MISIJU' : 'IGRAJ PONOVO'}
                  {status === 'ready' ? <Play aria-hidden="true" className="size-4" /> : <RotateCcw aria-hidden="true" className="size-4" />}
                </Button>
              </div>
            </div>
          )}
        </div>

        <footer className="mx-auto mt-5 flex w-full max-w-3xl flex-wrap items-center justify-between gap-4 rounded-xl border border-cyan-300/15 bg-[#111735] p-4">
          <div>
            <h2 className="text-sm font-bold tracking-wide text-cyan-100">KONTROLE</h2>
            <p className="mt-1 text-xs leading-5 text-[#aebbdc]">
              Strelice / WASD za upravljanje, drži Space za pucanje. Pokupi orbove da unaprediš rafal. Na telefonu prevlači brod — puca automatski.
            </p>
          </div>
          <div aria-hidden="true" className="flex items-center gap-2 text-[#ffe04b]">
            <span className="rounded-md border border-[#ffe04b]/25 bg-[#ffe04b]/10 px-3 py-2 text-xs font-bold">
              <Zap className="inline size-3.5" /> SPACE
            </span>
          </div>
        </footer>
      </div>
    </main>
  )
}

export default ArcadeGame
