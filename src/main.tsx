import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { queryClient } from '@/app/queryClient.ts'
import { AppRouter } from '@/app/router.tsx'
import { AuthProvider } from '@/auth/AuthProvider.tsx'
import '@/styles/tokens.css'
import '@/styles/global.css'
import '@/ui/ui.css'
import '@/shells/shells.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
