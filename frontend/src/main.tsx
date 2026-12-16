import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/500.css'
import '@fontsource/instrument-sans/600.css'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import './styles/tokens.css'
import './styles/global.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { createQueryClient } from './api/queryClient'
import { Providers } from './components/Providers'

const root = document.getElementById('root')
if (!root) throw new Error('The page has no #root element.')

const client = createQueryClient()

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <Providers client={client}>
        <App />
      </Providers>
    </BrowserRouter>
  </StrictMode>,
)
