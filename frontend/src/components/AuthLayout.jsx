import { Outlet, useLocation } from 'react-router-dom'
import '../styles/auth.css'

function AuthLayout() {
  const { pathname } = useLocation()

  if (
    pathname === '/login' ||
    pathname === '/registrasi/bem' ||
    pathname === '/registrasi/hmj-ukm' ||
    pathname === '/registrasi/anggota'
  ) {
    return <Outlet />
  }

  return (
    <div className="auth-shell">
      <div className="auth-panel">
        <div className="auth-panel__inner">
          <p className="auth-brand">ORMAVERS</p>
          <div className="auth-card">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  )
}

export default AuthLayout
