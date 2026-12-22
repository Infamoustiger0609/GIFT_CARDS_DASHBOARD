import React, { createContext, useContext, useMemo, useState, useCallback, useEffect, useRef, useDeferredValue } from 'react'
import { fyOf, NONE_SELECTED } from './constants'
import { loadOnce } from '../pages/cinema/cinemaData'

// Cinema-only build (VITE_APP_MODE=cinema): a small stand-in for FilterContext.jsx.
// vite.config.js aliases every import of lib/FilterContext to this file in cinema
// mode, so the Cinema pages (which call useFilters()/useFilterControls()) run
// unchanged while none of the gift card data code is bundled or fetched.
//
// It exposes the same three things the Cinema pages and filter bar read:
//   filters  { fy, month, region }  (arrays; [] = unrestricted, [NONE_SELECTED] = nothing)
//   options  { fys, months, regions }  derived from cinemaActivationCube.json
//   setFilter, with the same FY -> Month pruning as the full app
// The only data it loads is cinemaActivationCube.json (via the same cached loader
// the Cinema model uses, so the file is requested once).
// Default: the latest FY in the data, Month unrestricted, Region unrestricted.

const DEFAULTS = { fy: [], month: [], region: [] }

const FilterContext = createContext(null)
const FilterControlsContext = createContext(null)

export function FilterProvider({ children }) {
  const [filters, setFilters] = useState(DEFAULTS)
  const dFilters = useDeferredValue(filters)
  const [loaded, setLoaded] = useState(null)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const defaultsRef = useRef(DEFAULTS)

  useEffect(() => {
    let cancelled = false
    loadOnce('act', '/data/cinemaActivationCube.json').then(
      (rows) => {
        if (cancelled) return
        let latest = null
        for (const r of rows) if (latest === null || r.YearMonth > latest) latest = r.YearMonth
        defaultsRef.current = latest ? { ...DEFAULTS, fy: [fyOf(latest)] } : DEFAULTS
        setFilters(defaultsRef.current)
        setLoaded(rows)
      },
      (err) => !cancelled && setError(err)
    )
    return () => {
      cancelled = true
    }
  }, [])

  // Release the pages only once the deferred copy has caught up with the default.
  useEffect(() => {
    if (loaded && !data && dFilters === filters && filters === defaultsRef.current) setData(loaded)
  }, [loaded, data, dFilters, filters])

  const setFilter = useCallback((key, value) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value || [] }
      if (key !== 'fy') return next
      const monthIsNone = prev.month.length === 1 && prev.month[0] === NONE_SELECTED
      if (prev.month.length === 0 || monthIsNone) return next
      const fySel = next.fy
      if (fySel.length === 1 && fySel[0] === NONE_SELECTED) {
        next.month = []
        return next
      }
      if (fySel.length === 0) return next
      const pruned = prev.month.filter((m) => fySel.includes(fyOf(m)))
      next.month = pruned.length > 0 ? pruned : []
      return next
    })
  }, [])

  const resetFilters = useCallback(() => setFilters(defaultsRef.current), [])

  const options = useMemo(() => {
    if (!data) return { fys: [], months: [], regions: [] }
    const allMonths = [...new Set(data.map((r) => r.YearMonth))].sort()
    const fys = [...new Set(allMonths.map(fyOf))].sort()
    const sel = dFilters.fy
    const none = sel.length === 1 && sel[0] === NONE_SELECTED
    const months = none ? [] : sel.length === 0 ? allMonths : allMonths.filter((m) => sel.includes(fyOf(m)))
    const regions = [...new Set(data.map((r) => r.Region_Clean))].sort()
    return { fys, months, regions }
  }, [data, dFilters.fy])

  const value = useMemo(
    () => ({ filters: dFilters, options, isLoading: !data && !error, error }),
    [dFilters, options, data, error]
  )
  const controls = useMemo(() => ({ filters, setFilter, resetFilters, countsPending: false }), [filters, setFilter, resetFilters])

  return (
    <FilterControlsContext.Provider value={controls}>
      <FilterContext.Provider value={value}>{children}</FilterContext.Provider>
    </FilterControlsContext.Provider>
  )
}

export function useFilters() {
  const ctx = useContext(FilterContext)
  if (!ctx) throw new Error('useFilters must be used within FilterProvider')
  return ctx
}

export function useFilterControls() {
  const ctx = useContext(FilterControlsContext)
  if (!ctx) throw new Error('useFilterControls must be used within FilterProvider')
  return ctx
}
