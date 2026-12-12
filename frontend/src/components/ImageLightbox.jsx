import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import '../styles/image-lightbox.css'

function normalizeImages(src, images) {
  const list = Array.isArray(images) ? images : (src ? [src] : [])
  return list.filter((value) => typeof value === 'string' && value.trim())
}

/**
 * Lightbox gambar reusable.
 *
 * Pemakaian:
 *   <ImageLightbox src={url} onClose={...} />
 *   <ImageLightbox images={[url1, url2]} initialIndex={1} onClose={...} />
 */
function ImageLightbox({ src = '', images, initialIndex = 0, alt = 'Pratinjau gambar', onClose }) {
  const items = useMemo(() => normalizeImages(src, images), [src, images])
  const total = items.length
  const closeRef = useRef(null)
  const [index, setIndex] = useState(() => {
    if (!total) return 0
    return Math.min(Math.max(Number(initialIndex) || 0, 0), total - 1)
  })

  const goPrev = useCallback(() => {
    setIndex((current) => Math.max(0, current - 1))
  }, [])

  const goNext = useCallback(() => {
    setIndex((current) => Math.min(total - 1, current + 1))
  }, [total])

  // Jaga indeks tetap valid ketika daftar gambar berubah tanpa setState di effect.
  const safeIndex = total ? Math.min(Math.max(index, 0), total - 1) : 0

  // Kunci scroll halaman + pulihkan fokus saat lightbox ditutup.
  useEffect(() => {
    const previousActive = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus({ preventScroll: true })

    return () => {
      document.body.style.overflow = previousOverflow
      if (previousActive instanceof HTMLElement) previousActive.focus({ preventScroll: true })
    }
  }, [])

  // Escape menutup; panah kiri/kanan berpindah gambar pada galeri.
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose?.()
        return
      }
      if (total > 1 && event.key === 'ArrowLeft') {
        event.preventDefault()
        goPrev()
      }
      if (total > 1 && event.key === 'ArrowRight') {
        event.preventDefault()
        goNext()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [goNext, goPrev, onClose, total])

  if (!total || typeof document === 'undefined') return null

  const current = items[safeIndex]

  return createPortal(
    <div
      className="image-lightbox"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau gambar"
    >
      <div className="image-lightbox__content" onClick={(event) => event.stopPropagation()}>
        <button
          ref={closeRef}
          type="button"
          className="image-lightbox__close"
          onClick={onClose}
          aria-label="Tutup pratinjau gambar"
        >
          ×
        </button>
        <img
          className="image-lightbox__image"
          src={current}
          alt={alt}
          draggable={false}
        />
      </div>

      {total > 1 && (
        <>
          <button
            type="button"
            className="image-lightbox__nav is-prev"
            onClick={(event) => {
              event.stopPropagation()
              goPrev()
            }}
            disabled={safeIndex === 0}
            aria-label="Gambar sebelumnya"
          >
            ‹
          </button>
          <button
            type="button"
            className="image-lightbox__nav is-next"
            onClick={(event) => {
              event.stopPropagation()
              goNext()
            }}
            disabled={safeIndex === total - 1}
            aria-label="Gambar berikutnya"
          >
            ›
          </button>
          <span
            className="image-lightbox__counter"
            onClick={(event) => event.stopPropagation()}
            aria-live="polite"
          >
            {safeIndex + 1} / {total}
          </span>
        </>
      )}
    </div>,
    document.body,
  )
}

export default ImageLightbox
