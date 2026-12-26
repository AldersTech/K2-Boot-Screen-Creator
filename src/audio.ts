// Any audio file in, the printer's own format out: 44.1 kHz stereo MP3, 128 kbps.
import { Mp3Encoder } from '@breezystack/lamejs'

const RATE = 44100
export const MAX_SECONDS = 10

export interface Sound {
  name: string
  buffer: AudioBuffer
  start: number
  length: number
  volume: number
}

export async function decodeSound(file: File): Promise<Sound> {
  const ctx = new OfflineAudioContext(2, 1, RATE)
  let buffer: AudioBuffer
  try {
    buffer = await ctx.decodeAudioData(await file.arrayBuffer())
  } catch {
    throw new Error('That file could not be read as audio. Try an MP3, WAV or M4A.')
  }
  return { name: file.name, buffer, start: 0, length: Math.min(8, buffer.duration), volume: 1 }
}

/** The chosen part, at the chosen volume, with a short fade at the end. */
export async function trimSound({ buffer, start, length, volume }: Sound) {
  const seconds = Math.min(length, buffer.duration - start)
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(seconds * RATE)), RATE)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, 0)
  gain.gain.setValueAtTime(volume, Math.max(0, seconds - 0.4))
  gain.gain.linearRampToValueAtTime(0, seconds)
  source.connect(gain).connect(ctx.destination)
  source.start(0, start, seconds)
  return ctx.startRendering()
}

const toInt16 = (samples: Float32Array) =>
  Int16Array.from(samples, (v) => Math.max(-1, Math.min(1, v)) * 32767)

export async function encodeSound(sound: Sound) {
  const audio = await trimSound(sound)
  const left = toInt16(audio.getChannelData(0))
  const right = toInt16(audio.getChannelData(1))
  const encoder = new Mp3Encoder(2, RATE, 128)
  const chunks: Uint8Array[] = []
  for (let i = 0; i < left.length; i += 1152) {
    chunks.push(new Uint8Array(encoder.encodeBuffer(left.subarray(i, i + 1152), right.subarray(i, i + 1152))))
  }
  chunks.push(new Uint8Array(encoder.flush()))
  return new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer())
}
