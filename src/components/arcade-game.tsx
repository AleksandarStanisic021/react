import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CircleDot,
  Compass,
  Bomb,
  Gamepad2,
  Heart,
  Home,
  Play,
  Rocket,
  RotateCcw,
  Zap,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

const WIDTH = 480
const HEIGHT = 640
const PIXEL_SCALE = 4
const PLAYER_SPEED = 300
const PLAYER_Y_MIN = 385
const PLAYER_Y_MAX = 586

type GameStatus = 'ready' | 'playing' | 'over'
type SoundEffect =
  | 'start'
  | 'shot'
  | 'laser'
  | 'rocket'
  | 'bomb'
  | 'enemy'
  | 'powerup'
  | 'boss'
  | 'boss-hit'
  | 'damage'
  | 'victory'
  | 'gameover'
type Star = { x: number; y: number; speed: number; size: number; color: string }
type Bullet = {
  x: number
  y: number
  speed: number
  vx: number
  vy?: number
  damage?: number
  homing?: boolean
  laser?: boolean
}
type EnemyBullet = { x: number; y: number; vx: number; vy: number }
type PowerUpKind = 'spread' | 'rapid' | 'shield' | 'repair' | 'bomb' | 'homing' | 'laser'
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
type BossKind = 'overlord' | 'manta' | 'dreadnought'
type Boss = {
  kind: BossKind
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
  laserTimer: number
  bombs: number
  rocketAmmo: number
  rocketCooldown: number
  elapsed: number
  level: number
  levelElapsed: number
  levelIntroTimer: number
  nextBossScore: number
  nextBossKind: BossKind
  spawnTimer: number
  powerUpTimer: number
  firstPowerUpPending: boolean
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

const BOSS_KINDS: BossKind[] = ['overlord', 'manta', 'dreadnought']
const BOSS_NAMES: Record<BossKind, string> = {
  overlord: 'OVERLORD',
  manta: 'MANTA',
  dreadnought: 'DREADNOUGHT',
}

function randomBossKind(except?: BossKind): BossKind {
  const choices = BOSS_KINDS.filter((kind) => kind !== except)
  return choices[Math.floor(Math.random() * choices.length)]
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
    laserTimer: 0,
    bombs: 1,
    rocketAmmo: 0,
    rocketCooldown: 0,
    elapsed: 0,
    level: 1,
    levelElapsed: 0,
    levelIntroTimer: 0,
    nextBossScore: 1600,
    nextBossKind: randomBossKind(),
    spawnTimer: 0.6,
    powerUpTimer: 2.5,
    firstPowerUpPending: true,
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
  if (game.laserTimer > 0) {
    context.fillStyle = '#42dcff'
    context.fillRect(x - 18, y + 2, 5, 5)
    context.fillRect(x + 13, y + 2, 5, 5)
    context.fillStyle = '#ffe04b'
    context.fillRect(x - 17, y + 3, 3, 3)
    context.fillRect(x + 14, y + 3, 3, 3)
  }
  if (game.rapidTimer > 0) {
    context.fillStyle = '#8affb3'
    context.fillRect(x - 26, y + 13, 4, 4)
    context.fillRect(x + 22, y + 13, 4, 4)
  }

  const pods =
    game.weaponLevel === 3
      ? [-42, -30, -16, 16, 30, 42]
      : game.weaponLevel === 2
        ? [-34, -22, 22, 34]
        : [-25, 25]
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

  const bombOffsets = [-20, 20, -28, 28, 0]
  for (let index = 0; index < game.bombs; index += 1) {
    const bombX = x + bombOffsets[index]
    context.fillStyle = '#7d1c35'
    context.fillRect(bombX - 3, y + 22, 7, 9)
    context.fillStyle = '#ff5c30'
    context.fillRect(bombX - 2, y + 23, 5, 6)
    context.fillStyle = '#ffe04b'
    context.fillRect(bombX - 1, y + 20, 3, 3)
  }
}

function drawEnemy(context: CanvasRenderingContext2D, enemy: Enemy) {
  context.save()
  context.translate(Math.round(enemy.x), Math.round(enemy.y))
  context.scale(1.18, 1.18)
  const x = 0
  const y = 0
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
  if (enemy.hp > 1) {
    const maxHp = enemy.kind === 'tank' ? 4 : 2
    const width = enemy.kind === 'tank' ? 36 : 24
    context.fillStyle = '#210e29'
    context.fillRect(x - width / 2 - 1, y - 22, width + 2, 5)
    context.fillStyle = '#ffe04b'
    context.fillRect(x - width / 2, y - 21, (width * enemy.hp) / maxHp, 3)
  }
  context.restore()
}

function drawBoss(context: CanvasRenderingContext2D, boss: Boss) {
  const x = Math.round(boss.x)
  const y = Math.round(boss.y)
  const danger = boss.hp < boss.maxHp * 0.35
  const bodyColor = danger
    ? '#ff405c'
    : boss.kind === 'manta'
      ? '#1679d3'
      : boss.kind === 'dreadnought'
        ? '#b12648'
        : '#743cff'

  context.save()
  context.translate(x, y)
  context.scale(1.28, 1.28)
  context.shadowColor = bodyColor
  context.shadowBlur = 12
  context.fillStyle = 'rgba(255, 40, 95, 0.18)'
  context.fillRect(-82, -30, 164, 64)
  if (boss.kind === 'manta') {
    context.fillStyle = '#10234d'
    context.fillRect(-47, -17, 94, 38)
    context.fillRect(-82, -5, 37, 20)
    context.fillRect(45, -5, 37, 20)
    context.fillRect(-70, -18, 24, 13)
    context.fillRect(46, -18, 24, 13)
    context.fillStyle = bodyColor
    context.fillRect(-40, -13, 80, 29)
    context.fillRect(-76, -3, 34, 13)
    context.fillRect(42, -3, 34, 13)
    context.fillStyle = '#42dcff'
    context.fillRect(-28, -10, 16, 8)
    context.fillRect(12, -10, 16, 8)
    context.fillStyle = '#ffe04b'
    context.fillRect(-9, -5, 18, 19)
    context.fillStyle = '#ffffff'
    context.fillRect(-4, -1, 8, 8)
    context.fillStyle = '#ff9d31'
    context.fillRect(-28, 17, 12, 9)
    context.fillRect(16, 17, 12, 9)
  } else if (boss.kind === 'dreadnought') {
    context.fillStyle = '#24104e'
    context.fillRect(-70, -21, 140, 43)
    context.fillRect(-86, -8, 28, 30)
    context.fillRect(58, -8, 28, 30)
    context.fillStyle = bodyColor
    context.fillRect(-57, -17, 114, 32)
    context.fillRect(-78, -2, 34, 17)
    context.fillRect(44, -2, 34, 17)
    context.fillStyle = '#ffe04b'
    context.fillRect(-40, -27, 24, 15)
    context.fillRect(16, -27, 24, 15)
    context.fillRect(-11, -9, 22, 25)
    context.fillStyle = '#42dcff'
    context.fillRect(-34, -9, 13, 7)
    context.fillRect(21, -9, 13, 7)
    context.fillStyle = '#ffffff'
    context.fillRect(-4, -3, 8, 9)
    context.fillStyle = '#ff9d31'
    context.fillRect(-42, 18, 15, 10)
    context.fillRect(-7, 18, 14, 12)
    context.fillRect(27, 18, 15, 10)
  } else {
    context.fillStyle = '#24104e'
    context.fillRect(-66, -22, 132, 45)
    context.fillRect(-84, -4, 30, 25)
    context.fillRect(54, -4, 30, 25)
    context.fillRect(-45, -32, 90, 15)
    context.fillStyle = bodyColor
    context.fillRect(-54, -18, 108, 30)
    context.fillRect(-75, 0, 34, 13)
    context.fillRect(41, 0, 34, 13)
    context.fillStyle = '#42dcff'
    context.fillRect(-34, -10, 21, 8)
    context.fillRect(13, -10, 21, 8)
    context.fillStyle = '#ffe04b'
    context.fillRect(-12, -8, 24, 20)
    context.fillStyle = '#ffffff'
    context.fillRect(-5, -3, 10, 10)
    context.fillStyle = '#ff9d31'
    context.fillRect(-37, 17, 12, 9)
    context.fillRect(-6, 18, 12, 11)
    context.fillRect(25, 17, 12, 9)
  }
  context.restore()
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
  } else if (powerUp.kind === 'repair') {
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
  } else if (powerUp.kind === 'bomb') {
    context.fillStyle = 'rgba(255, 92, 48, 0.3)'
    context.fillRect(x - 14 - pulse, y - 14 - pulse, 28 + pulse * 2, 28 + pulse * 2)
    context.fillStyle = '#4a1730'
    context.fillRect(x - 9, y - 7, 18, 17)
    context.fillStyle = '#ff5c30'
    context.fillRect(x - 7, y - 6, 14, 13)
    context.fillStyle = '#ffe04b'
    context.fillRect(x - 3, y - 11, 6, 5)
    context.fillRect(x + 4, y - 13, 5, 3)
    context.fillStyle = '#ffffff'
    context.fillRect(x - 3, y - 3, 3, 3)
  } else if (powerUp.kind === 'homing') {
    context.fillStyle = 'rgba(66, 220, 255, 0.28)'
    context.fillRect(x - 14 - pulse, y - 14 - pulse, 28 + pulse * 2, 28 + pulse * 2)
    context.fillStyle = '#154eaa'
    context.fillRect(x - 10, y - 5, 17, 10)
    context.fillRect(x - 7, y - 8, 9, 16)
    context.fillStyle = '#42dcff'
    context.fillRect(x - 9, y - 3, 15, 6)
    context.fillRect(x + 6, y - 2, 5, 4)
    context.fillStyle = '#ffe04b'
    context.fillRect(x - 8, y + 6, 4, 4)
    context.fillRect(x - 8, y - 10, 4, 4)
    context.fillStyle = '#ffffff'
    context.fillRect(x - 4, y - 1, 5, 2)
  } else {
    context.fillStyle = 'rgba(255, 224, 75, 0.3)'
    context.fillRect(x - 14 - pulse, y - 14 - pulse, 28 + pulse * 2, 28 + pulse * 2)
    context.fillStyle = '#8c4a0b'
    context.fillRect(x - 7, y - 10, 14, 20)
    context.fillStyle = '#ffe04b'
    context.fillRect(x - 4, y - 8, 8, 16)
    context.fillStyle = '#ffffff'
    context.fillRect(x - 2, y - 5, 4, 10)
    context.fillStyle = '#ff5c30'
    context.fillRect(x - 9, y + 7, 4, 4)
    context.fillRect(x + 5, y + 7, 4, 4)
  }
}

