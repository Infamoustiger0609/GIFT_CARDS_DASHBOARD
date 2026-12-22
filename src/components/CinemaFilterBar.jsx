import React from 'react'
import { useLocation } from 'react-router-dom'
import Select from './Select'
import { useFilters, useFilterControls } from '../lib/FilterContext'
import { monthLabel } from '../lib/format'
import { regionLabel } from '../lib/constants'

// Cinema-only build: the three filters the Cinema Target pages use (Financial Year,
// Month, Region), in the same bar, same grid cells and styling as the full app's
// FilterBar. The filters that don't apply are removed, not greyed. On a zone detail
// page Region stays greyed out (that page is already scoped to one region).
// West and Central are one choice here ("West + Central", like the page's own West + Central group).
// The stored filter still holds the real zones (WEST and CENTRAL), so the pages and the model
// are unchanged: picking the merged option selects both, and either one alone shows as it.
const MERGED = 'WEST_CENTRAL'
const MERGED_ZONES = ['WEST', 'CENTRAL']
const toDisplay = (sel) => {
  const out = []
  for (const v of sel) {
    const mapped = MERGED_ZONES.includes(v) ? MERGED : v
    if (!out.includes(mapped)) out.push(mapped)
  }
  return out
}
const fromDisplay = (sel) => sel.flatMap((v) => (v === MERGED ? MERGED_ZONES : [v]))

export default function CinemaFilterBar() {
  const { options } = useFilters()
  const { filters, setFilter } = useFilterControls()
  const onZonePage = /^\/cinema-target\/(north|south|east|west-central)\/?$/i.test(useLocation().pathname)
  const regionOptions = [...new Set(options.regions.map((r) => (MERGED_ZONES.includes(r) ? MERGED : r)))]
    .map((r) => ({ value: r, label: r === MERGED ? 'WEST + CENTRAL' : regionLabel(r) }))
    .sort((a, b) => a.label.localeCompare(b.label))
  return (
    <div className="bg-card border border-warmgray-border rounded-lg px-2.5 py-0.5 relative">
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-11 gap-1 items-end">
        <Select label="Financial Year" value={filters.fy} options={options.fys} onChange={(v) => setFilter('fy', v)} />
        <Select
          label="Month"
          value={filters.month}
          options={options.months.map((m) => ({ value: m, label: monthLabel(m) }))}
          onChange={(v) => setFilter('month', v)}
        />
        <Select
          label="Region"
          value={toDisplay(filters.region)}
          options={regionOptions}
          onChange={(v) => setFilter('region', fromDisplay(v))}
          disabled={onZonePage}
          disabledReason="Not available on this page"
        />
      </div>
    </div>
  )
}
