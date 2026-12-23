import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, LabelList } from 'recharts'
import { useFilters } from '../../lib/FilterContext'
import { NONE_SELECTED } from '../../lib/constants'
import { GROUPS, zoneLabel, matchesSel, useCinemaModel, fmtAmt0, fmtPct0, shiftYear, TARGET_UPLIFT } from './cinemaModel'
import { TicketIcon, PinIcon, GOLD, useClientWidth, breakoutStyle, FitText } from './cinemaUi'


const GOLD_PALE = '#fdeec5'

// Cinema Target landing screen (/cinema-target): title row, Total banner, grey
// connectors, four region boxes (North, South, East, West + Central), a Regional
// Target Achievement panel. It fits the space under the header + filter bar with
// no scroll: its height is measured from the viewport (re-measured on
// resize/zoom) and everything inside is flex/grid with clamp() sizes.
// Visual spec: reference/Cinema Tab Main Page.png (1774 x 887). Every size below is
// written in reference pixels and scaled by --u (1 at 1774x887), so the screen is an
// exact match at that size and scales down/up with the viewport. Text never goes
// under 13px (max(13px, ...)).
// Height of the whole screen (title to the chart's minimum height) when --u is 1px; used to cap --u so it fits the free viewport height.
// Banner and region cards have fixed heights (in --u); the chart panel takes ALL the remaining height.
const BOTTOM_MARGIN = 16 // px between the chart panel and the viewport bottom
// Cinema-only build: no title row (title, period label, footer text) above the banner. The ~46u it used goes to
// taller region cards (+24u) and the chart (the rest), so the screen is used top to bottom.
const CINEMA = import.meta.env.VITE_APP_MODE === 'cinema'
const CARDS_H = CINEMA ? 212 : 188
const CONTENT_HEIGHT = CINEMA ? 553 : 575
const u = (n) => `calc(var(--u) * ${n})`
const t = (n) => `max(13px, calc(var(--u) * ${n}))`
const INK = '#1d1a18' // near-black text in the reference
const SOFT = '#37332f' // labels: darker than muted grey
const RULE = '#8d8982' // connector lines
const CARD_BORDER = '#e6e0d1'
const PALE = '#f6f1e3' // card header strip
// Same figure font as the detail pages: serif with lining numerals (Georgia's digits are old-style).
const FIG = { fontFamily: 'Cambria, "Times New Roman", Times, serif', fontWeight: 700, fontVariantNumeric: 'lining-nums' }
const PCT = (v) => (v == null ? 'N/A' : fmtPct0(v))
const SHADOW = '0 1px 2px rgba(60,45,20,.06), 0 8px 22px -8px rgba(60,45,20,.22)'

function Track({ value, h, track = '#e4dfd6' }) {
  const w = value == null ? 0 : Math.max(0, Math.min(100, value))
  return (
    <div className="w-full overflow-hidden" style={{ height: u(h), borderRadius: 999, background: track }}>
      <div style={{ width: `${w}%`, height: '100%', borderRadius: 999, background: `linear-gradient(90deg, #d9a23a, ${GOLD})` }} />
    </div>
  )
}