function drawGame(context: CanvasRenderingContext2D, game: GameModel) {
  drawBackground(context, game)

  game.bullets.forEach((bullet) => {
    if (bullet.laser) {
      context.fillStyle = 'rgba(255, 224, 75, 0.3)'
      context.fillRect(bullet.x - 6, bullet.y - 20, 12, 32)
      context.fillStyle = '#42dcff'
      context.fillRect(bullet.x - 3, bullet.y - 20, 6, 28)
      context.fillStyle = '#ffe04b'
      context.fillRect(bullet.x - 2, bullet.y - 18, 4, 24)
      context.fillStyle = '#ffffff'
      context.fillRect(bullet.x - 1, bullet.y - 16, 2, 20)
      return
    }
    if (bullet.homing) {
      context.save()
      context.translate(bullet.x, bullet.y)
      context.rotate(Math.atan2(bullet.vy ?? -bullet.speed, bullet.vx))
      context.fillStyle = 'rgba(66, 220, 255, 0.35)'
      context.fillRect(-13, -5, 24, 10)
      context.fillStyle = '#154eaa'
      context.fillRect(-9, -4, 15, 8)
      context.fillStyle = '#42dcff'
      context.fillRect(-8, -2, 15, 4)
      context.fillStyle = '#ffe04b'
      context.fillRect(-12, -2, 4, 4)
      context.fillStyle = '#ffffff'
      context.fillRect(4, -1, 5, 2)
      context.restore()
      return
    }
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

  if (game.levelIntroTimer > 0) {
    context.globalAlpha = Math.min(1, game.levelIntroTimer)
    context.fillStyle = 'rgba(8, 11, 40, 0.82)'
    context.fillRect(74, 270, WIDTH - 148, 88)
    context.strokeStyle = '#42dcff'
    context.strokeRect(74, 270, WIDTH - 148, 88)
    context.fillStyle = '#ffe04b'
    context.font = 'bold 24px monospace'
    context.textAlign = 'center'
    context.fillText(`NIVO ${game.level}`, WIDTH / 2, 306)
    context.fillStyle = '#ffffff'
    context.font = 'bold 13px monospace'
    context.fillText('NOVI BOSS SE PRIBLIŽAVA', WIDTH / 2, 334)
    context.globalAlpha = 1
  }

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

function playArcadeSound(context: AudioContext, effect: SoundEffect) {
  const sounds: Record<SoundEffect, {
    start: number
    end: number
    duration: number
    volume: number
    type: OscillatorType
  }> = {
    start: { start: 330, end: 660, duration: 0.22, volume: 0.045, type: 'triangle' },
    shot: { start: 680, end: 260, duration: 0.065, volume: 0.018, type: 'square' },
    laser: { start: 960, end: 520, duration: 0.11, volume: 0.025, type: 'square' },
    rocket: { start: 250, end: 720, duration: 0.28, volume: 0.035, type: 'sawtooth' },
    bomb: { start: 100, end: 35, duration: 0.7, volume: 0.07, type: 'sawtooth' },
    enemy: { start: 240, end: 90, duration: 0.14, volume: 0.04, type: 'sawtooth' },
    powerup: { start: 420, end: 880, duration: 0.2, volume: 0.045, type: 'triangle' },
    boss: { start: 150, end: 55, duration: 0.65, volume: 0.055, type: 'sawtooth' },
    'boss-hit': { start: 300, end: 170, duration: 0.07, volume: 0.022, type: 'square' },
    damage: { start: 180, end: 65, duration: 0.28, volume: 0.05, type: 'sawtooth' },
    victory: { start: 440, end: 990, duration: 0.5, volume: 0.05, type: 'triangle' },
    gameover: { start: 300, end: 70, duration: 0.55, volume: 0.05, type: 'triangle' },
  }
  const sound = sounds[effect]
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const now = context.currentTime
  oscillator.type = sound.type
  oscillator.frequency.setValueAtTime(sound.start, now)
  oscillator.frequency.exponentialRampToValueAtTime(sound.end, now + sound.duration)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(sound.volume, now + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + sound.duration)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start(now)
  oscillator.stop(now + sound.duration)
}

function ArcadeGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<GameModel>(createGame())
  const statusRef = useRef<GameStatus>('ready')
  const audioContextRef = useRef<AudioContext | null>(null)
  const soundEnabledRef = useRef(true)
  const [status, setStatus] = useState<GameStatus>('ready')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(3)
  const [level, setLevel] = useState(1)
  const [weaponLevel, setWeaponLevel] = useState(1)
  const [bombs, setBombs] = useState(1)
  const [rocketAmmo, setRocketAmmo] = useState(0)
  const [rapidSeconds, setRapidSeconds] = useState(0)
  const [shieldSeconds, setShieldSeconds] = useState(0)
  const [laserSeconds, setLaserSeconds] = useState(0)
  const [bossHealth, setBossHealth] = useState(-1)
  const [bossMaxHealth, setBossMaxHealth] = useState(0)
  const [bossName, setBossName] = useState('')
  const [best, setBest] = useState(() => {
    const saved = Number(localStorage.getItem('nova-84-best') ?? 0)
    return Number.isFinite(saved) ? saved : 0
  })

  const playSound = useCallback((effect: SoundEffect) => {
    const audio = audioContextRef.current
    if (soundEnabledRef.current && audio && audio.state !== 'closed') {
      playArcadeSound(audio, effect)
    }
  }, [])

  const activateAudio = useCallback(() => {
    if (!soundEnabledRef.current || typeof window.AudioContext === 'undefined') return
    const currentAudio = audioContextRef.current
    const audio =
      !currentAudio || currentAudio.state === 'closed'
        ? new window.AudioContext()
        : currentAudio
    audioContextRef.current = audio
    if (audio.state === 'suspended') {
      void audio.resume().catch((error: unknown) => {
        console.error('NOVA-84 audio could not start.', error)
        soundEnabledRef.current = false
        setSoundEnabled(false)
      })
    }
  }, [])

  const toggleSound = useCallback(() => {
    const enabled = !soundEnabledRef.current
    soundEnabledRef.current = enabled
    setSoundEnabled(enabled)
    if (enabled) activateAudio()
  }, [activateAudio])

  const advanceLevel = useCallback((game: GameModel) => {
    const defeatedBoss = game.boss
    if (!defeatedBoss) return

    makeExplosion(game, defeatedBoss.x, defeatedBoss.y, '#ffe04b')
    game.score += 1000
    game.level += 1
    game.levelElapsed = 0
    game.levelIntroTimer = 3
    game.nextBossScore = game.score + 1400
    game.nextBossKind = randomBossKind(defeatedBoss.kind)
    game.boss = null
    game.bossSpawned = false
    game.enemies = []
    game.enemyBullets = []
    game.bullets = []
    game.powerUps = []
    game.spawnTimer = 0.8
    game.powerUpTimer = 1.5
    game.lives = Math.min(3, game.lives + 1)

    playSound('victory')
    setScore(game.score)
    setLives(game.lives)
    setLevel(game.level)
    setBossHealth(-1)
    setBossMaxHealth(0)
    setBossName('')
    setBest((currentBest) => {
      const nextBest = Math.max(currentBest, game.score)
      localStorage.setItem('nova-84-best', String(nextBest))
      return nextBest
    })
  }, [playSound])

  const triggerBomb = useCallback(() => {
    const game = gameRef.current
    if (statusRef.current !== 'playing' || game.bombs <= 0) return

    game.bombs -= 1
    game.enemies.forEach((enemy) => {
      makeExplosion(game, enemy.x, enemy.y, '#ff5c30')
      game.score += enemy.kind === 'tank' ? 250 : enemy.kind === 'hunter' ? 150 : 100
    })
    game.enemies = []
    game.enemyBullets = []
    makeExplosion(game, game.playerX, game.playerY - 100, '#ff5c30')
    playSound('bomb')
    setBombs(game.bombs)
    setScore(game.score)

    if (game.boss) {
      game.boss.hp = Math.max(0, game.boss.hp - 18)
      if (game.boss.hp === 0) {
        advanceLevel(game)
      } else {
        setBossHealth(game.boss.hp)
      }
    }
  }, [advanceLevel, playSound])

  const startGame = useCallback(() => {
    activateAudio()
    playSound('start')
    gameRef.current = createGame()
    statusRef.current = 'playing'
    setScore(0)
    setLives(3)
    setLevel(1)
    setWeaponLevel(1)
    setBombs(1)
    setRocketAmmo(0)
    setRapidSeconds(0)
    setShieldSeconds(0)
    setLaserSeconds(0)
    setBossHealth(-1)
    setBossMaxHealth(0)
    setBossName('')
    setStatus('playing')
  }, [activateAudio, playSound])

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
    let bossHitSoundTimer = 0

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
      if (key === 'x' && !gameRef.current.keys.has(key)) triggerBomb()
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
        bossHitSoundTimer = Math.max(0, bossHitSoundTimer - delta)
        game.elapsed += delta
        game.levelElapsed += delta
        game.levelIntroTimer = Math.max(0, game.levelIntroTimer - delta)
        game.invulnerable = Math.max(0, game.invulnerable - delta)
        game.rapidTimer = Math.max(0, game.rapidTimer - delta)
        game.shieldTimer = Math.max(0, game.shieldTimer - delta)
        game.laserTimer = Math.max(0, game.laserTimer - delta)
        game.rocketCooldown = Math.max(0, game.rocketCooldown - delta)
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
              speed: game.laserTimer > 0 ? 620 : 430,
              vx: game.laserTimer > 0 ? offset * 0.3 : offset * 1.5,
              damage: game.laserTimer > 0 ? 3 : 1,
              laser: game.laserTimer > 0,
            })
          })
          playSound(game.laserTimer > 0 ? 'laser' : 'shot')
          if (game.rocketAmmo > 0 && game.rocketCooldown <= 0) {
            game.bullets.push({
              x: game.playerX,
              y: game.playerY - 18,
              speed: 330,
              vx: 0,
              vy: -330,
              damage: 5,
              homing: true,
            })
            game.rocketAmmo -= 1
            game.rocketCooldown = 0.45
            setRocketAmmo(game.rocketAmmo)
            playSound('rocket')
          }
          game.shotCooldown = game.rapidTimer > 0 ? 0.09 : 0.18
        }

        game.bullets.forEach((bullet) => {
          if (bullet.homing) {
            let targetX = bullet.x
            let targetY = -50
            let nearestDistance = Number.POSITIVE_INFINITY
            game.enemies.forEach((enemy) => {
              const distance = Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y)
              if (distance < nearestDistance) {
                nearestDistance = distance
                targetX = enemy.x
                targetY = enemy.y
              }
            })
            if (game.boss) {
              const distance = Math.hypot(game.boss.x - bullet.x, game.boss.y - bullet.y)
              if (distance < nearestDistance) {
                targetX = game.boss.x
                targetY = game.boss.y
              }
            }
            const distance = Math.max(1, Math.hypot(targetX - bullet.x, targetY - bullet.y))
            const turn = Math.min(delta * 4.5, 1)
            bullet.vy ??= -bullet.speed
            bullet.vx += ((targetX - bullet.x) / distance * bullet.speed - bullet.vx) * turn
            bullet.vy += ((targetY - bullet.y) / distance * bullet.speed - bullet.vy) * turn
            bullet.x += bullet.vx * delta
            bullet.y += bullet.vy * delta
          } else {
            bullet.x += bullet.vx * delta
            bullet.y -= bullet.speed * delta
          }
        })
        game.bullets = game.bullets.filter(
          (bullet) => bullet.y > -20 && bullet.x > -10 && bullet.x < WIDTH + 10,
        )

        game.powerUpTimer -= delta
        if (!game.bossSpawned && game.powerUpTimer <= 0) {
          const powerUpKinds: PowerUpKind[] =
            game.weaponLevel < 3
              ? ['spread', 'rapid', 'shield', 'repair', 'bomb', 'bomb', 'homing', 'homing', 'laser', 'laser']
              : ['rapid', 'shield', 'repair', 'bomb', 'bomb', 'homing', 'homing', 'laser', 'laser']
          const firstDrop = game.firstPowerUpPending
          const kind = firstDrop
            ? 'laser'
            : powerUpKinds[Math.floor(Math.random() * powerUpKinds.length)]
          game.powerUps.push({
            x: firstDrop ? game.playerX : 34 + Math.random() * (WIDTH - 68),
            y: -16,
            speed: firstDrop ? 105 : 82,
            phase: Math.random() * Math.PI * 2,
            kind,
          })
          if (firstDrop) game.firstPowerUpPending = false
          game.powerUpTimer = 6 + Math.random() * 2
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
          playSound('powerup')
          if (powerUp.kind === 'spread') {
            if (game.weaponLevel < 3) {
              game.weaponLevel += 1
              setWeaponLevel(game.weaponLevel)
            } else {
              game.score += 100
            }
            makeExplosion(game, powerUp.x, powerUp.y, '#43ffcb')
          } else if (powerUp.kind === 'rapid') {
            game.rapidTimer = Math.min(16, game.rapidTimer + 8)
            makeExplosion(game, powerUp.x, powerUp.y, '#ffe04b')
          } else if (powerUp.kind === 'shield') {
            game.shieldTimer = Math.min(14, game.shieldTimer + 7)
            makeExplosion(game, powerUp.x, powerUp.y, '#42dcff')
          } else if (powerUp.kind === 'repair') {
            if (game.lives < 3) {
              game.lives += 1
              setLives(game.lives)
            } else {
              game.score += 100
            }
            makeExplosion(game, powerUp.x, powerUp.y, '#ff405c')
          } else if (powerUp.kind === 'bomb') {
            if (game.bombs < 5) {
              game.bombs += 1
              setBombs(game.bombs)
            } else {
              game.score += 100
            }
            makeExplosion(game, powerUp.x, powerUp.y, '#ff5c30')
          } else if (powerUp.kind === 'homing') {
            game.rocketAmmo = Math.min(30, game.rocketAmmo + 8)
            setRocketAmmo(game.rocketAmmo)
            makeExplosion(game, powerUp.x, powerUp.y, '#42dcff')
          } else {
            game.laserTimer = Math.min(20, game.laserTimer + 10)
            setLaserSeconds(Math.ceil(game.laserTimer))
            makeExplosion(game, powerUp.x, powerUp.y, '#ffe04b')
          }
        }
        game.powerUps = game.powerUps.filter(
          (powerUp) => powerUp.y < HEIGHT + 20,
        )

        if (
          !game.bossSpawned &&
          (game.score >= game.nextBossScore || game.levelElapsed >= 40)
        ) {
          game.bossSpawned = true
          const bossHealth = 90 + (game.level - 1) * 20
          game.boss = {
            kind: game.nextBossKind,
            x: WIDTH / 2,
            y: -30,
            hp: bossHealth,
            maxHp: bossHealth,
            shotTimer: 1.1,
          }
          setBossHealth(bossHealth)
          setBossMaxHealth(bossHealth)
          setBossName(BOSS_NAMES[game.nextBossKind])
          playSound('boss')
        }

        if (!game.bossSpawned) {
          game.spawnTimer -= delta
          if (game.spawnTimer <= 0) {
            const roll = Math.random()
            const kind: EnemyKind =
              roll < 0.32
                ? 'scout'
                : roll < 0.56
                  ? 'zigzag'
                  : roll < 0.79
                    ? 'hunter'
                    : 'tank'
            const baseSpeed =
              kind === 'scout'
                ? 168
                : kind === 'zigzag'
                  ? 126
                  : kind === 'hunter'
                    ? 94
                    : 62
            game.enemies.push({
              x: 30 + Math.random() * (WIDTH - 60),
              y: -24,
              speed: baseSpeed + Math.min(game.score / 70, 65) + (game.level - 1) * 8,
              hp: kind === 'tank' ? 4 : kind === 'hunter' ? 2 : 1,
              phase: Math.random() * Math.PI * 2,
              kind,
            })
            game.spawnTimer =
              Math.max(0.32, 0.96 - game.score / 5000 - (game.level - 1) * 0.04) +
              Math.random() * 0.3
          }
        }

        game.enemies.forEach((enemy) => {
          enemy.y += enemy.speed * delta
          if (enemy.kind === 'zigzag') {
            enemy.x += Math.sin(game.elapsed * 5 + enemy.phase) * 118 * delta
          } else if (enemy.kind === 'hunter') {
            enemy.x += Math.sign(game.playerX - enemy.x) * enemy.speed * 0.48 * delta
          } else {
            const sway = enemy.kind === 'tank' ? 18 : 30
            enemy.x += Math.sin(game.elapsed * 2.2 + enemy.phase) * sway * delta
          }
          enemy.x = Math.max(28, Math.min(WIDTH - 28, enemy.x))
        })

        const boss = game.boss
        if (boss) {
          if (boss.y < 112) {
            boss.y += 150 * delta
          } else {
            boss.x = WIDTH / 2 + Math.sin(game.elapsed * 0.9) * 112
            boss.shotTimer -= delta
            if (boss.shotTimer <= 0) {
              const aim = Math.atan2(game.playerY - boss.y, game.playerX - boss.x)
              const spreads =
                boss.kind === 'manta'
                  ? [-0.64, -0.32, 0, 0.32, 0.64]
                  : boss.kind === 'dreadnought'
                    ? [-0.15, 0.15]
                    : [-0.32, 0, 0.32]
              spreads.forEach((spread) => {
                const angle = aim + spread
                const speed = boss.kind === 'dreadnought' ? 230 : 180
                game.enemyBullets.push({
                  x: boss.x,
                  y: boss.y + 24,
                  vx: Math.cos(angle) * speed,
                  vy: Math.sin(angle) * speed,
                })
              })
              boss.shotTimer =
                boss.hp < boss.maxHp * 0.35
                  ? 0.48
                  : Math.max(0.55, 0.88 - (game.level - 1) * 0.025)
            }
          }
        }
        game.enemyBullets.forEach((bullet) => {
          bullet.x += bullet.vx * delta
          bullet.y += bullet.vy * delta
        })
        game.enemyBullets = game.enemyBullets.filter(
          (bullet) =>
            bullet.y < HEIGHT + 16 &&
            bullet.x > -16 &&
            bullet.x < WIDTH + 16,
        )

        for (let bulletIndex = game.bullets.length - 1; bulletIndex >= 0; bulletIndex -= 1) {
          const bullet = game.bullets[bulletIndex]
          const enemyIndex = game.enemies.findIndex(
            (enemy) =>
              Math.abs(enemy.x - bullet.x) <
                (enemy.kind === 'tank' ? 31 : enemy.kind === 'zigzag' ? 26 : 20) &&
              Math.abs(enemy.y - bullet.y) <
                (enemy.kind === 'tank' ? 20 : 16),
          )
          if (enemyIndex !== -1) {
            game.bullets.splice(bulletIndex, 1)
            const enemy = game.enemies[enemyIndex]
            enemy.hp -= bullet.damage ?? 1
            if (enemy.hp <= 0) {
              const color =
                enemy.kind === 'tank'
                  ? '#32d06f'
                  : enemy.kind === 'zigzag'
                    ? '#bd5cff'
                    : enemy.kind === 'hunter'
                      ? '#ffb52e'
                      : '#ff405c'
              makeExplosion(game, enemy.x, enemy.y, color)
              game.enemies.splice(enemyIndex, 1)
              game.score += enemy.kind === 'tank' ? 250 : enemy.kind === 'hunter' ? 150 : 100
              playSound('enemy')
            }
            continue
          }

          if (
            game.boss &&
            Math.abs(game.boss.x - bullet.x) < 80 &&
            Math.abs(game.boss.y - bullet.y) < 32
          ) {
            game.bullets.splice(bulletIndex, 1)
            game.boss.hp -= bullet.damage ?? 1
            if (bossHitSoundTimer <= 0) {
              playSound('boss-hit')
              bossHitSoundTimer = 0.14
            }
            game.particles.push({
              x: bullet.x,
              y: bullet.y,
              vx: (Math.random() - 0.5) * 40,
              vy: -25,
              life: 0.18,
              color: '#ffe04b',
            })
            if (game.boss.hp <= 0) {
              advanceLevel(game)
              break
            }
          }
        }

        const hitIndex = game.enemies.findIndex(
          (enemy) => Math.hypot(enemy.x - game.playerX, enemy.y - game.playerY) <
            (enemy.kind === 'tank' ? 34 : 26),
        )
        const enemyBulletIndex = game.enemyBullets.findIndex(
          (bullet) => Math.hypot(bullet.x - game.playerX, bullet.y - game.playerY) < 18,
        )
        if (
          statusRef.current === 'playing' &&
          (hitIndex !== -1 || enemyBulletIndex !== -1)
        ) {
          if (game.shieldTimer > 0) {
            game.shieldTimer = Math.max(0, game.shieldTimer - 1.4)
            if (hitIndex !== -1) {
              const hit = game.enemies.splice(hitIndex, 1)[0]
              makeExplosion(game, hit.x, hit.y, '#42dcff')
            } else {
              game.enemyBullets.splice(enemyBulletIndex, 1)
            }
          } else if (game.invulnerable <= 0) {
            if (hitIndex !== -1) {
              const hit = game.enemies.splice(hitIndex, 1)[0]
              makeExplosion(game, hit.x, hit.y, '#ff405c')
            } else {
              game.enemyBullets.splice(enemyBulletIndex, 1)
              makeExplosion(game, game.playerX, game.playerY, '#ff405c')
            }
            game.lives -= 1
            game.invulnerable = 1.35
            playSound('damage')
            setLives(game.lives)
            if (game.lives <= 0) {
              playSound('gameover')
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
          setRapidSeconds(Math.ceil(game.rapidTimer))
          setShieldSeconds(Math.ceil(game.shieldTimer))
          setLaserSeconds(Math.ceil(game.laserTimer))
          if (game.boss) setBossHealth(game.boss.hp)
          else if (!game.bossSpawned) setBossHealth(-1)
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
      if (audioContextRef.current) {
        void audioContextRef.current.close()
      }
    }
  }, [advanceLevel, playSound, startGame, triggerBomb])

  const message =
    status === 'ready'
      ? 'Pilote, spreman?'
      : 'Misija završena'

  return (
    <main className="game-page min-h-screen px-4 py-5 text-foreground sm:px-8 sm:py-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col">
        <header className="mb-6 flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Home aria-hidden="true" className="size-4" />
            Početna
          </a>
          <nav aria-label="Ostale igre" className="flex items-center gap-1 sm:gap-3">
            <a href="/snake" className="rounded-lg px-2 py-2 text-sm text-muted-foreground hover:text-foreground">
              <Gamepad2 aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Snake 3D</span>
            </a>
            <a href="/adventure" className="rounded-lg px-2 py-2 text-sm text-muted-foreground hover:text-foreground">
              <Compass aria-hidden="true" className="inline size-4 sm:mr-2" />
              <span className="hidden sm:inline">Avantura</span>
            </a>
            <a href="/arkanoid" className="rounded-lg px-2 py-2 text-sm text-muted-foreground hover:text-foreground">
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
          <div className="flex max-w-full flex-wrap justify-end gap-2 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              aria-label={soundEnabled ? 'Isključi zvuk' : 'Uključi zvuk'}
              aria-pressed={soundEnabled}
              onClick={toggleSound}
              className="size-12 shrink-0 border-cyan-300/20 bg-[#111735] p-0 text-cyan-100 hover:bg-cyan-300/10 hover:text-white"
            >
              {soundEnabled
                ? <Volume2 aria-hidden="true" className="size-5" />
                : <VolumeX aria-hidden="true" className="size-5" />}
            </Button>
            <div className="rounded-xl border border-cyan-300/20 bg-[#111735] px-4 py-3">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-200/65">Nivo</span>
              <span className="text-2xl font-bold tabular-nums text-cyan-100">{level}</span>
            </div>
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
            <Button
              type="button"
              variant="outline"
              onClick={triggerBomb}
              disabled={bombs === 0 || status !== 'playing'}
              aria-label={`Iskoristi bombu, preostalo: ${bombs}`}
              className="h-auto min-h-12 border-[#ff5c30]/30 bg-[#111735] px-3 py-2 text-[#ff9d75] hover:bg-[#ff5c30]/10 hover:text-white"
            >
              <Bomb aria-hidden="true" className="size-4" />
              <span className="text-xs font-bold">BOMBA {bombs}</span>
            </Button>
            {rocketAmmo > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-cyan-300/25 bg-[#111735] px-3 py-3 text-xs font-bold text-cyan-200">
                <Rocket aria-hidden="true" className="size-4" />
                RAKETE {rocketAmmo}
              </div>
            )}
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
            {(rapidSeconds > 0 || shieldSeconds > 0 || laserSeconds > 0) && (
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111735] px-3 py-3 text-[10px] font-bold uppercase tracking-wider">
                {rapidSeconds > 0 && (
                  <span className="text-[#ffe04b]">BRZO {rapidSeconds}s</span>
                )}
                {shieldSeconds > 0 && (
                  <span className="text-cyan-300">ŠTIT {shieldSeconds}s</span>
                )}
                {laserSeconds > 0 && (
                  <span className="text-[#fff1a8]">LASER {laserSeconds}s</span>
                )}
              </div>
            )}
            <div className="hidden min-w-24 rounded-xl border border-[#ffe04b]/20 bg-[#111735] px-4 py-3 sm:block sm:px-5">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#ffe04b]/65">Rekord</span>
              <span className="text-2xl font-bold tabular-nums text-[#ffe04b]">{best.toString().padStart(5, '0')}</span>
            </div>
          </div>
        </section>

        {bossHealth > 0 && (
          <div className="mx-auto mb-4 w-full max-w-[480px] rounded-lg border border-[#ff405c]/30 bg-[#111735] px-4 py-3">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em]">
              <span className="text-[#ff8999]">Boss {bossName}</span>
              <span className="text-[#ffe04b]">{bossHealth} / {bossMaxHealth}</span>
            </div>
            <div
              aria-label={`Boss zdravlje: ${bossHealth} od ${bossMaxHealth}`}
              className="h-2 overflow-hidden bg-[#2b1735]"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={bossMaxHealth}
              aria-valuenow={bossHealth}
            >
              <div
                className="h-full bg-gradient-to-r from-[#ff405c] via-[#bd5cff] to-[#ffe04b] transition-[width]"
                style={{ width: `${Math.max(0, Math.min(100, (bossHealth / bossMaxHealth) * 100))}%` }}
              />
            </div>
          </div>
        )}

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
            <div className={`absolute inset-0 flex items-center justify-center p-5 ${
              status === 'ready'
                ? 'bg-[#080b28]/75 backdrop-blur-[2px]'
                : 'bg-[#080b28]/20'
            }`}>
              <div className={`flex max-w-sm flex-col items-center rounded-2xl p-5 text-center ${
                status === 'ready'
                  ? ''
                  : 'border border-cyan-300/25 bg-[#080b28]/90 shadow-[0_0_32px_rgba(0,0,0,0.55)] backdrop-blur-sm'
              }`}>
                <span className="mb-4 flex size-14 items-center justify-center rounded-xl border border-cyan-300/25 bg-cyan-300/10 text-cyan-200 shadow-[0_0_26px_rgba(0,220,255,0.14)]">
                  {status === 'ready' ? <Zap aria-hidden="true" className="size-6" /> : <RotateCcw aria-hidden="true" className="size-6" />}
                </span>
                <h2 className="text-2xl font-bold tracking-wide text-white">{message}</h2>
                <p className="mt-2 text-sm leading-6 text-[#bdc9e6]">
                  {status === 'ready'
                    ? 'Počinješ sa bombom. Skupi laser, tracking rakete i dodatne nadogradnje dok prolaziš nivoe sa novim bossovima.'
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
              Strelice / WASD za kretanje, Space za pucanje i automatsko lansiranje tracking raketa. X ili dugme BOMBA čisti neprijatelje. Na telefonu prevlači brod.
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-wide">
              <span className="border border-[#43ffcb]/25 bg-[#43ffcb]/10 px-2 py-1 text-[#43ffcb]">Zeleno: širi rafal</span>
              <span className="border border-[#ffe04b]/25 bg-[#ffe04b]/10 px-2 py-1 text-[#ffe04b]">Žuto: brže pucanje</span>
              <span className="border border-cyan-300/25 bg-cyan-300/10 px-2 py-1 text-cyan-300">Plavo: štit</span>
              <span className="border border-[#ff405c]/25 bg-[#ff405c]/10 px-2 py-1 text-[#ff8999]">Crveno: život</span>
              <span className="border border-[#ff5c30]/25 bg-[#ff5c30]/10 px-2 py-1 text-[#ff9d75]">Narandžasto: bomba</span>
              <span className="border border-cyan-300/25 bg-cyan-300/10 px-2 py-1 text-cyan-200">Svetloplavo: tracking rakete</span>
              <span className="border border-[#ffe04b]/25 bg-[#ffe04b]/10 px-2 py-1 text-[#fff1a8]">Belo-žuto: laser</span>
              <span className="border border-[#43ffcb]/25 bg-[#43ffcb]/10 px-2 py-1 text-[#43ffcb]">Tirkizno: okca oružja</span>
            </div>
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
