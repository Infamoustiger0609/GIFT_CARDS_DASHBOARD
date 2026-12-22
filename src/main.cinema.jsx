import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import CinemaApp from './CinemaApp.jsx'
import './index.css'

// Entry for the cinema-only build (`vite --mode cinema`, see vite.config.js: it points
// index.html at this file instead of main.jsx). The gift card app (App.jsx, its pages and
// data modules) is never imported from here, so it is not part of that bundle at all.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <CinemaApp />
    </BrowserRouter>
  </React.StrictMode>
)
