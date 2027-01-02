import { useEffect, useState, useRef } from 'react'
import { Camera, Video, Mic, Square, Upload } from './icons'
// Visualize the already-authorized stream without playing it back through the speaker.
function VoiceLevel({ stream }: { stream: MediaStream }) {
  const view = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = view.current
    const ctx = canvas?.getContext('2d')
    if (
      !canvas ||
      !ctx ||
      !window.AudioContext ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    let context: AudioContext | undefined
    let frame = 0
    try {
      context = new AudioContext()
      const analyser = context.createAnalyser()
      analyser.fftSize = 1024
      context.createMediaStreamSource(stream).connect(analyser)
      const samples = new Uint8Array(analyser.fftSize)
      const levels = new Float32Array(40)
      let last = -50
      function update(now: number) {
        frame = requestAnimationFrame(update)
        if (now - last < 50 || !ctx || !canvas) return
        last = now
        analyser.getByteTimeDomainData(samples)
        let peak = 0
        for (const sample of samples)
          peak = Math.max(peak, Math.abs(sample - 128))
        levels.copyWithin(0, 1)
        levels[levels.length - 1] = Math.min(1, peak / 70)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.fillStyle = '#a21b54'
        levels.forEach((level, i) => {
          const height = 6 + level * 94
          ctx.fillRect(12 * i, 52 - height / 2, 7, height)
        })
      }
      update(0)
    } catch {
      /* Recording is still available when audio analysis isn't supported. */
    }
    return () => {
      cancelAnimationFrame(frame)
      void context?.close().catch(() => {})
    }
  }, [stream])
  return <canvas width={480} height={104} ref={view} aria-hidden="true" />
}

export function Recorder({
  demo,
  video,
  done,
  recording,
}: {
  demo: boolean
  video: boolean
  done: (b: Blob) => void
  recording?: (on: boolean) => void
}) {
  const rec = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    view = useRef<HTMLVideoElement>(null),
    clock = useRef<number>(0),
    files = useRef<HTMLInputElement>(null),
    request = useRef(0),
    alive = useRef(true)
  const [error, err] = useState(''),
    [seconds, tick] = useState(0),
    [state, change] = useState('off')
  const max = video ? 10 : 15
  function stop() {
    request.current++
    clearInterval(clock.current)
    if (rec.current?.state === 'recording') rec.current.stop()
    stream.current?.getTracks().forEach((t) => t.stop())
    if (view.current) view.current.srcObject = null
    stream.current = null
  }
  useEffect(() => {
    alive.current = true
    function leave() {
      stop()
      change('off')
      recording?.(false)
    }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      alive.current = false
      stop()
    }
  }, [])
  function receive(b: Blob) {
    if (
      !b.size ||
      b.size > 12000000 ||
      !(
        video
          ? ['video/webm', 'video/mp4']
          : ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/wav']
      ).includes(b.type.split(';')[0])
    ) {
      err(
        'Pilih rekaman ' +
          (video ? 'MP4 atau WebM' : 'MP3, WAV, M4A, OGG atau WebM') +
          ' maksimal 12 MB.',
      )
      stop()
      change('off')
      return
    }
    stop()
    done(b)
  }
  async function open() {
    const token = ++request.current
    err('')
    change('loading')
    try {
      if (!window.MediaRecorder) throw Error()
      const s = await navigator.mediaDevices.getUserMedia({
        video: video
          ? {
              facingMode: 'user',
              width: { ideal: 960 },
              height: { ideal: 720 },
            }
          : false,
        audio: true,
      })
      if (!alive.current || token !== request.current) {
        s.getTracks().forEach((t) => t.stop())
        return
      }
      stream.current = s
      if (view.current) view.current.srcObject = s
      change('ready')
    } catch {
      if (token !== request.current) return
      stop()
      change('off')
      err('Akses perangkat belum tersedia. Periksa izin browser dan coba lagi.')
    }
  }
  function start() {
    try {
      const r = new MediaRecorder(stream.current!, {
          videoBitsPerSecond: 2300000,
        }),
        parts: Blob[] = []
      rec.current = r
      r.ondataavailable = (e) => parts.push(e.data)
      r.onstop = () => {
        if (rec.current !== r) return
        rec.current = null
        stop()
        if (alive.current) recording?.(false)
        if (alive.current)
          receive(new Blob(parts, { type: r.mimeType || parts[0]?.type }))
      }
      r.onerror = () => {
        if (rec.current !== r) return
        rec.current = null
        stop()
        if (alive.current) {
          recording?.(false)
          change('off')
          err('Perekaman terhenti. Silakan coba lagi.')
        }
      }
      r.start()
      recording?.(true)
      let t = 0
      tick(0)
      change('rec')
      clock.current = window.setInterval(() => {
        tick(++t)
        if (t >= max) stop()
      }, 1000)
    } catch {
      stop()
      change('off')
      err('Perekaman belum didukung. Coba browser lain.')
    }
  }
  return (
    <div className="recorder">
      <div className={'live ' + state}>
        {video && (
          <video
            ref={view}
            hidden={!['ready', 'rec'].includes(state)}
            muted
            playsInline
            autoPlay
          />
        )}
        {video && !['ready', 'rec'].includes(state) ? (
          <Video size={60} />
        ) : (
          !video && (
            <div className="voiceMeter">
              <Mic size={60} />
              {state === 'rec' && stream.current && (
                <VoiceLevel stream={stream.current} />
              )}
            </div>
          )
        )}
      </div>
      <p aria-live="polite">
        {state === 'rec'
          ? 'Merekam · ' + seconds + ' / ' + max + ' detik'
          : 'Durasi rekam hingga ' + max + ' detik'}
      </p>
      <div className="buttons">
        {state === 'rec' ? (
          <button className="btn navy" onClick={stop}>
            <Square />
            Selesai
          </button>
        ) : state === 'ready' ? (
          <button className="btn sun" onClick={start}>
            Mulai Rekam
          </button>
        ) : (
          <button
            disabled={state === 'loading'}
            className="btn navy"
            onClick={open}
          >
            {video ? <Camera /> : <Mic />}
            {state === 'loading'
              ? 'Menyiapkan…'
              : video
                ? 'Aktifkan Kamera'
                : 'Aktifkan Mikrofon'}
          </button>
        )}
        {!demo && state !== 'rec' && (
          <button
            disabled={state === 'loading'}
            className="btn outline"
            onClick={() => files.current?.click()}
          >
            <Upload />
            Unggah Rekaman
          </button>
        )}
      </div>
      <input
        type="file"
        ref={files}
        hidden
        accept={video ? 'video/mp4,video/webm' : 'audio/*'}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) receive(f)
          e.target.value = ''
        }}
      />
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
