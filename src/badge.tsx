// The round picture in the middle: a built-in icon, a letter, or an upload.
import { renderToStaticMarkup } from 'react-dom/server'
import {
  Bot, Box, Cat, Cpu, Crown, Flame, Gamepad2, Ghost, Hammer, Heart, Layers, Rocket, Skull, Star,
  Wrench, Zap, type LucideIcon,
} from 'lucide-react'
import { palette, type Design } from './render'

const SIZE = 600

export const ICONS: Record<string, { label: string; Icon: LucideIcon }> = {
  layers: { label: 'Layers', Icon: Layers }, box: { label: 'Cube', Icon: Box },
  flame: { label: 'Flame', Icon: Flame }, zap: { label: 'Bolt', Icon: Zap },
  rocket: { label: 'Rocket', Icon: Rocket }, skull: { label: 'Skull', Icon: Skull },
  ghost: { label: 'Ghost', Icon: Ghost }, bot: { label: 'Robot', Icon: Bot },
  cpu: { label: 'Chip', Icon: Cpu }, wrench: { label: 'Wrench', Icon: Wrench },
  hammer: { label: 'Hammer', Icon: Hammer }, gamepad: { label: 'Gamepad', Icon: Gamepad2 },
  crown: { label: 'Crown', Icon: Crown }, star: { label: 'Star', Icon: Star },
  heart: { label: 'Heart', Icon: Heart }, cat: { label: 'Cat', Icon: Cat },
}

export interface Upload { image: HTMLImageElement; name: string; zoom: number; x: number; y: number }
export type BadgeChoice =
  | { kind: 'icon'; icon: string }
  | { kind: 'letter'; letter: string }
  | { kind: 'upload' }

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('That file could not be read as an image.'))
    image.src = src
  })
}

export async function makeBadge(design: Design, choice: BadgeChoice, upload: Upload | null) {
  const { bg, strong } = palette(design)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')!
  const mid = SIZE / 2
  ctx.beginPath()
  ctx.arc(mid, mid, mid - 4, 0, Math.PI * 2)
  ctx.save()
  ctx.clip()
  ctx.fillStyle = `rgb(${bg.map((v) => Math.round(v * 0.6)).join()})`
  if (strong[0] < 100) ctx.fillStyle = `rgb(${bg.join()})`
  ctx.fillRect(0, 0, SIZE, SIZE)

  if (choice.kind === 'upload' && upload) {
    const { image, zoom, x, y } = upload
    // An SVG can come without a size of its own
    const w = image.naturalWidth || SIZE
    const h = image.naturalHeight || SIZE
    const scale = (SIZE / Math.min(w, h)) * zoom
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, mid - (w * scale) / 2 + x * mid, mid - (h * scale) / 2 + y * mid,
      w * scale, h * scale)
  } else if (choice.kind === 'letter') {
    ctx.fillStyle = `rgb(${strong.join()})`
    const text = choice.letter
    let size = 380
    ctx.font = `700 ${size}px "Chakra Petch", sans-serif`
    const width = ctx.measureText(text).width
    if (width > 400) ctx.font = `700 ${(size = (size * 400) / width)}px "Chakra Petch", sans-serif`
    ctx.textAlign = 'center'
    const box = ctx.measureText(text)
    ctx.fillText(text, mid, mid + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
  } else if (choice.kind === 'icon') {
    const { Icon } = ICONS[choice.icon] ?? ICONS.layers
    const svg = renderToStaticMarkup(
      <Icon size={330} strokeWidth={1.4} color={`rgb(${strong.join()})`} />)
    ctx.drawImage(await loadImage('data:image/svg+xml,' + encodeURIComponent(svg)), mid - 165, mid - 165, 330, 330)
  }
  ctx.restore()
  ctx.strokeStyle = design.accent
  ctx.lineWidth = 14
  ctx.beginPath()
  ctx.arc(mid, mid, mid - 11, 0, Math.PI * 2)
  ctx.stroke()
  return canvas
}
