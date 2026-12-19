import AdminIcon from '../admin/AdminIcon.jsx'
import './ketentuan-registrasi-modal.css'

function DocumentIcon() {
  return (
    <svg className="ketentuan-registrasi__cta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 3.5h6.5L18 8v12.5H7z" />
      <path d="M13.5 3.5V8H18M10 12h5M10 15.5h5" />
    </svg>
  )
}

function KetentuanRegistrasiSection({ agreed, error, onOpen }) {
  return (
    <section className="ketentuan-registrasi-section" aria-labelledby="ketentuan-registrasi-heading">
      <h2 id="ketentuan-registrasi-heading" className="ketentuan-registrasi__heading">
        <span className="ketentuan-registrasi__dot" aria-hidden="true" />
        Persetujuan &amp; Konfirmasi
      </h2>
      {agreed ? (
        <div className="ketentuan-registrasi__card ketentuan-registrasi__card--agreed" role="status">
          <span className="ketentuan-registrasi__agreed-icon" aria-hidden="true">
            <AdminIcon name="check-circle" size={22} />
          </span>
          <div className="ketentuan-registrasi__agreed-copy">
            <strong>Ketentuan penggunaan telah dibaca dan disetujui.</strong>
            <button type="button" className="ketentuan-registrasi__review" onClick={onOpen}>
              Lihat ulang
            </button>
          </div>
        </div>
      ) : (
        <div className="ketentuan-registrasi__card">
          <p className="ketentuan-registrasi__description">
            Pastikan seluruh data sudah benar, lalu baca ketentuan platform sebelum mengirim.
          </p>
          <button type="button" className="ketentuan-registrasi__cta" onClick={onOpen}>
            <DocumentIcon />
            Baca &amp; Setujui Ketentuan Penggunaan
          </button>
        </div>
      )}
      {error && <p className="ketentuan-registrasi__error" role="alert">{error}</p>}
    </section>
  )
}

export default KetentuanRegistrasiSection