function RegionBox({ to, group, kpi, dim, label }) {
  const ach = kpi.achievement
  return (
    <Link
      to={to}
      className={`flex flex-col min-w-0 overflow-hidden bg-white cursor-pointer transition-all duration-150 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c7952e] hover:!border-[#c7952e] ${dim ? 'opacity-40 hover:opacity-75' : ''}`}
      style={{ borderRadius: u(16), border: `1px solid ${CARD_BORDER}`, borderTop: '2px solid #d9a93f', boxShadow: SHADOW, color: INK }}
    >
      <div className="flex items-center shrink-0" style={{ height: u(42), gap: u(6), padding: `0 ${u(23)}`, background: PALE }}>
        <PinIcon size={`calc(var(--u) * 32)`} />
        <span className="font-extrabold whitespace-nowrap uppercase" style={{ fontSize: t(23.3), letterSpacing: 0 }}>{group.label}</span>
      </div>
      <div className="flex-1 min-h-0 flex flex-col justify-between" style={{ padding: `${u(6)} ${u(12)} ${u(9)}` }}>
        {/* Target (smaller, left) | Actual (big, right) */}
        <div className="grid relative text-center" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="absolute left-1/2 top-[6%] h-[88%] w-px" style={{ background: '#cfc9bb' }} />
          <div className="min-w-0" style={{ padding: `0 ${u(3)}` }}>
            <div className="font-semibold whitespace-nowrap tabular-nums" style={{ ...FIG, fontSize: t(32), fontWeight: 600, lineHeight: 1.05, paddingTop: u(4) }}>{fmtAmt0(kpi.target)}</div>
            <FitText size={t(19)} style={{ color: SOFT, lineHeight: 1.3, marginTop: u(4) }}>Target</FitText>
          </div>
          <div className="min-w-0" style={{ padding: `0 ${u(3)}` }}>
            <div className="font-semibold whitespace-nowrap tabular-nums" style={{ ...FIG, fontSize: t(39), fontWeight: 600, lineHeight: 1.05 }}>{fmtAmt0(kpi.ty)}</div>
            <FitText size={t(19)} style={{ color: SOFT, lineHeight: 1.3, marginTop: u(4) }}>Actual</FitText>
          </div>
        </div>
        {/* achievement badge, then the bar as the last element at the card's bottom edge */}
        <div className="flex justify-center">
          <div className="inline-flex items-baseline whitespace-nowrap" style={{ background: GOLD_PALE, borderRadius: u(10), padding: `${u(4)} ${u(16)}`, gap: u(8) }}>
            <span className="font-bold tabular-nums" style={{ ...FIG, fontSize: t(24), lineHeight: 1.1 }}>{PCT(ach)}</span>
            <span className="font-medium" style={{ fontSize: t(16), color: SOFT }}>Achievement</span>
          </div>
        </div>
        <Track value={ach} h={13} />
      </div>
    </Link>
  )
}

function Metric({ label, value, pad }) {
  return (
    <div className="relative flex flex-col justify-center min-w-0" style={{ paddingLeft: u(pad), paddingRight: u(14) }}>
      <div className="absolute left-0 w-px" style={{ top: '19%', height: '62%', background: '#cdc6b6' }} />
      <FitText size={t(22)} className="font-extrabold" style={{ color: INK, lineHeight: 1.3 }}>{label}</FitText>
      <div className="font-semibold tabular-nums whitespace-nowrap" style={{ ...FIG, fontSize: t(40), lineHeight: 1.1, color: INK }}>{value}</div>
    </div>
  )
}

function TotalBanner({ total, scopeLabel, label, fyFull }) {
  const ach = total.achievement
  return (
    <Link
      to="/cinema-target/total"
      className="block cursor-pointer transition-all duration-150 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c7952e]"
      style={{ borderRadius: u(16), flex: '1 1 auto', minHeight: u(104), boxShadow: SHADOW, background: 'linear-gradient(90deg,#f4efe3,#faf7ef)', border: `1px solid ${CARD_BORDER}`, overflow: 'hidden' }}
    >
      <div className="grid h-full" style={{ gridTemplateColumns: '36.1% 17.3% 20.3% 26.3%' }}>
        <div className="relative flex items-center overflow-hidden" style={{ gap: u(18), paddingLeft: u(66), background: 'linear-gradient(90deg,#231f20 0%,#231f20 80%,rgba(35,31,32,.6) 91%,rgba(35,31,32,0) 100%)' }}>
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 38% 55% at 6% 108%, rgba(190,56,30,.75), rgba(190,56,30,0) 72%)' }} />
          <svg className="absolute left-0 bottom-0 pointer-events-none" style={{ width: '24%', height: '46%' }} viewBox="0 0 160 62" preserveAspectRatio="none" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <path key={i} d={`M-10 ${62 - i * 9} Q70 ${34 - i * 9} 170 ${58 - i * 12}`} fill="none" stroke="rgba(205,70,38,.55)" strokeWidth={5 - i} strokeLinecap="round" />
            ))}
          </svg>
          <div className="relative shrink-0"><TicketIcon size={`calc(var(--u) * 72)`} filled /></div>
          <div className="relative min-w-0 flex-1" style={{ paddingRight: u(14) }}>
            <div className="flex items-center whitespace-nowrap" style={{ gap: u(32) }}>
              <span className="font-extrabold text-white" style={{ fontSize: t(25.7), letterSpacing: '0.01em' }}>CINEMA TARGET</span>
              <span className="font-extrabold rounded-full" style={{ fontSize: t(18), color: '#e8c56a', border: `2px solid ${GOLD}`, background: 'rgba(199,149,46,.2)', padding: `${u(5)} ${u(18)}` }}>{fyFull}</span>
            </div>
            <FitText size={t(19.4)} className="text-white" style={{ marginTop: u(8) }}>
              {label.toUpperCase()} &nbsp;|&nbsp; ₹ IN LAKHS{scopeLabel !== 'All regions' ? ` | ${scopeLabel.toUpperCase()}` : ''}
            </FitText>
          </div>
        </div>
        <Metric label={`Target (${label})`} value={fmtAmt0(total.target)} pad={60} />
        <Metric label={`Actual (${label})`} value={fmtAmt0(total.ty)} pad={75} />
        <div className="relative flex flex-col justify-center" style={{ marginLeft: u(39), padding: `0 ${u(34)} 0 ${u(39)}`, background: '#fdf0cf', borderRadius: u(16), boxShadow: 'inset 0 0 0 1px #f3e2b4' }}>
          <div className="absolute w-px" style={{ left: u(-39), top: '19%', height: '62%', background: '#cdc6b6' }} />
          <div className="font-extrabold" style={{ fontSize: t(20), color: INK }}>Achievement</div>
          <div className="font-semibold tabular-nums" style={{ ...FIG, fontSize: t(38), lineHeight: 1.1, color: INK }}>{PCT(ach)}</div>
          <div style={{ marginTop: u(8) }}><Track value={ach} h={14} track="#ede3c8" /></div>
        </div>
      </div>
    </Link>
  )
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const ACTUAL_TXT = '#8a6410' // label text: dark gold
const TARGET_TXT = '#7a5c2e' // label text: dark sand/brown
const TARGET_LINE = '#9a7a45' // Target line: the sand tone, darkened to read on cream
const lacsLabel = (v) => `₹${v >= 100 ? Math.round(v).toLocaleString('en-IN') : v.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L`

