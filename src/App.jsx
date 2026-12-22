import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import { FilterProvider } from './lib/FilterContext'
import Overview from './pages/Overview'
import Activation from './pages/Activation'
import RedemptionBoxOffice from './pages/RedemptionBoxOffice'
import RedemptionFnb from './pages/RedemptionFnb'
import CancelRedeem from './pages/CancelRedeem'
import CardJourney from './pages/CardJourney'
import Summary from './pages/Summary'
import ChannelPerformance from './pages/ChannelPerformance'
import CinemaLanding from './pages/cinema/CinemaLanding'
import CinemaDetail from './pages/cinema/CinemaDetail'

export default function App() {
  return (
    <FilterProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Overview />} />
          <Route path="/activation" element={<Activation />} />
          <Route path="/redemption/box-office" element={<RedemptionBoxOffice />} />
          <Route path="/redemption/fnb" element={<RedemptionFnb />} />
          {/* Trends was removed 2026-12-17; keep old bookmarks working. */}
          <Route path="/trends" element={<Navigate to="/" replace />} />
          <Route path="/cancel-redeem" element={<CancelRedeem />} />
          <Route path="/card-journey" element={<CardJourney />} />
          <Route path="/summary" element={<Summary />} />
          <Route path="/channel-performance" element={<ChannelPerformance />} />
          <Route path="/cinema-performance" element={<Navigate to="/cinema-target" replace />} />
          <Route path="/cinema-budget" element={<Navigate to="/cinema-target" replace />} />
          <Route path="/cinema-budget/*" element={<Navigate to="/cinema-target" replace />} />
          <Route path="/cinema-target" element={<CinemaLanding />} />
          <Route path="/cinema-target/:zone" element={<CinemaDetail />} />
        </Route>
      </Routes>
    </FilterProvider>
  )
}
