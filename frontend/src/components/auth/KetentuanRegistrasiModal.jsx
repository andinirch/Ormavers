import { useEffect, useRef, useState } from 'react'
import { KETENTUAN_REGISTRASI } from '../../constants/ketentuanRegistrasi.js'
import './ketentuan-registrasi-modal.css'

function KetentuanRegistrasiModal({ open, agreed, onAgreedChange, onClose }) {
  const contentRef = useRef(null)
  const agreedRef = useRef(agreed)
  const [hasReadToBottom, setHasReadToBottom] = useState(false)

  useEffect(() => {
    agreedRef.current = agreed
  }, [agreed])

  useEffect(() => {
    if (!open) return undefined

    setHasReadToBottom(agreedRef.current)

    const frame = requestAnimationFrame(() => {
      const node = contentRef.current
      if (!node) return
      node.scrollTop = 0
      if (node.scrollHeight <= node.clientHeight + 5) {
        setHasReadToBottom(true)
      }
    })

    return () => cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => {
    if (!open) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleScroll = (event) => {
    const { scrollTop, clientHeight, scrollHeight } = event.currentTarget
    if (scrollTop + clientHeight >= scrollHeight - 5) {
      setHasReadToBottom(true)
    }
  }

  const handleCheckboxChange = (event) => {
    onAgreedChange(event.target.checked)
  }

  return (
    <div className="ketentuan-overlay" role="presentation">
      <section
        className="ketentuan-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ketentuan-registrasi-title"
      >
        <h2 id="ketentuan-registrasi-title" className="ketentuan-modal__title">
          {KETENTUAN_REGISTRASI.title}
        </h2>
        <p className="ketentuan-modal__updated">
          Terakhir diperbarui: {KETENTUAN_REGISTRASI.updatedAt}
        </p>

        <div
          ref={contentRef}
          className="ketentuan-modal__content"
          tabIndex={0}
          onScroll={handleScroll}
        >
          <p>{KETENTUAN_REGISTRASI.intro}</p>
          {KETENTUAN_REGISTRASI.sections.map((section) => (
            <section key={section.title} className="ketentuan-modal__section">
              <h3>{section.title}</h3>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          ))}
        </div>

        {!hasReadToBottom && (
          <p className="ketentuan-modal__hint" role="status">
            Gulir isi ketentuan sampai bagian paling bawah untuk mengaktifkan persetujuan.
          </p>
        )}

        <label className={`ketentuan-modal__checkbox${!hasReadToBottom ? ' is-disabled' : ''}`}>
          <input
            type="checkbox"
            checked={agreed}
            onChange={handleCheckboxChange}
            disabled={!hasReadToBottom}
          />
          <span>{KETENTUAN_REGISTRASI.checkboxLabel}</span>
        </label>

        <div className="ketentuan-modal__actions">
          <button
            type="button"
            className="ketentuan-modal__close"
            onClick={onClose}
          >
            Batal / Tutup
          </button>
        </div>
      </section>
    </div>
  )
}

export default KetentuanRegistrasiModal
