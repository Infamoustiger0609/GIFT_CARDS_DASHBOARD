import React from 'react'
import { Outlet } from 'react-router-dom'
import CinemaFilterBar from './CinemaFilterBar'
import { useFilters } from '../lib/FilterContext'

// Cinema-only build: same header (logo, ribbon colour, height), no nav, brand text
// "Cinema Target"; same sticky filter bar wrapper, main and footer as Layout.jsx.
// Side margins shared by the header, filter bar, page content and footer: 2.03% of the window width
// on each side (the same margin the Cinema pages' own breakout uses, see breakoutStyle in
// pages/cinema/cinemaUi.jsx), so all four share the same left and right edges at every width.
const SIDE = { paddingLeft: '2.03%', paddingRight: '2.03%' }

function DataStatus({ isLoading, error }) {
  if (error) {
    return (
      <div className="bg-coral-light border border-coral text-coral rounded-lg px-4 py-6 text-center text-sm mb-6">
        Couldn't load the cinema data ({error.message}). Try refreshing the page.
      </div>
    )
  }
  if (isLoading) {
    return (
      <div className="bg-card border border-warmgray-border rounded-lg px-4 py-10 text-center text-sm text-warmgray-muted mb-6">
        Loading cinema data…
      </div>
    )
  }
  return null
}

export default function CinemaLayout() {
  const { isLoading, error } = useFilters()
  return (
    <div className="min-h-screen bg-cream">
      <div className="sticky top-0 z-40">
        <header className="bg-ribbon text-white shadow-md">
          <div className="py-1 flex items-center justify-between gap-4 flex-wrap" style={SIDE}>
            <div className="flex items-center gap-2.5">
              <img src="/pvr-inox-logo.jpeg" alt="PVR INOX" className="h-8 md:h-10 w-auto" />
              <div className="border-l border-white/20 pl-2.5 hidden sm:block">
                <h1 className="font-serif text-sm font-bold leading-tight">Cinema Target</h1>
              </div>
            </div>
          </div>
        </header>

        {!isLoading && !error && (
          <div className="bg-cream border-b border-warmgray-border shadow-sm py-0.5">
            <div style={SIDE}>
              <CinemaFilterBar />
            </div>
          </div>
        )}
      </div>

      <main className="pt-3 pb-6" style={SIDE}>
        <DataStatus isLoading={isLoading} error={error} />
        {!isLoading && !error && <Outlet />}
      </main>

      <footer className="py-6 text-xs text-warmgray-muted" style={SIDE}>
        PVR INOX Cinema Target · All figures in ₹ Lacs unless noted · Data updates on deploy
      </footer>
    </div>
  )
}
