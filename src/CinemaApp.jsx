import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import CinemaLayout from './components/CinemaLayout'
import { FilterProvider } from './lib/FilterContext'
import CinemaLanding from './pages/cinema/CinemaLanding'
import CinemaDetail from './pages/cinema/CinemaDetail'

// Cinema-only build (VITE_APP_MODE=cinema). / and any unknown path go to the landing page.
export default function CinemaApp() {
  return (
    <FilterProvider>
      <Routes>
        <Route element={<CinemaLayout />}>
          <Route path="/cinema-target" element={<CinemaLanding />} />
          <Route path="/cinema-target/:zone" element={<CinemaDetail />} />
          <Route path="*" element={<Navigate to="/cinema-target" replace />} />
        </Route>
      </Routes>
    </FilterProvider>
  )
}
