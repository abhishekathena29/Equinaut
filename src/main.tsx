import { createRoot } from 'react-dom/client'
import '@fontsource-variable/sora/wght.css'
import '@fontsource-variable/archivo/wdth.css'
import './index.css'
import App from './App.tsx'

history.scrollRestoration = 'manual'
createRoot(document.getElementById('root')!).render(<App />)
