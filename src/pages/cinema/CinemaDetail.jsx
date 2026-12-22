import React, { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList } from 'recharts'
import { useFilters } from '../../lib/FilterContext'
import { NONE_SELECTED } from '../../lib/constants'
import { GROUPS, groupBySlug, groupOfZone, zoneLabel, matchesSel, useCinemaModel, shiftYear, fmtAmt, fmtSigned, fmtAmt0, fmtPct0, fmtPct1 } from './cinemaModel'
import { GOLD, SAND, SAND_BORDER, useClientWidth, breakoutStyle, FitText } from './cinemaUi'
import seatsPhoto from '../../assets/cinema-seats-haze.webp'

// Cinema Target detail page (/cinema-target/total and /cinema-target/<group>), one template for all
// five pages. Visual spec: reference/regional-page-reference.png (1754 x 897). Sizes are written in
// reference pixels and scaled by --u (1px at 1754 wide), never below 13px for text.
const u = (n) => `calc(var(--u) * ${n})`
const t = (n) => `max(13px, calc(var(--u) * ${n}))`
const INK = '#1d1a18'
const SOFT = '#4a4540'
const BORDER = '#e6e0d1'
const SHADOW = '0 1px 2px rgba(60,45,20,.06), 0 8px 22px -10px rgba(60,45,20,.2)'
// Large figures: a serif with lining numerals (Georgia's default digits are old-style).
const FIG = { fontFamily: 'Cambria, "Times New Roman", Times, serif', fontWeight: 700, fontVariantNumeric: 'lining-nums' }
const HEAD = { fontFamily: 'Georgia, Cambria, "Times New Roman", serif', fontWeight: 800 }
const GREEN = '#1f7a4d'
const RED = '#b3261e'

const DEFAULT_SORT = { key: 'ty', dir: 'desc', step: 0 }

// PVR if the name starts with PVR; INOX if it starts with INOX or contains INOX.
function brandOf(name) {
  const x = (name || '').trim().toUpperCase()
  if (x.startsWith('PVR')) return 'PVR'
  if (x.startsWith('INOX') || x.includes('INOX')) return 'INOX'
  return 'OTHER'
}

// Percentage widths on a fixed table layout: all six columns always fit the card (no horizontal scroll).
const COLUMNS = [
  { key: 'zone', label: 'Zone', width: '9%' },
  { key: 'cinema', label: 'Cinema', width: '33%' },
  { key: 'fy26Target', label: 'FY26 Target', width: '16%' },
  { key: 'ty', label: 'FY26 Actual YTD', width: '16%' },
  { key: 'targetSame', label: 'FY26 Target YTD', width: '16%' },
  { key: 'variance', label: 'Variance', width: '10%' }
]
const TD = 'px-1.5 h-14 align-middle border-b border-warmgray-border/60 text-center text-[15px] font-semibold overflow-hidden'
const TF = 'sticky bottom-0 z-10 px-2 h-14 align-middle text-center tabular-nums font-extrabold text-[15px]'
const TF_STYLE = { background: SAND, borderTop: `2px solid ${GOLD}`, color: INK }

function headerLabel(c, model) {
  if (!model || model.empty) return c.label
  if (c.key === 'fy26Target') return `${model.shortCur} Target`
  if (c.key === 'ty') return `${model.shortCur} Actual YTD`
  if (c.key === 'targetSame') return `${model.shortCur} Target YTD`
  return c.label
}

