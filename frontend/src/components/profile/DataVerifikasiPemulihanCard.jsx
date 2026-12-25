import { useState } from 'react'
import AdminIcon from '../admin/AdminIcon.jsx'

function EyeIcon({ visible }) {
  return visible ? (
    <svg className="profile-field__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
    </svg>
  ) : (
    <svg className="profile-field__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function RecoveryField({ label, value }) {
  const [visible, setVisible] = useState(false)
  const text = value === null || value === undefined ? '' : String(value).trim()
  const hasValue = text !== ''

  return (
    <label className="profile-field profile-recovery-field">
      <span>{label}</span>
      <span className="profile-field__control">
        {hasValue ? (
          <>
            <input
              type={visible ? 'text' : 'password'}
              value={text}
              readOnly
              aria-label={label}
              autoComplete="off"
            />
            <button
              type="button"
              className="profile-field__toggle"
              onClick={() => setVisible((current) => !current)}
              aria-label={visible ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
            >
              <EyeIcon visible={visible} />
            </button>
          </>
        ) : (
          <span className="profile-recovery-empty">Belum diisi</span>
        )}
      </span>
    </label>
  )
}

function DataVerifikasiPemulihanCard({ items, className = '' }) {
  return (
    <section className={`profile-card profile-recovery-card ${className}`.trim()}>
      <h2><AdminIcon name="lock-refresh" /> Data Verifikasi Pemulihan</h2>
      <p className="profile-card__subtitle">
        Data ini hanya dapat dilihat oleh Anda dan tidak dapat diubah dari halaman profil.
      </p>
      <div className="profile-form profile-recovery-form">
        {items.map((item) => (
          <RecoveryField key={item.label} label={item.label} value={item.value} />
        ))}
      </div>
    </section>
  )
}

export default DataVerifikasiPemulihanCard
