import { useState } from 'react'
import { Camera, ChevronLeft, ChevronRight } from './icons'
import { photos, labels, Modal } from './shared'

export function Paw() {
  return (
    <svg aria-hidden="true" viewBox="0 0 38 34" fill="currentColor">
      <ellipse
        cx="5.4"
        cy="13.7"
        rx="4.1"
        ry="5.6"
        transform="rotate(-26 5.4 13.7)"
      />
      <ellipse
        cx="14.1"
        cy="6.7"
        rx="4.1"
        ry="5.9"
        transform="rotate(-14 14 7)"
      />
      <ellipse
        cx="24.6"
        cy="6.7"
        rx="4.1"
        ry="5.9"
        transform="rotate(14 25 7)"
      />
      <ellipse
        cx="32.7"
        cy="14.3"
        rx="4"
        ry="5.4"
        transform="rotate(28 33 14)"
      />
      <path d="M18.9 14.3c-4.9 0-6.6 4.2-10.6 8.2-5.2 5.2-1 11.8 4 10.2 4.7-1.4 8.3-1.9 13.2-.1 6.7 2.6 9.3-5.7 4.2-10.1-4.3-3.9-6-8.2-10.8-8.2Z" />
    </svg>
  )
}
function CandyHeart({ className }: { className: string }) {
  return (
    <svg
      className={'candyHeart ' + className}
      viewBox="0 0 72 68"
      aria-hidden="true"
    >
      <path
        d="M36 63C27 54 3 38 3 22 3 2 24-2 36 15 47-3 69 3 69 22 69 39 45 54 36 63Z"
        fill="currentColor"
        stroke="#19449a"
        strokeWidth="3.7"
        strokeLinejoin="round"
      />
      <path
        d="M13 22Q14 14 21 14"
        stroke="white"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}
function CameraShow() {
  const slides = [0, 1, 4, 3, 5]
  const [active, setActive] = useState(0),
    [zoom, setZoom] = useState(false),
    [mono, setMono] = useState(false)
  const pos = slides[active]
  const move = (d: number) =>
    setActive((a) => (a + d + slides.length) % slides.length)
  const filter = mono ? 'grayscale(1) contrast(1.06)' : 'none'
  const alt =
    pos === 0
      ? 'Pengantin berkacamata hitam tertawa di pesta kebun'
      : labels[pos]
  return (
    <div
      className="showCamera"
      role="region"
      aria-roledescription="karosel"
      aria-label="Contoh foto di kamera Oh Snap"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          move(e.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <CandyHeart className="heartOne" />
      <CandyHeart className="heartTwo" />
      <svg viewBox="0 0 85 83" className="flowerBadge" aria-hidden="true">
        <path
          d="M42 4C56 4 56 21 56 21C70 12 86 31 66 42C85 54 68 73 55 64C56 82 29 82 30 63C15 76 1 54 19 42C-1 30 18 11 30 21Q29 4 42 4Z"
          fill="#fffefa"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle
          cx="42.5"
          cy="42"
          r="12"
          fill="#ff7bb9"
          stroke="currentColor"
          strokeWidth="4"
        />
      </svg>
      <div className="device">
        <svg
          className="strap"
          aria-hidden="true"
          viewBox="0 0 138 254"
          fill="none"
        >
          <path
            d="M4 22 C67 7 104 28 102 76 C98 121 36 155 70 195 C90 218 123 199 114 167 C100 116 45 137 23 74 Q14 48 1 42"
            stroke="#19449a"
            strokeWidth="16"
          />
          <path
            d="M4 22 C67 7 104 28 102 76 C98 121 36 155 70 195 C90 218 123 199 114 167 C100 116 45 137 23 74 Q14 48 1 42"
            stroke="#fa78af"
            strokeWidth="9"
          />
        </svg>
        <div className="shutter" aria-hidden="true" />
        <div className="switchplate" aria-hidden="true" />
        <div className="shell">
          <button
            type="button"
            className="lcd"
            onClick={() => setZoom(true)}
            aria-label={'Perbesar foto ' + labels[pos]}
          >
            <img
              key={pos}
              style={{ filter }}
              src={photos[pos]}
              alt={alt}
              fetchPriority="high"
            />
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <div className="battery" aria-hidden="true">
              <b />
              <b />
              <b />
            </div>
            <div className="lcdIndex" aria-hidden="true">
              {'0' + (active + 1) + ' / 0' + slides.length}
            </div>
          </button>
          <div className="controls">
            <div className="speaker" aria-hidden="true">
              {Array.from({ length: 15 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
            <button
              type="button"
              className="dial"
              aria-label="Filter hitam putih"
              title="Filter hitam putih"
              aria-pressed={mono}
              onClick={() => setMono(!mono)}
            >
              <svg viewBox="0 0 44 40" aria-hidden="true">
                <path
                  d="M22 37C10 27 2 20 2 13C2 3 14-2 22 9C30-2 42 3 42 13C42 21 34 27 22 37Z"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div className="advance">
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={() => move(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={() => move(1)}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="deviceMark" aria-hidden="true">
              <span className="wordmark" />
            </div>
          </div>
        </div>
      </div>
      <img
        alt=""
        src="/kitty.webp"
        width="512"
        height="477"
        className="mascot"
      />
      <span className="srOnly" aria-live="polite">
        {labels[pos]}, foto {active + 1} dari {slides.length}
      </span>
      {zoom && (
        <Modal label="Contoh hasil photobooth" close={() => setZoom(false)}>
          <div className="photoDialog">
            <img src={photos[pos]} alt={alt} style={{ filter }} />
            <div>
              <button
                className="iconbtn"
                aria-label="Contoh sebelumnya"
                onClick={() => move(-1)}
              >
                <ChevronLeft />
              </button>
              <h3>{labels[pos]}</h3>
              <button
                className="iconbtn"
                aria-label="Contoh berikutnya"
                onClick={() => move(1)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
export default function Hero() {
  return (
    <section id="beranda" className="hero">
      <div className="wrap stage">
        <div className="copy">
          <div className="intro">
            <Paw />
            by Ohsnap
          </div>
          <h1>
            Virtual
            <br />
            <span>Photobooth</span>
          </h1>
          <p>
            Ajak semua tamu foto, rekam video, dan kirim ucapan langsung dari
            HP. Semua kenangan tersimpan di satu album acara.
          </p>
          <div className="buttons">
            <a href="/demo" className="btn navy">
              <Camera />
              Coba Demo
            </a>
            <a href="/booking" className="btn outline">
              Booking
            </a>
          </div>
        </div>
        <CameraShow />
      </div>
    </section>
  )
}