// ---- inline icons (gold) ----
const Svg = ({ children, size = 58, color = GOLD, sw = 1.6, fill = 'none' }) => (
  <svg viewBox="0 0 48 48" fill={fill} stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={{ width: u(size), height: u(size) }} aria-hidden="true">
    {children}
  </svg>
)
const CoinsIcon = () => (
  <Svg>
    <ellipse cx="18" cy="12" rx="9" ry="4" />
    <path d="M9 12v6c0 2.2 4 4 9 4s9-1.8 9-4v-6M9 18v6c0 2.2 4 4 9 4s9-1.8 9-4v-6" />
    <ellipse cx="29" cy="30" rx="9" ry="4" />
    <path d="M20 30v6c0 2.2 4 4 9 4s9-1.8 9-4v-6" />
  </Svg>
)
const TargetIcon = () => (
  <Svg>
    <circle cx="22" cy="26" r="15" />
    <circle cx="22" cy="26" r="9" />
    <circle cx="22" cy="26" r="3" fill={GOLD} />
    <path d="M22 26L38 10M32 8l6 2 2 6" />
  </Svg>
)
const BarsIcon = () => (
  <Svg fill={GOLD} sw={1}>
    <rect x="8" y="26" width="9" height="14" rx="1.5" />
    <rect x="20" y="16" width="9" height="24" rx="1.5" />
    <rect x="32" y="6" width="9" height="34" rx="1.5" />
  </Svg>
)
const TrendIcon = () => (
  <Svg>
    <rect x="6" y="6" width="36" height="36" rx="8" />
    <path d="M13 33l9-9 6 6 9-11M30 19h7v7" />
  </Svg>
)
const PinOutline = () => (
  <svg viewBox="0 0 24 32" fill="none" stroke={GOLD} strokeWidth="1.6" strokeLinejoin="round" style={{ width: u(34), height: u(46) }} aria-hidden="true">
    <path d="M12 30S3 19.5 3 12a9 9 0 0 1 18 0c0 7.500-9 18-9 18z" />
    <circle cx="12" cy="12" r="3.6" />
  </svg>
)
const BuildingIcon = () => (
  <Svg size={50}>
    <rect x="9" y="6" width="30" height="36" rx="2.5" />
    <path d="M16 14h4M28 14h4M16 21h4M28 21h4M16 28h4M28 28h4" />
    <path d="M21 42v-7h6v7" />
  </Svg>
)

