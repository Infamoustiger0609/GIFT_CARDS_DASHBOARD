import { useEffect, useMemo, useState } from 'react'
import { useFilters } from '../../lib/FilterContext'
import { NONE_SELECTED } from '../../lib/constants'

// Shared data layer for the Cinema Target pages (landing + detail).
// Two cubes, loaded lazily and only on these routes (module-level cached
// promises, same pattern as the other lazy cubes):
//   cinemaActivationCube.json — Outlet x Month: ActivationAmount
//   cinemaRedemptionCube.json — Outlet x Month x ActivationPeriod (the cohort
//     the card was activated in): RedemptionAmount. Outlet is the cinema that
//     ACTIVATED the card, so redemptions attach to the activating cinema/zone.
//
//   TY            = the selected months of the selected FY
//   LY            = the same calendar months of the previous FY
//   Target        = 1.2 x LY
//   Redeemed % TY = RedemptionAmount (cohort = selected FY, YearMonth from the
//                   FY start through the last selected month) / ActivationAmount
//                   over the same months. LY = previous FY's cohort, same months.
//                   Pre-FY25 cohort rows are ignored.
// FYs run Apr–Mar and are named by START year here (FY25 = Apr 25 – Mar 26).
// Nothing below knows a year or a month: the cohort labels are built from the
// selected FY and checked against the cube's own ActivationPeriod values.
export const TARGET_UPLIFT = 1.2
export const ZONES = ['NORTH', 'SOUTH', 'EAST', 'WEST', 'CENTRAL']
export const zoneLabel = (z) => z.charAt(0) + z.slice(1).toLowerCase()
// The four display groups, in screen order. West and Central are combined into one
// group; every cinema still carries its real zone (WEST or CENTRAL) in the table.
export const GROUPS = [
  { key: 'NORTH', slug: 'north', label: 'North', zones: ['NORTH'] },
  { key: 'SOUTH', slug: 'south', label: 'South', zones: ['SOUTH'] },
  { key: 'EAST', slug: 'east', label: 'East', zones: ['EAST'] },
  { key: 'WEST_CENTRAL', slug: 'west-central', label: 'West + Central', zones: ['WEST', 'CENTRAL'] }
]
export const groupOfZone = (z) => GROUPS.find((g) => g.zones.includes(z))
export const groupBySlug = (slug) => GROUPS.find((g) => g.slug === slug)
export const matchesSel = (sel, v) => sel.length === 0 || sel.includes(v)

const cache = {}
function loadOnce(key, url) {
  if (!cache[key]) {
    cache[key] = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .catch((err) => {
        cache[key] = null
        throw err
      })
  }
  return cache[key]
}

export const yy = (n) => String(n).slice(-2)
const monthsOfFy = (start) => Array.from({ length: 12 }, (_, i) => (i < 9 ? `${start}-${String(i + 4).padStart(2, '0')}` : `${start + 1}-${String(i - 8).padStart(2, '0')}`))
export const shiftYear = (ym, d) => `${Number(ym.slice(0, 4)) + d}${ym.slice(4)}`

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// The ONE period label used on every Cinema Target page, derived from the selected months of the FY:
//   continuous from the FY's first month (Apr)  -> "YTD Nov 26"
//   a single month                              -> "Nov 26"
//   a gap / not starting in Apr                 -> "Apr–May, Aug–Nov 26"
export function periodLabel(selectedMonths, fy) {
  const fyM = monthsOfFy(fy)
  const idx = [...new Set(selectedMonths)].map((m) => fyM.indexOf(m)).filter((i) => i >= 0).sort((x, y) => x - y)
  if (idx.length === 0) return ''
  const name = (i) => MON[Number(fyM[i].slice(5)) - 1]
  const yr = (i) => fyM[i].slice(2, 4)
  const last = idx[idx.length - 1]
  if (idx.length === 1) return `${name(last)} ${yr(last)}`
  if (idx[0] === 0 && idx.every((v, i) => v === i)) return `YTD ${name(last)} ${yr(last)}`
  const runs = []
  for (const i of idx) {
    const r = runs[runs.length - 1]
    if (r && i === r[1] + 1) r[1] = i
    else runs.push([i, i])
  }
  const oneYear = new Set(idx.map(yr)).size === 1
  const part = ([a, b]) => (a === b ? name(a) : `${name(a)}–${name(b)}`) // year added once at the end
  if (oneYear) return `${runs.map(part).join(', ')} ${yr(last)}`
  return runs.map(([a, b]) => (a === b ? `${name(a)} ${yr(a)}` : `${name(a)} ${yr(a)}–${name(b)} ${yr(b)}`)).join(', ')
}

