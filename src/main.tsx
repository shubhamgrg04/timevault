import '@fontsource/bagel-fat-one/latin-400.css'
import '@fontsource/bagel-fat-one/latin-ext-400.css'
import '@fontsource-variable/onest'
import './styles/index.css'
import { MotionConfig } from 'framer-motion'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AnswerPage } from './pages/AnswerPage'
import { GroupWallPage } from './pages/GroupWallPage'
import { LandingPage } from './pages/LandingPage'
import { NewVaultPage } from './pages/NewVaultPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { VaultPage } from './pages/VaultPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/g/:slug" element={<GroupWallPage />} />
          <Route path="/new" element={<NewVaultPage />} />
          {/* What /new was called before vaults could be either. */}
          <Route path="/solo" element={<Navigate to="/new" replace />} />
          <Route path="/vault" element={<VaultPage />} />
          <Route path="/answer" element={<AnswerPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
)
