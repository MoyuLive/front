import { lazy, Suspense } from 'react'
import { LinearProgress } from '@mui/material'
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom'

import Home from './pages/Home.tsx'
import ProtectedRoute from './components/ProtectedRoute.tsx'

const Room = lazy(() => import('./pages/Room.tsx'))
const Login = lazy(() => import('./pages/Login.tsx'))
const Admin = lazy(() => import('./pages/Admin.tsx'))

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LinearProgress aria-label="加载中" sx={{ width: '100%' }} />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/live" element={<Navigate to="/" replace />} />
          <Route path="/live/:roomId" element={<Room />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin" element={<ProtectedRoute />}>
            <Route index element={<Admin />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