// Axis from 0 with round ticks (0, 50, 100 ... never 55/220): the smallest 1-2-2.5-5 x 10^n step that gives at most 5 intervals.
function niceAxis(maxV) {
  // Ticks every 50 once the data passes 75 (0, 50, 100 ... up to the first tick strictly above the highest value);
  // smaller ranges (e.g. one low month) fall back to the smallest 1-2-2.5-5 x 10^n step with at most 5 intervals.
  let step = 50
  if (maxV <= 75) {
    step = 1
    for (const p of [1, 10, 100]) {
      const hit = [1, 2, 2.5, 5].map((m) => m * p).find((c) => Math.max(maxV, 1) / c <= 5)
      if (hit) { step = hit; break }
    }
  }
  const top = Math.floor(Math.max(maxV, 1) / step + 1e-9) * step + step
  const ticks = []
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v)
  return { ticks, max: top }
}

function MonthTick({ x, y, payload, data, size }) {
  const d = data.find((r) => r.month === payload.value)
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={0} dy={size + 2} textAnchor="middle" fontSize={size} fontWeight={700} fill={INK}>{payload.value}</text>
      <text x={0} y={0} dy={size * 2 + 5} textAnchor="middle" fontSize={size} fill={SOFT}>{d?.ach == null ? 'N/A' : fmtPct0(d.ach)}</text>
    </g>
  )
}

function MonthTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-navy text-white text-xs rounded-md px-3 py-2 shadow-lg border border-navy-border min-w-[170px]">
      <div className="font-semibold mb-1 opacity-90">{d.month}</div>
      <div className="flex flex-col gap-1">
        {[['Target', TARGET_LINE, d.target], ['Actual', GOLD, d.actual]].map(([n, c, v]) => (
          <div key={n} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: c }} />{n}</span>
            <span className="font-semibold tabular-nums">{lacsLabel(v)}</span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 border-t border-white/20 pt-1 mt-0.5">
          <span>Achievement</span>
          <span className="font-semibold tabular-nums">{d.ach == null ? 'N/A' : fmtPct0(d.ach)}</span>
        </div>
      </div>
    </div>
  )
}

