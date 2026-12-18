import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

export default function RequireAuth() {
  const { isAuthenticated, loading, user } = useAuth()

  if (loading) return null
  if (!isAuthenticated) return <Navigate to="/login" replace />

  // Tahan seluruh halaman terlindungi sampai pernyataan disetujui.
  // Modal kepatuhan ditampilkan oleh AuthProvider.
  if (user?.wajib_pernyataan === true) return null

  return <Outlet />
}
