import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/tiro-devanagari-marathi/devanagari-400.css'
import '@fontsource/tiro-devanagari-marathi/latin-400.css'
import '@fontsource-variable/anek-devanagari'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
