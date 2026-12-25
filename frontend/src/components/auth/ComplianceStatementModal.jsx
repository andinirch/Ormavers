import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Swal from 'sweetalert2'
import './compliance-statement-modal.css'

function ComplianceStatementModal({ user, onAccept, onLogout }) {
  const navigate = useNavigate()
  const [checked, setChecked] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!user?.wajib_pernyataan) return null

  const sanction = user.pernyataan_sanksi ?? {}
  const level = sanction.tingkat_sanksi
  const description = sanction.keterangan?.trim() || 'Tidak ada keterangan tambahan.'

  const statement = level === 'rendah'
    ? `Akun organisasi Anda saat ini mendapatkan sanksi Pembinaan (Tingkat Rendah) terkait laporan pelanggaran konten. Keterangan: ${description}. Harap perhatikan kembali ketentuan penggunaan platform Ormavers. Pelanggaran berulang dapat dikenakan sanksi yang lebih berat, seperti pembatasan fitur, penangguhan, atau penonaktifan akun.`
    : level === 'tinggi'
      ? `Akun organisasi Anda telah diaktifkan kembali oleh Administrator setelah sebelumnya dikenai sanksi Penangguhan/Penonaktifan. Keterangan: ${description}. Sebelum kembali menggunakan seluruh fitur, Anda wajib menyetujui pernyataan kepatuhan di bawah ini.`
      : `Akun Anda diwajibkan menyetujui pernyataan kepatuhan sebelum menggunakan platform Ormavers. Keterangan: ${description}.`

  const handleAccept = async () => {
    if (!checked || submitting) return

    setSubmitting(true)
    setError('')

    try {
      await onAccept()
      await Swal.fire({
        icon: 'success',
        title: 'Persetujuan berhasil',
        text: 'Pernyataan kepatuhan berhasil disetujui. Anda dapat melanjutkan menggunakan Ormavers.',
        confirmButtonColor: '#2563eb',
      })
    } catch (requestError) {
      setError(
        requestError.response?.data?.message
        ?? 'Persetujuan gagal disimpan. Silakan coba kembali.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleLogout = async () => {
    try {
      await onLogout()
      navigate('/login', { replace: true })
    } catch {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="compliance-overlay">
      <section
        className="compliance-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="compliance-title"
        aria-describedby="compliance-description"
      >
        <div className="compliance-modal__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M12 3 4.5 6v5.2c0 4.5 3.2 7.8 7.5 9.8 4.3-2 7.5-5.3 7.5-9.8V6L12 3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            <path d="M12 8v4m0 3h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>

        <h2 id="compliance-title" className="compliance-modal__title">
          Pernyataan Kepatuhan Akun Organisasi
        </h2>

        <div className="compliance-modal__content">
          <p id="compliance-description">{statement}</p>
        </div>

        <label className="compliance-modal__checkbox">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => {
              setChecked(event.target.checked)
              setError('')
            }}
            disabled={submitting}
          />
          <span>
            Saya menyatakan telah membaca peringatan ini dan berkomitmen
            mematuhi seluruh aturan serta kebijakan konten di platform Ormavers.
          </span>
        </label>

        {error && (
          <p className="compliance-modal__error" role="alert">
            {error}
          </p>
        )}

        <div className="compliance-modal__actions">
          <button
            type="button"
            className="compliance-modal__logout"
            onClick={handleLogout}
            disabled={submitting}
          >
            Keluar
          </button>
          <button
            type="button"
            className="compliance-modal__submit"
            onClick={handleAccept}
            disabled={!checked || submitting}
          >
            {submitting ? 'Menyimpan...' : 'Setuju & Lanjutkan'}
          </button>
        </div>
      </section>
    </div>
  )
}

export default ComplianceStatementModal
