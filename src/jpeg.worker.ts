// JPEG encoding runs here because on the page itself the browser puts it off
// until it is idle, which the running preview prevents (0.3 s a picture
// there, about 7 ms here).
import { H, W } from './render'

const canvas = new OffscreenCanvas(H, W)
const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
// The K2's panel is mounted on its side: every picture is a quarter turn clockwise
ctx.translate(H, 0)
ctx.rotate(Math.PI / 2)

// The sets known to play well have pictures of 16 to 31 KB. Safari's engine
// makes them twice that at the same quality setting, so go by size.
const MAX_BYTES = 36000
let quality = 0.86

self.onmessage = async ({ data }: MessageEvent<ImageBitmap>) => {
  ctx.drawImage(data, 0, 0)
  data.close()
  let blob = await canvas.convertToBlob({ type: 'image/jpeg', quality })
  while (blob.size > MAX_BYTES && quality > 0.4) {
    quality -= 0.06
    blob = await canvas.convertToBlob({ type: 'image/jpeg', quality })
  }
  if (blob.type !== 'image/jpeg') throw new Error('No JPEG support')
  const bytes = await blob.arrayBuffer()
  self.postMessage(bytes, { transfer: [bytes] })
}