// ---- formatting: lakh / crore, Indian grouping, never millions ----
const CRORE = 1e7
const LAKH = 1e5
export function fmtAmt(rupees) {
  const abs = Math.abs(rupees)
  const sign = rupees < 0 ? '−' : ''
  if (abs >= 100 * CRORE) return `${sign}₹${(abs / CRORE).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`
  return `${sign}₹${(abs / LAKH).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L`
}
export function fmtSigned(rupees) {
  if (Math.abs(rupees) < 0.5) return fmtAmt(0)
  return `${rupees > 0 ? '+' : ''}${fmtAmt(rupees)}`
}
// KPI tiles/boxes: whole numbers, no decimals.
export function fmtAmt0(rupees) {
  const abs = Math.abs(rupees)
  const [div, unit] = abs >= 100 * CRORE ? [CRORE, 'Cr'] : [LAKH, 'L']
  const rounded = Math.round(abs / div)
  return `${rupees < 0 && rounded !== 0 ? '−' : ''}₹${rounded.toLocaleString('en-IN')} ${unit}`
}
export const fmtPct0 = (p) => `${Math.round(p).toLocaleString('en-IN')}%`
export const fmtPct1 = (p) => `${p.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`

export function useCinemaModel() {
  const { filters, options } = useFilters()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  const [redRows, setRedRows] = useState(null)
  const [redError, setRedError] = useState(null)

  useEffect(() => {
    let live = true
    loadOnce('act', '/data/cinemaActivationCube.json').then(
      (r) => live && setRows(r),
      (e) => live && setError(e)
    )
    loadOnce('red', '/data/cinemaRedemptionCube.json').then(
      (r) => live && setRedRows(r),
      (e) => live && setRedError(e)
    )
    return () => {
      live = false
    }
  }, [])

  // Per-cinema month lookup + per-zone activation by month, built once per load.
  const cube = useMemo(() => {
    if (!rows || rows.length === 0) return null
    const byCinema = new Map()
    const zoneAct = new Map() // zone -> Map(month -> amount)
    const present = new Set()
    for (const r of rows) {
      let c = byCinema.get(r.Outlet)
      if (!c) {
        c = { cinema: r.Outlet, zone: r.Region_Clean, byMonth: new Map() }
        byCinema.set(r.Outlet, c)
      }
      const a = r.ActivationAmount || 0
      c.byMonth.set(r.YearMonth, (c.byMonth.get(r.YearMonth) || 0) + a)
      let z = zoneAct.get(r.Region_Clean)
      if (!z) zoneAct.set(r.Region_Clean, (z = new Map()))
      z.set(r.YearMonth, (z.get(r.YearMonth) || 0) + a)
      present.add(r.YearMonth)
    }
    return { cinemas: [...byCinema.values()], zoneAct, present }
  }, [rows])

  // zone -> cohort -> Map(month -> RedemptionAmount); null when the cube is missing/failed.
  const redCube = useMemo(() => {
    if (!redRows || redRows.length === 0) return null
    const zoneRed = new Map()
    const periods = new Set()
    for (const r of redRows) {
      periods.add(r.ActivationPeriod)
      let z = zoneRed.get(r.Region_Clean)
      if (!z) zoneRed.set(r.Region_Clean, (z = new Map()))
      let p = z.get(r.ActivationPeriod)
      if (!p) z.set(r.ActivationPeriod, (p = new Map()))
      p.set(r.YearMonth, (p.get(r.YearMonth) || 0) + (r.RedemptionAmount || 0))
    }
    return { zoneRed, periods }
  }, [redRows])

  const model = useMemo(() => {
    if (!cube) return null
    const fySel = filters.fy
    if (fySel.length === 1 && fySel[0] === NONE_SELECTED) return { empty: 'No financial year selected.' }
    const names = fySel.length === 0 ? options.fys : fySel
    const starts = names.map((n) => Number((/FY(\d{4})/.exec(n) || [])[1])).filter(Boolean)
    if (starts.length === 0) return { empty: 'No financial year selected.' }
    const fy = Math.max(...starts)
    const fyMonths = monthsOfFy(fy)
    const monthSel = filters.month
    if (monthSel.length === 1 && monthSel[0] === NONE_SELECTED) return { empty: 'No months selected.' }
    const tyMonths = (monthSel.length === 0 ? fyMonths.filter((m) => cube.present.has(m)) : fyMonths.filter((m) => monthSel.includes(m))).sort()
    if (tyMonths.length === 0) return { empty: 'The cinema data has no activity for the selected months.' }
    const lyMonths = tyMonths.map((m) => shiftYear(m, -1))
    const prevFyMonths = monthsOfFy(fy - 1)
    const sum = (c, months) => months.reduce((a, m) => a + (c.byMonth.get(m) || 0), 0)
    const cinemas = cube.cinemas.map((c) => {
      const fy25 = sum(c, prevFyMonths)
      const ly = sum(c, lyMonths)
      const ty = sum(c, tyMonths)
      const noBase = fy25 <= 0
      return {
        cinema: c.cinema,
        zone: c.zone,
        byMonth: c.byMonth,
        fy25,
        ly,
        ty,
        noBase,
        fy26Target: noBase ? null : TARGET_UPLIFT * fy25,
        targetSame: noBase ? null : TARGET_UPLIFT * ly,
        achievement: noBase || ly <= 0 ? null : (ty / (TARGET_UPLIFT * ly)) * 100,
        variance: noBase ? null : ty - TARGET_UPLIFT * ly
      }
    })

    // Redeemed %: cohort = the FY, months = FY start through the LAST selected month.
    const last = tyMonths[tyMonths.length - 1]
    const tyCum = fyMonths.filter((m) => m <= last)
    const lyCum = tyCum.map((m) => shiftYear(m, -1))
    const tyPeriod = `FY${yy(fy)}`
    const lyPeriod = `FY${yy(fy - 1)}`
    const redeemedFor = (zones) => {
      const one = (period, months) => {
        if (!redCube || !redCube.periods.has(period)) return null
        let red = 0
        let base = 0
        for (const z of zones) {
          const rm = redCube.zoneRed.get(z)?.get(period)
          const am = cube.zoneAct.get(z)
          for (const m of months) {
            red += rm?.get(m) || 0
            base += am?.get(m) || 0
          }
        }
        return base > 0 ? (red / base) * 100 : null
      }
      const ty = one(tyPeriod, tyCum)
      const ly = one(lyPeriod, lyCum)
      return { ty, ly, delta: ty != null && ly != null ? ty - ly : null }
    }
    return {
      fy,
      cinemas,
      redeemedFor,
      noPriorData: !prevFyMonths.some((m) => cube.present.has(m)),
      // Labels name the fiscal years in full: FY 26-27 (this year) and FY 25-26 (last year).
      shortPrev: `FY ${yy(fy - 1)}-${yy(fy)}`,
      shortCur: `FY ${yy(fy)}-${yy(fy + 1)}`,
      // Months on the trend chart: FY start through the last selected month; hasMonth says whether the cube has data for it.
      chartMonths: tyCum,
      // The selected months of the selected FY (all months with data when Month is unrestricted), ascending.
      tyMonths,
      hasMonth: (m) => cube.present.has(m),
      // One label for the selected months everywhere ("YTD Nov 26"); Redeemed % uses its own FY-start-to-last-month window.
      periodLabel: periodLabel(tyMonths, fy),
      redeemedPeriodLabel: periodLabel(tyCum, fy)
    }
  }, [cube, redCube, filters.fy, filters.month, options.fys])

  // KPI numbers for a list of cinemas (a zone, or the Region-filtered total).
  function kpiOf(list, zones) {
    let ly = 0
    let ty = 0
    for (const c of list) {
      ly += c.ly
      ty += c.ty
    }
    const target = TARGET_UPLIFT * ly
    return {
      ly,
      ty,
      target,
      growth: ly > 0 ? (ty / ly - 1) * 100 : null,
      achievement: target > 0 ? (ty / target) * 100 : null,
      redeemed: model && !model.empty ? model.redeemedFor(zones) : { ty: null, ly: null, delta: null }
    }
  }

  return { rows, error, redError, model, kpiOf }
}
