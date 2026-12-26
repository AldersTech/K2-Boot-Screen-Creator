import { zipSync, strToU8, type Zippable } from 'fflate'
import { drawAt, FPS, H, INTRO_FRAMES, LOOP_FRAMES, W, type Design } from './render'
import { encodeSound, type Sound } from './audio'
import installSh from './installer/install.sh?raw'
import installCmd from './installer/install.cmd?raw'
import restoreCmd from './installer/restore.cmd?raw'
import printerSh from './installer/printer.sh?raw'

// The printer needs Unix line endings, Windows' command files their own,
// whatever this project was checked out with
const unix = (text: string) => strToU8(text.replace(/\r\n/g, '\n'))
const dos = (text: string) => strToU8(text.replace(/\r?\n/g, '\r\n'))

function encode(worker: Worker, picture: ImageBitmap) {
  return new Promise<Uint8Array>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => resolve(new Uint8Array(data))
    worker.onerror = () => reject(new Error('This browser could not make the pictures. Try Chrome.'))
    worker.postMessage(picture, [picture])
  })
}

export async function buildZip(
  design: Design, badge: HTMLCanvasElement, sound: Sound | null, name: string,
  progress: (done: number) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const total = INTRO_FRAMES + LOOP_FRAMES
  const root = `${name}/`
  const files: Zippable = {
    [root + 'install.sh']: unix(installSh),
    [root + 'install.cmd']: dos(installCmd),
    [root + 'restore.cmd']: dos(restoreCmd),
    [root + 'printer.sh']: unix(printerSh),
    [root + 'frames.txt']: strToU8(`${total}\n`),
    [root + 'boot-play/desc.txt']: strToU8(`${H} ${W} ${FPS}\np 1 0 part0\np 0 0 part1\n`),
  }
  const worker = new Worker(new URL('./jpeg.worker.ts', import.meta.url), { type: 'module' })
  try {
    for (let i = 0; i < total; i++) {
      drawAt(ctx, design, badge, i)
      const part = i < INTRO_FRAMES ? 'part0' : 'part1'
      // One running number over both parts, like Creality's own set
      const file = `pic_${String(i).padStart(3, '0')}.jpg`
      files[`${root}boot-play/${part}/${file}`] = await encode(worker, await createImageBitmap(canvas))
      progress((i + 1) / total)
    }
  } finally {
    worker.terminate()
  }
  if (sound) files[root + 'boot-play/boot.mp3'] = await encodeSound(sound)
  return new Blob([zipSync(files, { level: 0 }) as BlobPart], { type: 'application/zip' })
}
