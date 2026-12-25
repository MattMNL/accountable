import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/500.css'
import '@fontsource/instrument-sans/600.css'
import '@fontsource/instrument-serif/400.css'
// Numbers only, so just its basic Latin file: the whole set would put six more alphabets in the CSS (PERF-4).
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import './styles/tokens.css'
import './styles/global.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { createQueryClient } from './api/queryClient'
import { Providers } from './components/Providers'
import { SessionProvider } from './features/auth/SessionProvider'
import { followTheBrowser } from './lib/language'
import { followTheDevice } from './lib/theme'

const root = document.getElementById('root')
if (!root) throw new Error('The page has no #root element.')

const client = createQueryClient()

// While System is chosen, the theme follows the device (GEN-6).
followTheDevice()

// The language is known before anything is drawn, and while System is chosen it follows the browser (LANG-2).
followTheBrowser()

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <Providers client={client}>
        <SessionProvider>
          <App />
        </SessionProvider>
      </Providers>
    </BrowserRouter>
  </StrictMode>,
)
