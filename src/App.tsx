import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Download, ImageUp, Music, Play, RotateCcw, Square, X } from 'lucide-react'
import { drawAt, FPS, H, W, type Design } from './render'
import { ICONS, loadImage, makeBadge, type BadgeChoice, type Upload } from './badge'
import { decodeSound, MAX_SECONDS, trimSound, type Sound } from './audio'
import { buildZip } from './export'

const THEMES = [
  ['Orange', '#ff7a1a', '#0d0603'], ['Purple', '#a855f7', '#07040f'],
  ['Green', '#22c55e', '#020a06'], ['Red', '#ef4444', '#0c0304'],
  ['Cyan', '#22d3ee', '#02090c'], ['Gold', '#eab308', '#0b0902'],
  ['Pink', '#ec4899', '#0d030a'], ['White', '#cbd5e1', '#08090b'],
] as const

const WINDOWS = navigator.userAgent.includes('Windows')
const STORE = 'k2-bootscreen'
const DEFAULTS = {
  design: { accent: '#ff7a1a', background: '#0d0603', title: 'My K2', subtitle: 'Powered by Klipper' } as Design,
  badge: { kind: 'icon', icon: 'layers' } as BadgeChoice,
  host: '',
}

function loadSaved(): typeof DEFAULTS {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}')
    const badge = saved.badge && saved.badge.kind !== 'upload' ? saved.badge : DEFAULTS.badge
    return { design: { ...DEFAULTS.design, ...saved.design }, badge, host: saved.host ?? '' }
  } catch {
    return DEFAULTS
  }
}

