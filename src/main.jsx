import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { logNarratorConsoleMessage } from './utils/narratorConsole.js'
// Loaded on demand so chess.js and the puzzle data stay out of the main site bundle.
const Error404 = lazy(() => import('./pages/Error404.jsx'))

const is404 = window.location.pathname !== '/' && window.location.pathname !== ''

logNarratorConsoleMessage()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {is404 ? <Suspense fallback={null}><Error404 /></Suspense> : <App />}
  </StrictMode>,
)
