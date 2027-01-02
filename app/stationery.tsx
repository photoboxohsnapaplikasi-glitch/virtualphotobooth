import { useId, type CSSProperties } from 'react'
import './stationery.css'

// Blossom and frond coordinates are local to this spray. The same drawing
// frames both the sample print and the opened guest book.
export function Bouquet({ className = '' }: { className?: string }) {
  const id = useId()
  const paint = (name: string) => 'url(#' + id + name + ')'
  return (
    <svg
      className={'bouquet ' + className}
      viewBox="0 0 320 330"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={id + 'leaf'} x2=".9" y2=".3">
          <stop stopColor="#737353" />
          <stop offset=".5" stopColor="#b7b898" />
          <stop offset="1" stopColor="#929b74" />
        </linearGradient>
        <linearGradient id={id + 'silk'} x2=".28" y2="1">
          <stop stopColor="#fff9f2" />
          <stop offset=".29" stopColor="#fee1df" />
          <stop offset=".83" stopColor="#dd8288" />
          <stop offset="1" stopColor="#aa4758" />
        </linearGradient>
        <linearGradient id={id + 'rose'} x2=".6" y2="1">
          <stop stopColor="#ffdade" />
          <stop offset=".35" stopColor="#f79ca9" />
          <stop offset="1" stopColor="#ae395d" />
        </linearGradient>
        <g id={id + 'sprout'}>
          <path fill={paint('leaf')} d="M0 0Q-21 -31 0 -62Q20 -24 0 0" />
          <path fill="none" stroke="#f4e3c7" d="M0 1 Q-3 -26 0 -54" />
        </g>
        <g id={id + 'petal'}>
          <path
            stroke="#9b435329"
            strokeWidth=".8"
            d="M0 2C-16 -5 -34 -29 -26 -49Q-24 -56 -15 -55Q-8 -67 2 -59Q7 -65 17 -56C42 -53 24 -10 0 2Z"
          />
          <path
            fill="none"
            stroke="#fff7ee"
            opacity=".47"
            strokeLinecap="round"
            d="M-1 -6Q-19 -30 -17 -47M3 -11Q12 -26 11 -48M7 -9Q20 -28 21 -43"
          />
        </g>
        <g id={id + 'peony'}>
          {[0, 52, 102, 154, 206, 257, 308].map((a, n) => (
            <use
              key={a}
              href={'#' + id + 'petal'}
              transform={
                'rotate(' + a + ') scale(' + (n % 2 ? 0.96 : 1.06) + ')'
              }
            />
          ))}
          {[22, 87, 142, 209, 271, 324].map((a) => (
            <use
              key={a}
              href={'#' + id + 'petal'}
              transform={'rotate(' + a + ') scale(.72)'}
            />
          ))}
          {[0, 72, 144, 216, 288].map((a) => (
            <use
              key={a}
              href={'#' + id + 'petal'}
              transform={'rotate(' + a + ') scale(.46)'}
            />
          ))}
          <circle r="10" fill="#a34754" />
          {Array.from({ length: 13 }, (_, i) => (
            <g key={i} transform={'rotate(' + i * 27.7 + ')'}>
              <path stroke="#d69e55" d="M0 0L0 -15" />
              <circle cy={-13 - (i % 4)} r="2" fill="#f8cd7d" />
            </g>
          ))}
        </g>
      </defs>
      <g stroke="#a0875e" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M12 321Q128 173 85 43M18 317Q90 200 215 94M11 323Q128 246 279 232M27 302Q59 257 44 142" />
        <path d="M56 261Q160 176 301 169M162 196Q206 172 219 137M216 182L268 133M140 167L135 68M136 106L174 56" />
      </g>
      {[
        [88, 64, -15],
        [94, 95, 25],
        [93, 144, -39],
        [88, 173, 30],
        [43, 175, -19],
        [46, 208, 10],
        [147, 161, 14],
        [171, 136, 72],
        [199, 110, 38],
        [139, 258, 65],
        [165, 252, 126],
        [201, 245, 70],
        [238, 237, 108],
        [90, 277, 112],
        [50, 294, 94],
      ].map(([x, y, r], i) => (
        <use
          key={i}
          href={'#' + id + 'sprout'}
          transform={
            'translate(' +
            x +
            ' ' +
            y +
            ') rotate(' +
            r +
            ') scale(' +
            (i % 2 ? 0.91 : 1.08) +
            ')'
          }
        />
      ))}
      {[
        [134, 68],
        [173, 56],
        [218, 137],
        [268, 133],
        [302, 168],
        [283, 232],
        [136, 93],
      ].map(([x, y], i) => (
        <g
          key={i}
          transform={'translate(' + x + ' ' + y + ') rotate(' + i * 31 + ')'}
        >
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse
              key={a}
              cy="-7"
              rx="4.2"
              ry="7"
              fill="#fffaf0"
              stroke="#d6ac86"
              strokeWidth=".8"
              transform={'rotate(' + a + ')'}
            />
          ))}
          <circle r="3" fill="#bb794c" />
        </g>
      ))}
      <g fill={paint('rose')}>
        <use
          href={'#' + id + 'peony'}
          transform="translate(86 170) rotate(16) scale(.57)"
        />
        <use
          href={'#' + id + 'peony'}
          transform="translate(196 216) rotate(33) scale(.7)"
        />
      </g>
      <use
        href={'#' + id + 'peony'}
        fill={paint('silk')}
        transform="translate(112 228) rotate(-20) scale(1.12)"
      />
    </svg>
  )
}
export function Ink({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={'inkTrace ' + className}
      viewBox="0 0 232 42"
      fill="none"
    >
      <path
        pathLength="1"
        d="M3 33 Q64 14 168 21 C152 3 175 -6 179 15 C194 -8 207 10 174 30 C158 39 158 17 228 24"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  )
}
export function Petals() {
  return (
    <div className="petalFall" aria-hidden="true">
      {[7, 83, 26, 65, 95, 38, 16, 74, 53, 90, 3, 48].map((x, i) => (
        <i
          key={x}
          style={
            {
              left: x + '%',
              '--wait': i * 0.11 + 's',
              '--drift': (i % 2 ? 1 : -1) * (12 + i * 3) + 'px',
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
