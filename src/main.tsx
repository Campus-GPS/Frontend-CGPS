import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './services/installPrompt' // early, so the browser's install event is not missed
import './services/serviceWorker' // takes new versions as soon as they are deployed
import App from './App.tsx'
import ServerGate from './components/ServerGate.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ServerGate>
      <App />
    </ServerGate>
  </StrictMode>,
)
