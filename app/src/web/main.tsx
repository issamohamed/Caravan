import '@fontsource/gloock/latin-400.css'
import '@fontsource-variable/outfit/wght.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import '../styles/base.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MockAdapter } from '../data/mock'
import { DEMO_DAY } from '../seed/day'
import { App } from './App'
import { morningArrivals } from './morning'

void new MockAdapter().day(DEMO_DAY).then((records) =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App arrivals={morningArrivals(records)} />
    </StrictMode>,
  ),
)
