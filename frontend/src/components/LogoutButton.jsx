import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import AdminIcon from './admin/AdminIcon.jsx'
import '../styles/logout-button.css'

export default function LogoutButton() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [loading, setLoading] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const cancelRef = useRef(null)

  // Saat pop up terbuka: fokus ke tombol Batal, dan Esc untuk menutup.
  useEffect(() => {
    if (!confirmOpen) return undefined
    cancelRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape' && !loading) setConfirmOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmOpen, loading])

  const handleLogout = async () => {
    if (loading) return
    setLoading(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } finally {
      setLoading(false)
      setConfirmOpen(false)
    }
  }

  const closeModal = () => {
    if (!loading) setConfirmOpen(false)
  }

  return (
    <>
      <button className="platform-logout sidebar__logout" type="button" onClick={() => setConfirmOpen(true)}>
        <AdminIcon name="logout" />
        <span>Keluar</span>
      </button>

      {confirmOpen && createPortal(
        <div className="logout-modal" onClick={closeModal}>
          <div className="logout-modal__box" role="alertdialog" aria-modal="true" aria-labelledby="logout-modal-title" aria-describedby="logout-modal-text" onClick={(e) => e.stopPropagation()}>
            <span className="logout-modal__icon"><AdminIcon name="logout" /></span>
            <h2 id="logout-modal-title">Keluar dari akun?</h2>
            <p id="logout-modal-text">Kamu perlu masuk lagi untuk mengakses platform.</p>
            <div className="logout-modal__actions">
              <button ref={cancelRef} type="button" className="logout-modal__btn logout-modal__btn--ghost" onClick={closeModal} disabled={loading}>Batal</button>
              <button type="button" className="logout-modal__btn logout-modal__btn--danger" onClick={handleLogout} disabled={loading}>{loading ? 'Keluar...' : 'Ya, keluar'}</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