// Hero: text on cream (left ~48%) | transition zone: cream fades into the seat photo, which fades into
// solid near-black | region block on solid near-black. The photo lives only in the transition zone, so
// the title can never overlap it; its mask has many eased stops and ends 14px before the gold divider.
const CREAM = '#f6f0e1'
const BLACK = '#120d0b'
const EASE_IN = 'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,.03) 5%, rgba(0,0,0,.1) 11%, rgba(0,0,0,.24) 18%, rgba(0,0,0,.45) 26%, rgba(0,0,0,.7) 35%, rgba(0,0,0,.9) 44%, #000 54%, #000 78%, rgba(0,0,0,.6) 89%, rgba(0,0,0,0) calc(100% - 14px))'
function Hero({ title, subtitle, regionName, regionSub, figure, figureLabel, backTo }) {
  return (
    <div className="grid overflow-hidden" style={{ height: `max(130px, ${u(130)})`, borderRadius: u(14), border: `1.5px solid ${GOLD}`, boxShadow: SHADOW, background: CREAM, gridTemplateColumns: 'minmax(0,48%) minmax(0,1fr) auto' }}>
      <div className="min-w-0 flex flex-col justify-center" style={{ containerType: 'inline-size', padding: `0 ${u(12)} 0 ${u(27)}` }}>
        <Link to={backTo} className="inline-block font-bold hover:underline self-start" style={{ fontSize: t(20), color: INK }}>
          ← Back
        </Link>
        <h1 className="leading-tight whitespace-nowrap" data-hero-title style={{ ...HEAD, fontSize: `min(${t(38.6)}, calc(100cqw / 25))`, color: INK, marginTop: u(2) }}>{title}</h1>
        <FitText size={t(18.8)} className="italic" style={{ color: INK, marginTop: u(2) }}>{subtitle}</FitText>
      </div>
      {/* transition zone: cream -> near-black (eased), photo masked on top */}
      <div className="relative min-w-0" data-hero-zone style={{ background: `linear-gradient(90deg, ${CREAM} 0%, #f0e7d5 7%, #e0d2bd 14%, #c8b6a1 22%, #a58f7e 31%, #7d6558 40%, #54403a 50%, #33241f 60%, #1b1411 70%, ${BLACK} 80%, ${BLACK} 100%)` }}>
        <div className="absolute inset-0" data-hero-photo style={{ maskImage: EASE_IN, WebkitMaskImage: EASE_IN }}>
          <img src={seatsPhoto} alt="" draggable="false" className="w-full h-full" style={{ objectFit: 'cover', objectPosition: 'left center', filter: 'brightness(1.3) saturate(1.15)' }} />
          {/* darken the warm glow at the photo's right edge so it melts into the black */}
          <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, rgba(18,13,11,0) 52%, rgba(18,13,11,.55) 74%, rgba(18,13,11,.95) 92%, ${BLACK} 100%)` }} />
        </div>
      </div>
      <div className="relative flex items-center text-white" style={{ background: BLACK, paddingLeft: u(26) }}>
        <div className="absolute left-0" style={{ width: 1, top: u(14), bottom: u(14), background: GOLD }} />
        <div className="flex items-center" style={{ gap: u(14), padding: `0 ${u(30)} 0 0` }}>
          <PinOutline />
          <div>
            <div className="font-extrabold uppercase whitespace-nowrap" style={{ fontSize: t(28), letterSpacing: '0.02em' }}>{regionName}</div>
            <div style={{ fontSize: t(18), color: 'rgba(255,255,255,.78)' }}>{regionSub}</div>
          </div>
        </div>
        <div className="self-stretch" style={{ width: 1, background: GOLD, margin: `${u(14)} 0` }} />
        <div className="text-right" style={{ padding: `0 ${u(28)} 0 ${u(34)}`, minWidth: u(260) }}>
          <div className="whitespace-nowrap leading-none" style={{ ...FIG, fontSize: t(62) }}>{figure}</div>
          {/* zero intrinsic width: the label shrinks to the figure's width instead of widening the block */}
          <div style={{ width: 0, minWidth: '100%', marginTop: u(8) }}>
            <FitText size={t(20)} className="font-semibold text-right">{figureLabel}</FitText>
          </div>
        </div>
      </div>
    </div>
  )
}

function KpiCard({ icon, label, children, sub, tint, title, bar }) {
  return (
    <div
      title={title}
      className="min-w-0 flex items-center"
      style={{ height: u(131), padding: `0 ${u(28)} 0 ${u(44)}`, gap: u(30), borderRadius: u(14), border: `1px solid ${BORDER}`, boxShadow: SHADOW, background: tint ? 'linear-gradient(135deg,#fbf0d6,#f6e8c6 55%,#fbf1da)' : '#fff' }}
    >
      <div className="shrink-0">{icon}</div>
      <div className="min-w-0 flex-1">
        <FitText size={t(18)} style={{ color: INK, fontWeight: 500, lineHeight: 1.3 }}>{label}</FitText>
        <div className="whitespace-nowrap leading-tight" style={{ ...FIG, fontSize: t(44), color: INK }}>{children}</div>
        {bar}
        {sub && <div style={{ fontSize: t(17), color: SOFT }}>{sub}</div>}
      </div>
    </div>
  )
}

const Prog = ({ value, h = 14 }) => (
  <div className="w-full overflow-hidden" style={{ height: u(h), borderRadius: 999, background: '#e4dfd6', marginTop: u(4) }}>
    <div style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%`, height: '100%', borderRadius: 999, background: `linear-gradient(90deg,#d9a23a,${GOLD})` }} />
  </div>
)

// Bar value label: inside (white) when the bar is tall enough, above (dark) when it's small.
function BarValueLabel(props) {
  const { x, y, width, height, value } = props
  if (value == null) return null
  const text = `₹${Math.round(value).toLocaleString('en-IN')} L`
  const inside = height >= 26
  return (
    <text x={x + width / 2} y={inside ? y + height / 2 + 5 : y - 7} textAnchor="middle" fontSize={13} fontWeight={700} fill={inside ? '#fff' : INK}>
      {text}
    </text>
  )
}

function TrendTooltip({ active, payload, label, cur, prev }) {
  if (!active || !payload || !payload.length) return null
  const row = payload[0].payload
  const f = (v) => (v == null ? 'No data' : `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L`)
  return (
    <div className="rounded-md px-3 py-2 text-[13px] shadow-md" style={{ background: INK, color: '#fff' }}>
      <div className="font-bold mb-1">{label}</div>
      <div>{cur} Actual: {f(row.ty)}</div>
      <div>{prev} Actual: {f(row.ly)}</div>
    </div>
  )
}

