import React from 'react'
import { createRoot } from 'react-dom/client'
import './styles/reset.css'
import './styles/tokens.css'
import './styles/components.css'
import App from './App'
import { ToastProvider } from './components/ui/Toast'

const root = createRoot(document.getElementById('root') as HTMLElement)
root.render(
  <ToastProvider>
    <App />
  </ToastProvider>
)
