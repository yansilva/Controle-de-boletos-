import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router'
import { Loader2 } from 'lucide-react'
import Layout from './components/Layout'
import Cadastro from './pages/Cadastro'

// O Quadro carrega a biblioteca de arrastar e soltar, então fica em um chunk separado
const Quadro = lazy(() => import('./pages/Quadro'))
const Arquivados = lazy(() => import('./pages/Arquivados'))
const Relatorios = lazy(() => import('./pages/Relatorios'))

function CarregandoPagina() {
  return (
    <div className="flex items-center justify-center min-h-[400px]" role="status" aria-label="Carregando">
      <Loader2 size={32} className="animate-spin text-[var(--color-text-secondary)]" />
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Suspense fallback={<CarregandoPagina />}>
          <Routes>
            <Route path="/" element={<Cadastro />} />
            <Route path="/quadro" element={<Quadro />} />
            <Route path="/relatorios" element={<Relatorios />} />
            <Route path="/arquivados" element={<Arquivados />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  )
}

export default App