function TrendChart({ data, cur, prev }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 22, right: 14, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#ece7dc" />
        <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: '#ddd6c6' }} tick={{ fontSize: 14, fill: INK }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: INK }} width={52} label={{ value: '₹ Lacs', angle: -90, position: 'insideLeft', offset: 10, style: { fontSize: 13, fill: INK, textAnchor: 'middle' } }} />
        <Tooltip content={<TrendTooltip cur={cur} prev={prev} />} cursor={{ fill: 'rgba(199,149,46,.08)' }} />
        <Bar dataKey="ty" name={`${cur} Actual`} fill={GOLD} radius={[3, 3, 0, 0]} maxBarSize={78}>
          <LabelList dataKey="ty" content={<BarValueLabel />} />
        </Bar>
        <Line dataKey="ly" name={`${prev} Actual`} stroke="#9c988f" strokeWidth={2} dot={{ r: 4.5, fill: '#fff', stroke: '#9c988f', strokeWidth: 2 }} activeDot={{ r: 5.5 }} connectNulls={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

export default function CinemaDetail() {
  const { zone: zoneParam } = useParams()
  const slug = (zoneParam || '').toLowerCase()
  const group = slug === 'total' ? null : groupBySlug(slug)
  const { filters } = useFilters()
  const { rows, error, redError, model, kpiOf } = useCinemaModel()
  const [sort, setSort] = useState(DEFAULT_SORT)
  const cw = useClientWidth()

  const view = useMemo(() => {
    if (!model || model.empty) return null
    // A group page lists only that group's cinemas (West + Central = both zones);
    // Total follows the Region filter.
    const scope = group ? model.cinemas.filter((c) => group.zones.includes(c.zone)) : model.cinemas.filter((c) => matchesSel(filters.region, c.zone))
    const scopeZones = group ? group.zones : GROUPS.flatMap((g) => g.zones).filter((z) => matchesSel(filters.region, z))
    const kpi = kpiOf(scope, scopeZones)
    const total = { fy26Target: 0, ty: 0, targetSame: 0 }
    for (const c of scope) {
      total.fy26Target += c.fy26Target || 0
      total.ty += c.ty
      total.targetSame += c.targetSame || 0
    }
    total.variance = total.ty - total.targetSame
    // Monthly trend: real monthly sums for this page's cinemas; months the cube doesn't have stay empty (null).
    const monthly = model.chartMonths.map((m) => {
      const ly = shiftYear(m, -1)
      const sum = (mm) => scope.reduce((a, c) => a + (c.byMonth.get(mm) || 0), 0)
      return {
        name: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m.slice(5)) - 1],
        ty: model.hasMonth(m) ? sum(m) / 1e5 : null,
        ly: model.hasMonth(ly) ? sum(ly) / 1e5 : null
      }
    })
    const shownGroups = GROUPS.filter((g) => scope.some((c) => g.zones.includes(c.zone)))
    const byName = (a, b) => a.cinema.toLowerCase().localeCompare(b.cinema.toLowerCase())
    const nullsLast = (get, dir) => (a, b) => {
      const av = get(a)
      const bv = get(b)
      if (av == null && bv == null) return 0
      if (av == null) return 1 // "No base" / "N/A" always last, in both directions
      if (bv == null) return -1
      const d = av < bv ? -1 : av > bv ? 1 : 0
      return dir === 'asc' ? d : -d
    }
    let cmp
    if (sort.key === 'zone' && sort.step < shownGroups.length) {
      const first = shownGroups[sort.step]
      const order = [first, ...GROUPS.filter((g) => g !== first)]
      const rank = (c) => order.indexOf(groupOfZone(c.zone))
      cmp = (a, b) => rank(a) - rank(b) || b.fy25 - a.fy25 || byName(a, b)
    } else if (sort.key === 'cinema' && sort.step < 2) {
      const brandOrder = sort.step === 0 ? ['PVR', 'INOX', 'OTHER'] : ['INOX', 'PVR', 'OTHER']
      cmp = (a, b) => brandOrder.indexOf(brandOf(a.cinema)) - brandOrder.indexOf(brandOf(b.cinema)) || byName(a, b)
    } else if (sort.key === 'zone' || sort.key === 'cinema') {
      cmp = nullsLast((c) => c.ty, 'desc') // cycle finished: back to the default order
    } else {
      cmp = nullsLast((c) => c[sort.key], sort.dir)
    }
    const regionNames = filters.region.length === 0 ? null : filters.region.filter((r) => r !== NONE_SELECTED).map(zoneLabel)
    const scopeLabel = group ? group.label : regionNames === null ? 'All regions' : regionNames.length === 0 ? 'No region' : regionNames.join(', ')
    const all = scope.length
    return {
      kpi,
      scopeLabel,
      total,
      monthly,
      shownGroups,
      table: [...scope].sort(cmp),
      counts: {
        all,
        activePrev: scope.filter((c) => c.fy25 > 0).length, // activations > 0 in the full previous FY
        activeCur: scope.filter((c) => c.ty > 0).length // activations > 0 in the selected months of this FY
      }
    }
  }, [model, filters.region, sort, group, kpiOf])

  // One sort at a time. Zone / Cinema cycle and then return to the default order;
  // the numeric columns start descending and flip.
  function toggleSort(key) {
    const zoneCount = view ? view.shownGroups.length : 0
    const active = sort.key === key
    if (key === 'zone') {
      const next = active ? sort.step + 1 : 0
      setSort(next < zoneCount ? { key, dir: 'asc', step: next } : DEFAULT_SORT)
    } else if (key === 'cinema') {
      const next = active ? sort.step + 1 : 0
      setSort(next < 2 ? { key, dir: 'asc', step: next } : DEFAULT_SORT)
    } else {
      setSort(active ? { key, dir: sort.dir === 'desc' ? 'asc' : 'desc', step: 0 } : { key, dir: 'desc', step: 0 })
    }
  }
  const sortHint = (key) => {
    if (sort.key !== key) return ''
    if (key === 'zone') return view?.shownGroups[sort.step] ? `${view.shownGroups[sort.step].label} first` : ''
    if (key === 'cinema') return sort.step === 0 ? 'PVR first' : 'INOX first'
    return ''
  }

  if (slug !== 'total' && !group) return <Navigate to="/cinema-target" replace />

  const k = view?.kpi
  const rd = k?.redeemed
  const c = view?.counts
  const title = `Cinema Wise Performance · ${group ? group.label : 'Total'}`
  // Scale unit from the client width (no vw: 100vw includes the scrollbar and would overflow sideways).
  const wrap = { '--u': `${Math.min(1.12, Math.max(0.78, cw / 1754))}px`, ...breakoutStyle(cw, 2), color: INK }

  return (
    <div className="flex flex-col" style={{ ...wrap, gap: u(20) }}>
      {error && (
        <div className="bg-coral-light border border-coral text-coral rounded-lg px-4 py-6 text-center text-sm">
          Couldn't load the cinema activation data ({error.message}). Try refreshing the page.
        </div>
      )}
      {!error && !rows && (
        <div className="bg-card border border-warmgray-border rounded-lg px-4 py-10 text-center text-sm text-warmgray-muted animate-pulse">Loading cinema activation data…</div>
      )}
      {!error && rows && rows.length === 0 && <div className="bg-card border rounded-lg px-4 py-10 text-center text-sm text-warmgray-muted">The cinema activation file has no rows.</div>}
      {!error && model?.empty && <div className="bg-card border rounded-lg px-4 py-10 text-center text-sm text-warmgray-muted">{model.empty}</div>}

      {view && (
        <>
          <Hero
            title={title}
            subtitle={model.periodLabel}
            regionName={group ? group.label : 'Total'}
            regionSub={group ? 'Region' : 'All zones'}
            figure={fmtAmt0(k.ty)}
            figureLabel={`Actual (${model.periodLabel})`}
            backTo="/cinema-target"
          />
          {redError && <p className="text-[13px] italic text-warmgray-muted">Couldn't load the cinema redemption data ({redError.message}) — Redeemed % shows N/A.</p>}

          <div className="grid grid-cols-4" style={{ gap: u(20) }}>
            <KpiCard icon={<TargetIcon />} label={`Target (${model.periodLabel})`}>
              {fmtAmt0(k.target)}
            </KpiCard>
            <KpiCard tint icon={<CoinsIcon />} label={`Actual (${model.periodLabel})`}>
              {fmtAmt0(k.ty)}
            </KpiCard>
            <KpiCard icon={<BarsIcon />} label="Achievement" bar={<Prog value={k.achievement} />}>
              {k.achievement == null ? <span style={{ color: '#85827b' }}>N/A</span> : fmtPct0(k.achievement)}
            </KpiCard>
            <KpiCard
              icon={<TrendIcon />}
              label={`Redeemed % (${model.redeemedPeriodLabel})`}
              sub={
                <span className="whitespace-nowrap">
                  {rd.ly == null ? `${model.shortPrev}: N/A` : `${model.shortPrev}: ${fmtPct1(rd.ly)}`}
                </span>
              }
            >
              {rd.ty == null ? <span style={{ color: '#85827b' }}>N/A</span> : fmtPct1(rd.ty)}
            </KpiCard>
          </div>

          <div className="grid" style={{ gridTemplateColumns: '1.32fr 1fr', gap: u(25) }}>
            <div className="min-w-0 bg-white flex flex-col" style={{ height: u(212), borderRadius: u(14), border: `1px solid ${BORDER}`, boxShadow: SHADOW, padding: `${u(12)} ${u(22)} ${u(6)} ${u(26)}` }}>
              <div className="flex items-start justify-between" style={{ gap: u(12) }}>
                <h2 style={{ ...HEAD, fontSize: t(21.2) }}>Monthly Performance Trend</h2>
                <div className="flex items-center whitespace-nowrap" style={{ gap: u(26), fontSize: t(14.5), paddingTop: u(4) }}>
                  {[[GOLD, `${model.shortCur} Actual`, true], ['#9c988f', `${model.shortPrev} Actual`, false]].map(([col, name, solid]) => (
                    <span key={name} className="inline-flex items-center" style={{ gap: u(8) }}>
                      <svg viewBox="0 0 34 12" style={{ width: u(34), height: u(12) }} aria-hidden="true">
                        <line x1="0" y1="6" x2="34" y2="6" stroke={col} strokeWidth="2.4" />
                        <circle cx="17" cy="6" r="4" fill={solid ? GOLD : '#fff'} stroke={col} strokeWidth="2" />
                      </svg>
                      {name}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex-1 min-h-0" style={{ marginTop: u(2) }}>
                <TrendChart data={view.monthly} cur={model.shortCur} prev={model.shortPrev} />
              </div>
            </div>
            <div className="min-w-0 bg-white" style={{ height: u(212), borderRadius: u(14), border: `1px solid ${BORDER}`, boxShadow: SHADOW, padding: `${u(14)} ${u(22)} ${u(14)} ${u(26)}` }}>
              <h2 style={{ ...HEAD, fontSize: t(21.2) }}>Total Cinemas</h2>
              <div className="grid grid-cols-2" style={{ gap: u(16), marginTop: u(18) }}>
                {[
                  { label: `Total Cinemas ${model.shortPrev}`, n: c.activePrev },
                  { label: `Total Cinemas ${model.shortCur}`, n: c.activeCur }
                ].map((tile) => (
                  <div key={tile.label} className="min-w-0 flex items-center" style={{ gap: u(14), padding: `0 ${u(18)}`, height: u(124), borderRadius: u(12), background: '#f8f3e6', border: `1px solid ${BORDER}` }}>
                    <BuildingIcon />
                    <div className="min-w-0">
                      <div className="font-semibold leading-snug" style={{ fontSize: t(17.5) }}>{tile.label}</div>
                      <div className="leading-tight" style={{ ...FIG, fontSize: t(46) }}>{tile.n.toLocaleString('en-IN')}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white" style={{ borderRadius: u(14), border: `1px solid ${BORDER}`, boxShadow: SHADOW, padding: `${u(18)} ${u(18)} ${u(14)}` }}>
            <div style={{ padding: `0 ${u(8)}`, marginBottom: u(12) }}>
              <h2 style={{ ...HEAD, fontSize: t(21.8) }}>Cinema Activation vs Target</h2>
            </div>
            <div className="max-h-[600px] overflow-y-auto rounded-md border border-warmgray-border" style={{ '--tint': '#faf8f4', '--hov': '#f4e6c8', scrollbarGutter: 'stable' }}>
              <table className="border-separate border-spacing-0 table-fixed w-full" style={{ fontSize: 15 }}>
                <colgroup>
                  {COLUMNS.map((col) => (
                    <col key={col.key} style={{ width: col.width }} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    {COLUMNS.map((col) => {
                      const active = sort.key === col.key && (col.key !== 'zone' || sort.step < view.shownGroups.length) && (col.key !== 'cinema' || sort.step < 2)
                      return (
                        <th
                          key={col.key}
                          onClick={() => toggleSort(col.key)}
                          aria-sort={active && col.key !== 'zone' && col.key !== 'cinema' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                          title={active && sortHint(col.key) ? sortHint(col.key) : undefined}
                          className="sticky top-0 z-10 px-1 h-14 align-middle text-center font-extrabold text-[13px] uppercase tracking-wide leading-tight cursor-pointer select-none hover:bg-gold-light"
                          style={{ background: SAND, borderBottom: `1px solid ${SAND_BORDER}`, color: INK }}
                        >
                          <button type="button" className="uppercase tracking-wide font-extrabold leading-tight">
                            {headerLabel(col, model)}
                            <span className="inline-block w-4 ml-1.5 text-left" style={{ color: GOLD }}>
                              {active ? (col.key === 'zone' || col.key === 'cinema' ? '▼' : sort.dir === 'asc' ? '▲' : '▼') : ''}
                            </span>
                          </button>
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody>
                  {view.table.length === 0 && (
                    <tr>
                      <td colSpan={COLUMNS.length} className="px-3 py-8 text-center italic text-warmgray-muted">
                        No cinemas for the selected region.
                      </td>
                    </tr>
                  )}
                  {view.table.map((r) => (
                    <tr key={r.cinema} className="odd:bg-white even:bg-[var(--tint)] hover:!bg-[var(--hov)]">
                      <td className={TD}>{zoneLabel(r.zone)}</td>
                      <td className={TD} title={r.cinema}>
                        <div className="leading-[1.25] text-[14px]" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'break-word' }}>{r.cinema}</div>
                      </td>
                      <td className={`${TD} tabular-nums`}>{r.noBase ? <span className="font-normal text-warmgray-muted">No base</span> : fmtAmt(r.fy26Target)}</td>
                      <td className={`${TD} tabular-nums font-bold`}>{fmtAmt(r.ty)}</td>
                      <td className={`${TD} tabular-nums`}>{r.noBase ? <span className="font-normal text-warmgray-muted">No base</span> : fmtAmt(r.targetSame)}</td>
                      <td className={TD}>
                        {r.noBase ? (
                          <span className="font-normal text-warmgray-muted">No base</span>
                        ) : (
                          <span className="font-bold tabular-nums whitespace-nowrap" style={{ color: r.variance >= 0 ? GREEN : RED }}>{fmtSigned(r.variance)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className={TF} style={TF_STYLE} colSpan={2}>
                      Total · {view.scopeLabel}
                    </td>
                    <td className={TF} style={TF_STYLE}>{fmtAmt(view.total.fy26Target)}</td>
                    <td className={TF} style={TF_STYLE}>{fmtAmt(view.total.ty)}</td>
                    <td className={TF} style={TF_STYLE}>{fmtAmt(view.total.targetSame)}</td>
                    <td className={TF} style={{ ...TF_STYLE, color: view.total.variance >= 0 ? GREEN : RED }}>{fmtSigned(view.total.variance)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