function ColorField({ label, value, onChange }: {
  label: string; value: string; onChange: (value: string) => void
}) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  return (
    <label className="color">
      <span>{label}</span>
      <span className="color-row">
        <input type="color" aria-label={`${label} picker`} value={value} onChange={(e) => onChange(e.target.value)} />
        <input type="text" value={text} maxLength={7} spellCheck={false}
          onBlur={() => setText(value)}
          onChange={(e) => {
            setText(e.target.value)
            const hex = e.target.value.replace(/^#?/, '#')
            if (/^#[0-9a-f]{6}$/i.test(hex)) onChange(hex.toLowerCase())
          }} />
      </span>
    </label>
  )
}

function Slider({ label, value, min, max, step, show, onChange }: {
  label: string; value: number; min: number; max: number; step: number
  show: string; onChange: (value: number) => void
}) {
  return (
    <label className="slider">
      <span>{label}</span>
      <input type="range" {...{ min, max, step, value }} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{show}</output>
    </label>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2>{title}</h2>{children}</section>
}

export default function App() {
  const [saved] = useState(loadSaved)
  const [design, setDesign] = useState(saved.design)
  const [choice, setChoice] = useState(saved.badge)
  const [host, setHost] = useState(saved.host)
  const [upload, setUpload] = useState<Upload | null>(null)
  const [sound, setSound] = useState<Sound | null>(null)
  const [badge, setBadge] = useState<HTMLCanvasElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [done, setDone] = useState('') // folder name of the last download
  const [error, setError] = useState('')

  const canvas = useRef<HTMLCanvasElement>(null)
  const started = useRef(performance.now())
  const latest = useRef({ design, badge })
  latest.current = { design, badge }
  const player = useRef<{ ctx: AudioContext; run: number }>(null)
  const runs = useRef(0)

  const edit = (change: Partial<Design>) => setDesign((d) => ({ ...d, ...change }))
  const replay = () => { started.current = performance.now() }

  useEffect(() => {
    localStorage.setItem(STORE, JSON.stringify({ design, badge: choice, host }))
  }, [design, choice, host])
  useEffect(() => setDone(''), [design, choice, upload, sound])

  useEffect(() => {
    let current = true
    const build = () => makeBadge(design, choice, upload)
      .then((b) => current && setBadge(b), (e: Error) => current && setError(e.message))
    build()
    // Draw a letter again once the font has arrived
    document.fonts.load('700 40px "Chakra Petch"').then(() => current && build())
    return () => { current = false }
  }, [design, choice, upload])

  useEffect(() => {
    let id = 0
    const tick = () => {
      const ctx = canvas.current?.getContext('2d')
      const frame = Math.max(0, Math.floor(((performance.now() - started.current) / 1000) * FPS))
      if (ctx) drawAt(ctx, latest.current.design, latest.current.badge, frame)
      id = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(id)
  }, [])

  const stop = () => {
    runs.current++
    player.current?.ctx.close()
    player.current = null
    setPlaying(false)
  }
  const play = async () => {
    if (!sound) return
    stop()
    const run = runs.current
    const buffer = await trimSound(sound)
    if (run !== runs.current) return
    const ctx = new AudioContext()
    player.current = { ctx, run }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.onended = () => run === runs.current && stop()
    source.start()
    replay()
    setPlaying(true)
  }
  const editSound = (change: Partial<Sound>) => {
    stop()
    setSound((s) => s && { ...s, ...change })
  }

  const pickImage = async (file?: File) => {
    if (!file) return
    setError('')
    const url = URL.createObjectURL(file)
    try {
      setUpload({ image: await loadImage(url), name: file.name, zoom: 1, x: 0, y: 0 })
      setChoice({ kind: 'upload' })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  const pickSound = async (file?: File) => {
    if (!file) return
    setError('')
    stop()
    try {
      setSound(await decodeSound(file))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const save = async () => {
    setError('')
    setDone('')
    setProgress(0)
    // A name of its own, or a second download would unzip next to the first
    // one and the command below would install the old design
    const now = new Date()
    const stamp = [now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()]
      .map((n) => String(n).padStart(2, '0')).join('')
    const name = `k2-bootscreen-${stamp}`
    try {
      await document.fonts.ready
      const zip = await buildZip(design, await makeBadge(design, choice, upload), sound, name, setProgress)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(zip)
      link.download = `${name}.zip`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      setDone(name)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setProgress(null)
    }
  }

  const address = /^[\w.-]+$/.test(host) ? host : 'PRINTER_ADDRESS'

  return (
    <div className="app">
      <main>
        <header>
          <h1>K2 Boot Screen Maker</h1>
          <button type="button" onClick={replay}><RotateCcw size={16} /> Replay intro</button>
        </header>
        <div className="screen">
          <canvas ref={canvas} width={W} height={H} role="img"
            aria-label={`Boot screen preview: ${design.title}, ${design.subtitle}`} />
        </div>
        <p className="note">This is how it looks on the printer. The intro plays once, then it loops until the touchscreen is ready.</p>

        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="primary" onClick={save} disabled={progress !== null || !badge}>
          <Download size={18} />
          {progress === null ? 'Download boot screen' : `Making pictures… ${Math.round(progress * 100)}%`}
        </button>

        {done && (
          <div className="install">
            <h2>Put it on the printer</h2>
            {WINDOWS ? (
              <ol>
                <li>Right-click <strong>{done}.zip</strong> in your Downloads folder and choose Extract All.</li>
                <li>Open the extracted folder and double-click <strong>install.cmd</strong> while nothing is printing.</li>
                <li>Type the printer's address and password when it asks. It saves the current boot screen first.</li>
              </ol>
            ) : (
              <>
                <label>Printer address
                  <input type="text" value={host} placeholder="192.168.1.50" spellCheck={false}
                    onChange={(e) => setHost(e.target.value.trim())} />
                </label>
                <p>Unzip the download, then run this in Terminal while nothing is printing. It asks for the printer's password and saves the current boot screen first.</p>
                <pre>sh ~/Downloads/{done}/install.sh {address}</pre>
              </>
            )}
            <p>To undo it, {WINDOWS
              ? <>double-click <strong>restore.cmd</strong> in the same folder.</>
              : <>add <code>restore</code> to the end of that line.</>}</p>
          </div>
        )}
      </main>

      <aside>
        <Section title="Color">
          <div className="themes">
            {THEMES.map(([name, accent, background]) => (
              <button type="button" key={name} title={name} aria-label={name}
                aria-pressed={design.accent === accent && design.background === background}
                style={{ background: `linear-gradient(135deg, ${accent} 50%, ${background} 50%)` }}
                onClick={() => edit({ accent, background })} />
            ))}
          </div>
          <div className="pair">
            <ColorField label="Main color" value={design.accent} onChange={(accent) => edit({ accent })} />
            <ColorField label="Background" value={design.background} onChange={(background) => edit({ background })} />
          </div>
        </Section>

        <Section title="Center icon">
          <div className="icons">
            {Object.entries(ICONS).map(([icon, { label, Icon }]) => (
              <button type="button" key={icon} title={label} aria-label={label}
                aria-pressed={choice.kind === 'icon' && choice.icon === icon}
                onClick={() => setChoice({ kind: 'icon', icon })}><Icon size={22} /></button>
            ))}
          </div>
          <label>Or use letters
            <input type="text" maxLength={3} placeholder="Up to 3, like K2"
              value={choice.kind === 'letter' ? choice.letter : ''}
              onChange={(e) => setChoice(e.target.value
                ? { kind: 'letter', letter: e.target.value } : DEFAULTS.badge)} />
          </label>
          <label className="file"><ImageUp size={18} /> {upload ? 'Choose another image' : 'Upload your own image'}
            <input type="file" accept="image/*" onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {upload && choice.kind !== 'upload' && (
            <button type="button" onClick={() => setChoice({ kind: 'upload' })}>Use {upload.name}</button>
          )}
          {upload && choice.kind === 'upload' && (
            <div className="sliders">
              <Slider label="Zoom" min={0.4} max={3} step={0.05} value={upload.zoom}
                show={`${Math.round(upload.zoom * 100)}%`} onChange={(zoom) => setUpload({ ...upload, zoom })} />
              <Slider label="Left / right" min={-1} max={1} step={0.02} value={upload.x}
                show={String(Math.round(upload.x * 100))} onChange={(x) => setUpload({ ...upload, x })} />
              <Slider label="Up / down" min={-1} max={1} step={0.02} value={upload.y}
                show={String(Math.round(upload.y * 100))} onChange={(y) => setUpload({ ...upload, y })} />
            </div>
          )}
        </Section>

        <Section title="Text">
          <label>Text line 1
            <input type="text" maxLength={40} value={design.title} onChange={(e) => edit({ title: e.target.value })} />
          </label>
          <label>Sub text line
            <input type="text" maxLength={60} value={design.subtitle} onChange={(e) => edit({ subtitle: e.target.value })} />
          </label>
        </Section>

        <Section title="Startup sound">
          {!sound && <p className="note">Without a file, the printer keeps the sound it has now.</p>}
          <label className="file"><Music size={18} /> {sound ? 'Choose another sound' : 'Upload a sound'}
            <input type="file" accept="audio/*" onChange={(e) => { pickSound(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {sound && (
            <>
              <div className="sound">
                <span title={sound.name}>{sound.name}</span>
                <button type="button" onClick={playing ? stop : play}>
                  {playing ? <><Square size={14} /> Stop</> : <><Play size={14} /> Play</>}
                </button>
                <button type="button" aria-label="Remove sound" title="Remove sound"
                  onClick={() => { stop(); setSound(null) }}><X size={16} /></button>
              </div>
              <div className="sliders">
                <Slider label="Start at" min={0} max={Math.max(0, sound.buffer.duration - 0.5)} step={0.1}
                  value={sound.start} show={`${sound.start.toFixed(1)} s`}
                  onChange={(start) => editSound({ start })} />
                <Slider label="Length" min={0.5} max={MAX_SECONDS} step={0.1} value={sound.length}
                  show={`${Math.min(sound.length, sound.buffer.duration - sound.start).toFixed(1)} s`}
                  onChange={(length) => editSound({ length })} />
                <Slider label="Volume" min={0} max={1.5} step={0.05} value={sound.volume}
                  show={`${Math.round(sound.volume * 100)}%`} onChange={(volume) => editSound({ volume })} />
              </div>
            </>
          )}
        </Section>
      </aside>
    </div>
  )
}
