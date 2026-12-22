import React, { useLayoutEffect, useRef, useState } from 'react'
import { fmtPct0 } from './cinemaModel'

// Shared look for the Cinema Target pages: dark slate (the header colour), cream
// page, white cards with a hairline border, and the brand gold as the ONLY accent.
// Red/green appear solely as coloured text (▲/▼) on growth and variance numbers.
export const SLATE = '#231f20' // header ribbon colour
export const GOLD = '#c7952e'
export const GOLD_LIGHT = '#fff0cf'
export const BORDER = '#e3e0d8'
export const MUTED = '#85827b'
export const NAVY = '#172433' // dashboard dark slate (text on sand)
// Light sand: the cream page colour (#faf8f4) ~5% darker, same warm hue.
export const SAND = '#f0ebe0'
export const SAND_BORDER = '#d9d0bc'
export const TRACK = '#e2ddd3' // light grey progress-bar track
export const NEUTRAL_LINE = '#9a9890' // connector lines

// Growth as coloured text with an arrow (no pill). `onDark` swaps to the pale
// palette tints so the number stays legible on the slate banner.
export function GrowthText({ value, onDark = false, className = '' }) {
  if (value == null) return <span className={`${onDark ? 'text-white/60' : 'text-warmgray-muted'} ${className}`}>N/A</span>
  const up = value >= 0
  const color = onDark ? (up ? 'text-teal-light' : 'text-coral-light') : up ? 'text-teal-dark' : 'text-coral-dark'
  return (
    <span className={`whitespace-nowrap tabular-nums ${color} ${className}`}>
      {up ? '▲' : '▼'} {fmtPct0(Math.abs(value))}
    </span>
  )
}

// Thin progress bar against 100%. value null => empty track.
export function Bar({ value, track = TRACK, height = 6 }) {
  const w = value == null ? 0 : Math.max(0, Math.min(100, value))
  return (
    <div className="w-full rounded-full overflow-hidden" style={{ background: track, height }}>
      <div className="h-full rounded-full" style={{ width: `${w}%`, background: GOLD }} />
    </div>
  )
}

// Inline SVG icons (no glyphs, no image files).
export function TicketIcon({ size = '28px', color = GOLD, filled = false }) {
  // filled = the banner version: solid gold ticket tilted like the reference.
  return (
    <svg style={{ width: size, height: size, transform: filled ? 'rotate(-40deg)' : undefined }} viewBox="0 0 24 24" fill={filled ? 'url(#tkt)' : 'none'} stroke={filled ? '#8a5f12' : color} strokeWidth={filled ? 0.9 : 1.8} strokeLinejoin="round" aria-hidden="true">
      {filled && (
        <defs>
          <linearGradient id="tkt" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f0c254" />
            <stop offset="1" stopColor="#c7952e" />
          </linearGradient>
        </defs>
      )}
      <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.2a1.8 1.8 0 0 0 0 3.6V16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.2a1.8 1.8 0 0 0 0-3.6V8z" />
      <path d="M14 6v12" strokeDasharray="1.8 2.2" />
      {filled && <path d="M6.2 9.2h4.6M6.2 12h4.6M6.2 14.8h4.6" stroke="#8a5f12" strokeWidth="0.8" strokeLinecap="round" />}
    </svg>
  )
}

export function PinIcon({ size = '16px', color = GOLD }) {
  return (
    <svg style={{ width: size, height: size }} viewBox="0 0 24 24" fill={color} aria-hidden="true">
      <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
    </svg>
  )
}

// Subtle rows of cinema seats along the bottom of the dark brand block.
export function SeatRows({ className = '' }) {
  const rows = [0, 1]
  return (
    <svg className={className} viewBox="0 0 240 34" preserveAspectRatio="xMinYMax slice" aria-hidden="true">
      {rows.map((r) =>
        Array.from({ length: 16 - r }, (_, i) => (
          <rect key={`${r}-${i}`} x={6 + i * 15 + r * 7} y={4 + r * 15} width={11} height={10} rx={3.5} fill={GOLD} opacity={r === 0 ? 0.14 : 0.22} />
        ))
      )}
    </svg>
  )
}

// Width of the page area WITHOUT the vertical scrollbar. `100vw` includes the scrollbar, so any
// element sized with vw overflows sideways by the scrollbar width whenever the page scrolls
// vertically; this is the real client width instead (updates on resize and when a scrollbar appears).
export function useClientWidth() {
  const [w, setW] = useState(() => document.documentElement.clientWidth)
  useLayoutEffect(() => {
    const measure = () => setW(document.documentElement.clientWidth)
    measure()
    window.addEventListener('resize', measure)
    const ro = new ResizeObserver(measure)
    ro.observe(document.documentElement)
    return () => {
      window.removeEventListener('resize', measure)
      ro.disconnect()
    }
  }, [])
  return w
}

// Breakout style shared by the landing and detail pages: ~96% of the client width, centred on the
// viewport, inside the 1400px page container. Everything is derived from the client width (no vw).
export function breakoutStyle(w, sidePct = 2) {
  const vw = w / 100
  return { width: `${vw * (100 - 2 * sidePct)}px`, marginLeft: `calc(50% - ${vw * 50}px + ${vw * sidePct}px)` }
}

// A single-line label that shrinks its font (down to `min` px) until it fits its container's width,
// and never wraps. `size` is the largest font size (any CSS length). Put it in a block whose width
// does not depend on the text (a grid/flex cell with min-width:0, or a fixed-width box).
export function FitText({ size, min = 10, children, className = '', style, title }) {
  const ref = useRef(null)
  const fit = () => {
    const el = ref.current
    if (!el) return
    el.style.fontSize = size // reset to the largest size, then measure
    const avail = el.clientWidth
    // scrollWidth is rounded to whole px, so a text 0.4px too wide would still show an ellipsis: measure the text itself.
    const range = document.createRange()
    range.selectNodeContents(el)
    const need = Math.max(el.scrollWidth, range.getBoundingClientRect().width)
    if (avail > 0 && need > avail - 0.5) {
      const base = parseFloat(getComputedStyle(el).fontSize)
      el.style.fontSize = `${Math.max(min, Math.floor(((base * (avail - 1)) / need) * 10) / 10)}px`
    }
  }
  useLayoutEffect(fit) // after every render (cheap; sets a style, never state)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    if (el.parentElement) ro.observe(el.parentElement)
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [size, min])
  return (
    <div ref={ref} className={className} title={title} style={{ fontSize: size, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, ...style }}>
      {children}
    </div>
  )
}
