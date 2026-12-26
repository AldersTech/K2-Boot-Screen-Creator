// Draws the boot animation. The preview and the export share this code, so
// what you see is what the printer plays.

export const W = 800
export const H = 480
export const FPS = 30
export const INTRO_FRAMES = 90 // part0, played once
export const LOOP_FRAMES = 72 // part1, repeated until the touchscreen loads

const CX = W / 2
const CY = 200
const BADGE = 296
const FONT = '"Chakra Petch", system-ui, sans-serif'

type RGB = [number, number, number]

export interface Design {
  accent: string
  background: string
  title: string
  subtitle: string
}

interface FrameState {
  scale: number
  bright: number
  ring: number
  ringGlow: number
  traces: number
  title: number
  subtitle: number
  halo: number
  orbit?: number
  sweep?: number
}

export const toRgb = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]
const clamp = (t: number) => Math.max(0, Math.min(1, t))
const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3
const mix = (a: RGB, b: RGB, t: number): RGB =>
  a.map((v, i) => Math.round(v + (b[i] - v) * clamp(t))) as RGB
const css = (c: RGB, alpha = 1) => `rgba(${c[0]},${c[1]},${c[2]},${alpha})`

function luminance(c: RGB) {
  const [r, g, b] = c.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: RGB, b: RGB) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** The colours used for text, nudged until they can be read on the background. */
export function palette(design: Design) {
  const bg = toRgb(design.background)
  const accent = toRgb(design.accent)
  const dark = contrast([255, 255, 255], bg) >= contrast([0, 0, 0], bg)
  const strong: RGB = dark ? [245, 247, 250] : [16, 18, 22]
  let text = accent
  for (let t = 0; contrast(text, bg) < 4.5 && t <= 1; t += 0.1) text = mix(accent, strong, t)
  return { bg, accent, strong, text }
}

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Trace { points: [number, number][]; at: number; pad: boolean }

/** Circuit lines that run outwards from the badge, each lighting up in turn. */
const TRACES: Trace[] = (() => {
  const rnd = random(11)
  return Array.from({ length: 28 }, (_, k) => {
    const angle = ((k + rnd() * 0.8) / 28) * Math.PI * 2
    const r = BADGE / 2 + 18
    let x = CX + r * Math.cos(angle)
    let y = CY + r * Math.sin(angle)
    const points: [number, number][] = [[x, y]]
    let across = rnd() < 0.5
    const segments = 2 + Math.floor(rnd() * 3)
    for (let i = 0; i < segments && x > 0 && x < W && y > 0 && y < H; i++) {
      const length = 40 + rnd() * 100
      if (across) x += length * Math.sign(Math.cos(angle) || 1)
      else y += length * Math.sign(Math.sin(angle) || 1)
      points.push([x, y])
      across = !across
    }
    return { points, at: 0.15 + rnd() * 0.7, pad: rnd() < 0.7 }
  })
})()

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number) {
  ctx.font = `${weight} ${size}px ${FONT}`
  const width = ctx.measureText(text).width
  if (width > W - 80) ctx.font = `${weight} ${Math.floor((size * (W - 80)) / width)}px ${FONT}`
}