function MonthlyPanel({ data, cur }) {
  const many = data.length > 8
  const fs = many ? 12 : 13
  const [plotW, setPlotW] = useState(0)
  const [plotH, setPlotH] = useState(0) // chart height, to know where the x axis baseline is
  const plotRef = useRef(null)
  useLayoutEffect(() => {
    const el = plotRef.current
    if (!el) return undefined
    const m = () => { setPlotH(el.clientHeight); setPlotW(el.clientWidth) }
    m()
    const ro = new ResizeObserver(m)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // half a group's width on both sides, so the first/last points and their labels are never clipped
  const xPad = Math.max(34, plotW ? (plotW - 52) / data.length / 2 : 34)
  const axis = niceAxis(Math.max(0, ...data.flatMap((d) => [d.target, d.actual])))
  // A month with no target (no last-year base) has no Target point, instead of a point at 0.
  const plot = data.map((d) => ({ ...d, tgtPlot: d.target > 0 ? d.target : null }))
  // On-chart point labels are whole numbers at every value (tooltips keep one decimal via lacsLabel).
  const valText = (v) => `₹${Math.round(v).toLocaleString('en-IN')} L`
  // Value label at every point, small and light, in its line's colour with a white halo (a line may pass behind
  // the halo, never through the text). The higher point of a month gets its label above its dot, the lower one
  // below it (equal values: Target above, Actual below), 10px clear of the dot. If that would cross the x axis
  // (or leave the plot at the top) the gap is tightened step by step, and only then does the label move beside the dot.
  const lfs = many ? 10 : 10.5
  const MTOP = 22
  const axisH = fs * 2 + 18
  const baseY = plotH ? plotH - axisH : Infinity // y of the x axis line inside the svg
  const R = 4.5
  const pointLabel = (which) => (props) => {
    const { x, y, value, index } = props
    const d = plot[index]
    if (!d || value == null || x == null || y == null) return null
    const other = which === 'actual' ? d.tgtPlot : d.actual
    const higher = other == null || (which === 'target' ? d.tgtPlot >= other : d.actual > other)
    const color = which === 'actual' ? ACTUAL_TXT : TARGET_TXT
    const glyph = lfs * 0.75 // digit height
    let ty = null
    const txt0 = valText(value)
    // Candidate positions in preference order (higher: above, lower: below; the opposite side is only tried when the
    // month has a single point). A candidate is taken only if it stays inside the plot and the label box does not sit
    // on either line segment next to the dot (e.g. a lone low point at the bottom of a V).
    const key = which === 'actual' ? 'actual' : 'tgtPlot'
    const n = plot.length
    const stepW = n > 1 && plotW ? (plotW - 44 - 8 - 2 * xPad) / (n - 1) : 0
    const k = Number.isFinite(baseY) ? (baseY - MTOP) / axis.max : 0
    const segs = []
    if (stepW > 0 && k > 0) {
      for (const dir of [-1, 1]) {
        const nb = plot[index + dir]?.[key]
        if (nb != null) segs.push([x, y, x + dir * stepW, baseY - nb * k])
      }
    }
    const lw = txt0.length * lfs * 0.6 + 4
    const hitsLine = (base) => {
      const l = x - lw / 2, r = x + lw / 2, t = base - glyph - 1, bt = base + 1
      return segs.some(([x1, y1, x2, y2]) => {
        for (let i = 0; i <= 40; i++) {
          const px = x1 + ((x2 - x1) * i) / 40, py = y1 + ((y2 - y1) * i) / 40
          if (px > l && px < r && py > t && py < bt) return true
        }
        return false
      })
    }
    const above = (gap) => { const base = y - R - gap; return base - glyph >= MTOP ? base : null }
    const below = (gap) => { const top = y + R + gap; return top + glyph <= baseY - 2 ? top + glyph : null }
    const order = higher ? [above, ...(other == null ? [below] : [])] : [below, ...(other == null ? [above] : [])]
    outer: for (const side of order) {
      for (const gap of [10, 7, 4]) {
        const base = side(gap)
        if (base != null && !hitsLine(base)) { ty = base; break outer }
      }
    }
    // Nothing clear: keep the plain rule (above for the higher point, below for the lower, tightening the gap).
    if (ty == null) {
      for (const gap of [10, 7, 4]) {
        const base = (higher ? above : below)(gap)
        if (base != null) { ty = base; break }
      }
    }
    const txt = valText(value)
    const common = { fontSize: lfs, fontWeight: 500, fill: color, stroke: '#fff', strokeWidth: 3, paintOrder: 'stroke', strokeLinejoin: 'round' }
    if (ty != null) return <text x={x} y={ty} textAnchor="middle" {...common}>{txt}</text>
    const last = index === plot.length - 1
    return <text x={last ? x + R + 5 : x - R - 5} y={y + glyph / 2} textAnchor={last ? 'start' : 'end'} {...common}>{txt}</text>
  }
  return (
    <div className="flex flex-col bg-white min-h-0" style={{ borderRadius: u(16), border: `1px solid ${CARD_BORDER}`, boxShadow: SHADOW, flex: '1 1 0', minHeight: u(150), color: INK, padding: `${u(6)} ${u(24)} ${u(3)}` }}>
      <div className="flex items-center shrink-0" style={{ gap: u(14) }}>
        <h2 className="font-serif font-extrabold whitespace-nowrap" style={{ fontSize: t(22), lineHeight: 1.1 }}>Monthly Target vs Actual</h2>
        <span className="rounded-full whitespace-nowrap font-semibold" style={{ fontSize: 13, padding: '1px 10px', background: GOLD_PALE, color: SOFT }}>{cur} · ₹ in Lakhs</span>
        <div className="ml-auto flex items-center whitespace-nowrap" style={{ gap: u(18), fontSize: 13, color: SOFT }}>
          <span className="flex items-center gap-1.5">
            <svg width="26" height="10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke={TARGET_LINE} strokeWidth="2" strokeDasharray="5 3" /><circle cx="13" cy="5" r="3" fill="#fff" stroke={TARGET_LINE} strokeWidth="1.6" /></svg>Target
          </span>
          <span className="flex items-center gap-1.5">
            <svg width="26" height="10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke={GOLD} strokeWidth="2.5" /><circle cx="13" cy="5" r="3.2" fill={GOLD} /></svg>Actual
          </span>
        </div>
      </div>
      <div ref={plotRef} className="flex-1 min-h-0" style={{ marginTop: u(4) }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={plot} margin={{ top: MTOP, right: 8, left: 0, bottom: 0 }}>
            <XAxis dataKey="month" axisLine={{ stroke: '#d9d2c0' }} tickLine={false} interval={0} padding={{ left: xPad, right: xPad }} height={fs * 2 + 18} tick={<MonthTick data={data} size={fs} />} />
            <YAxis axisLine={false} tickLine={false} width={44} domain={[0, axis.max]} ticks={axis.ticks} tick={{ fontSize: 12, fill: '#6b675f' }} tickFormatter={(v) => Math.round(v).toLocaleString('en-IN')} />
            <Tooltip content={<MonthTooltip />} cursor={{ stroke: '#d9d2c0', strokeWidth: 1 }} />
            <Line type="linear" dataKey="tgtPlot" name="Target" stroke={TARGET_LINE} strokeWidth={2} strokeDasharray="7 5" dot={{ r: 4, fill: '#fff', stroke: TARGET_LINE, strokeWidth: 2, strokeDasharray: '0' }} activeDot={{ r: 5, fill: '#fff', stroke: TARGET_LINE, strokeWidth: 2, strokeDasharray: '0' }} isAnimationActive={false}><LabelList dataKey="tgtPlot" content={pointLabel('target')} /></Line>
            <Line type="linear" dataKey="actual" name="Actual" stroke={GOLD} strokeWidth={2.5} dot={{ r: 4.5, fill: GOLD, stroke: GOLD }} activeDot={{ r: 5.5, fill: GOLD, stroke: GOLD }} isAnimationActive={false}><LabelList dataKey="actual" content={pointLabel('actual')} /></Line>
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export default function CinemaLanding() {
  const { filters } = useFilters()
  const { rows, error, model, kpiOf } = useCinemaModel()

  const cw = useClientWidth()
  const ref = useRef(null)
  const [free, setFree] = useState(null) // free viewport height for this screen
  const [ext, setExt] = useState(0) // main's bottom padding, pulled back with a negative margin so the page height stays <= the viewport
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current
      if (!el) return
      const main = el.closest('main')
      const padBottom = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0
      // The footer line is hidden on this page (it moved to the title row), so the screen runs to
      // BOTTOM_MARGIN above the viewport bottom.
      setExt(padBottom)
      setFree(Math.max(360, window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - BOTTOM_MARGIN))
    }
    measure()
    window.addEventListener('resize', measure)
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    return () => {
      window.removeEventListener('resize', measure)
      ro.disconnect()
    }
  }, [])

  const view = useMemo(() => {
    if (!model || model.empty) return null
    const groupKpis = GROUPS.map((g) => ({
      group: g,
      kpi: kpiOf(model.cinemas.filter((c) => g.zones.includes(c.zone)), g.zones),
      selected: g.zones.some((z) => matchesSel(filters.region, z))
    }))
    const selZones = GROUPS.flatMap((g) => g.zones).filter((z) => matchesSel(filters.region, z))
    const scope = model.cinemas.filter((c) => matchesSel(filters.region, c.zone))
    const regionNames = filters.region.length === 0 ? null : filters.region.filter((r) => r !== NONE_SELECTED).map(zoneLabel)
    // Monthly chart: one group per selected month; Target = 1.2 x the same month last year, over the scope.
    const monthly = model.tyMonths.map((m) => {
      let act = 0
      let ly = 0
      for (const c of scope) {
        act += c.byMonth.get(m) || 0
        ly += c.byMonth.get(shiftYear(m, -1)) || 0
      }
      const target = (TARGET_UPLIFT * ly) / 1e5
      const actual = act / 1e5
      return { month: MONTH_ABBR[Number(m.slice(5)) - 1], target, actual, ach: target > 0 ? (actual / target) * 100 : null }
    })
    return {
      groupKpis,
      monthly,
      total: kpiOf(scope, selZones),
      cur: model.shortCur,
      fyFull: `FY ${model.fy}–${String(model.fy + 1).slice(-2)}`,
      label: model.periodLabel,
      scopeLabel: regionNames === null ? 'All regions' : regionNames.length === 0 ? 'No region' : regionNames.join(', ')
    }
  }, [model, filters.region, kpiOf])

  const status = error
    ? `Couldn't load the cinema activation data (${error.message}). Try refreshing the page.`
    : !rows
      ? 'Loading cinema activation data…'
      : model?.empty || (rows && rows.length === 0 ? 'The cinema activation file has no rows.' : null)

  const LINE = { background: RULE }
  // One scale unit for the whole screen: the smaller of what the width allows and what the free height
  // allows for the fixed parts plus the chart's minimum height.
  const fitU = free == null ? Infinity : free / CONTENT_HEIGHT
  const u0 = Math.min(cw / 1774 * 1.08, fitU)
  return (
    <div
      ref={ref}
      className="flex flex-col"
      // Height = the free viewport height. Banner and region cards have fixed sizes; the chart panel takes the rest.
      style={{ '--u': `${u0}px`, ...breakoutStyle(cw, 2.03), height: free ?? undefined, marginBottom: -ext, color: INK }}
    >
      {/* the app footer line is shown in the title row on this page */}
      <style>{'footer{display:none}'}</style>
      {!CINEMA && (
      <div className="flex items-baseline flex-wrap shrink-0" style={{ columnGap: u(28), margin: `${u(2)} 0 ${u(10)} ${u(2)}` }}>
        <h1 className="font-serif font-extrabold leading-none whitespace-nowrap" style={{ fontSize: t(34) }}>Cinema Target</h1>
        <div style={{ width: u(300), minWidth: 0 }}>
          <FitText size={t(21)} style={{ color: INK, fontWeight: 700 }}>{model && !model.empty ? model.periodLabel : ''}</FitText>
        </div>
        <span className="ml-auto text-right whitespace-nowrap text-warmgray-muted" style={{ fontSize: 10, paddingRight: u(2) }}>PVR INOX Gift Card Analytics · All figures in ₹ Lacs unless noted · Data updates on deploy</span>
      </div>
      )}

      {status && !view && (
        <div className="flex items-center justify-center bg-card border border-warmgray-border rounded-lg text-sm text-warmgray-muted" style={{ height: u(400) }}>{status}</div>
      )}

      {view && (
        <>
          <div className="flex flex-col shrink-0" style={{ height: u(126) }}>
            <TotalBanner total={view.total} scopeLabel={view.scopeLabel} label={view.label} fyFull={view.fyFull} />
          </div>
          <div className="relative shrink-0" style={{ height: u(30) }}>
            <div className="absolute left-1/2 top-0 w-[2px] -translate-x-1/2" style={{ ...LINE, height: u(15) }} />
            <div className="absolute h-[2px]" style={{ ...LINE, top: u(15), left: '12.5%', right: '12.5%' }} />
            {[12.5, 37.5, 62.5, 87.5].map((x) => (
              <div key={x} className="absolute w-[2px] -translate-x-1/2" style={{ ...LINE, left: `${x}%`, top: u(15), height: u(15) }} />
            ))}
          </div>
          <div className="grid grid-cols-4 shrink-0" style={{ gap: u(22), height: u(CARDS_H) }}>
            {view.groupKpis.map(({ group, kpi, selected }) => (
              <RegionBox key={group.key} to={`/cinema-target/${group.slug}`} group={group} kpi={kpi} dim={!selected} label={view.label} />
            ))}
          </div>
          <div className="flex flex-col min-h-0" style={{ marginTop: u(12), flex: '1 1 0' }}>
            <MonthlyPanel data={view.monthly} cur={view.cur} />
          </div>
        </>
      )}
    </div>
  )
}