function drawFrame(
  ctx: CanvasRenderingContext2D, design: Design, badge: CanvasImageSource | null, s: FrameState,
) {
  const { bg, accent, strong, text } = palette(design)
  ctx.globalAlpha = 1
  ctx.filter = 'none'
  ctx.fillStyle = css(bg)
  ctx.fillRect(0, 0, W, H)
  const lift = ctx.createRadialGradient(CX, CY, 40, CX, CY, 420)
  lift.addColorStop(0, css(accent, 0.14))
  lift.addColorStop(1, css(accent, 0))
  ctx.fillStyle = lift
  ctx.fillRect(0, 0, W, H)

  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  for (const trace of TRACES) {
    const a = easeOut((s.traces - trace.at) / 0.12)
    if (a <= 0) continue
    ctx.strokeStyle = ctx.fillStyle = css(accent, 0.45 * a)
    ctx.beginPath()
    trace.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
    if (trace.pad) {
      const [x, y] = trace.points[trace.points.length - 1]
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Quiet area behind the text, so no line runs through the letters
  if (design.title || design.subtitle) {
    ctx.save()
    ctx.translate(CX, 418)
    ctx.scale(1, 0.17)
    const quiet = ctx.createRadialGradient(0, 0, 200, 0, 0, 390)
    quiet.addColorStop(0, css(bg, 0.94))
    quiet.addColorStop(1, css(bg, 0))
    ctx.fillStyle = quiet
    ctx.fillRect(-CX, -390, W, 780)
    ctx.restore()
  }

  const size = BADGE * s.scale
  const radius = size / 2 + 10
  if (s.halo > 0) {
    const halo = ctx.createRadialGradient(CX, CY, size * 0.4, CX, CY, size * 0.78)
    halo.addColorStop(0, css(accent, 0.45 * s.halo))
    halo.addColorStop(1, css(accent, 0))
    ctx.fillStyle = halo
    ctx.fillRect(CX - size, 0, size * 2, H)
  }
  if (badge) {
    ctx.globalAlpha = clamp(s.bright)
    ctx.drawImage(badge, CX - size / 2, CY - size / 2, size, size)
    ctx.globalAlpha = 1
  }

  const dot = (angle: number, radii: [number, number][]) => {
    const x = CX + radius * Math.cos(angle)
    const y = CY + radius * Math.sin(angle)
    for (const [r, a] of radii) {
      ctx.fillStyle = css(mix(accent, strong, 0.55), a)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  if (s.ringGlow > 0) {
    ctx.strokeStyle = css(accent, 0.6 * s.ringGlow)
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(CX, CY, radius, 0, Math.PI * 2)
    ctx.stroke()
  }
  if (s.ring > 0 && s.ring <= 1) {
    const end = -Math.PI / 2 + Math.PI * 2 * s.ring
    for (const [width, a] of [[9, 0.16], [5, 0.43], [2, 1]]) {
      ctx.strokeStyle = css(accent, a)
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.arc(CX, CY, radius, end - 0.7, end)
      ctx.stroke()
    }
    dot(end, [[5, 0.9]])
  }
  if (s.orbit !== undefined) {
    dot(-Math.PI / 2 + Math.PI * 2 * s.orbit, [[14, 0.16], [8, 0.43], [4, 1]])
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (design.title && s.title > 0) {
    fitFont(ctx, design.title, 700, 38)
    ctx.fillStyle = css(strong, s.title)
    ctx.fillText(design.title, CX, 397)
  }
  if (design.subtitle && s.subtitle > 0) {
    fitFont(ctx, design.subtitle, 500, 22)
    ctx.fillStyle = css(text, s.subtitle)
    ctx.fillText(design.subtitle, CX, 431)
  }

  if (s.sweep !== undefined) {
    const x0 = CX - 150
    const x1 = CX + 150
    const x = x0 + (x1 - x0) * s.sweep
    ctx.fillStyle = css(accent, 0.25)
    ctx.fillRect(x0, 460, x1 - x0, 2)
    for (const [r, a] of [[34, 0.18], [16, 0.45], [6, 1]]) {
      ctx.fillStyle = css(accent, a)
      const left = Math.max(x0, x - r)
      ctx.fillRect(left, 459, Math.min(x1, x + r) - left, 3)
    }
  }
}

const FLICKER = [0, 0, 0.5, 0.1, 0, 0.8, 0.3, 0.9, 0.55, 1, 0.75, 1]

/** Frame number `i`, counted from the start of the intro. */
export function drawAt(
  ctx: CanvasRenderingContext2D, design: Design, badge: CanvasImageSource | null, i: number,
) {
  if (i < INTRO_FRAMES) {
    const t = i / (INTRO_FRAMES - 1)
    const grow = easeOut(t / 0.55)
    drawFrame(ctx, design, badge, {
      scale: 0.72 + 0.28 * grow,
      bright: FLICKER[i] ?? 1,
      ring: t >= 0.1 && t <= 0.55 ? (t - 0.1) / 0.45 : 0,
      ringGlow: easeOut((t - 0.5) / 0.2) * 0.6,
      traces: t,
      title: easeOut((t - 0.45) / 0.3),
      subtitle: easeOut((t - 0.65) / 0.3),
      halo: 0.45 * easeOut((t - 0.3) / 0.5),
    })
    return
  }
  const t = ((i - INTRO_FRAMES) % LOOP_FRAMES) / LOOP_FRAMES
  const breathe = 0.5 - 0.5 * Math.cos(2 * Math.PI * t)
  drawFrame(ctx, design, badge, {
    scale: 1, bright: 1, ring: 0, traces: 1, title: 1, subtitle: 1,
    ringGlow: 0.6 + 0.3 * breathe,
    halo: 0.45 + 0.35 * breathe,
    orbit: t,
    sweep: breathe,
  })
}
