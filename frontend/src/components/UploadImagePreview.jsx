import { useState } from 'react'
import ImageLightbox from './ImageLightbox.jsx'
import { useObjectUrl } from '../hooks/useObjectUrl.js'

/**
 * Pratinjau gambar hasil unggahan (sebelum dikirim) yang bisa diperbesar.
 * Hanya menampilkan preview untuk file bertipe gambar.
 */
function UploadImagePreview({ file, alt = 'Pratinjau gambar' }) {
  const url = useObjectUrl(file)
  const [open, setOpen] = useState(false)

  if (!file || !url || !String(file.type || '').startsWith('image/')) return null

  return (
    <>
      <button
        type="button"
        className="upload-image-preview"
        aria-label="Perbesar pratinjau gambar"
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setOpen(true)
        }}
      >
        <img src={url} alt={alt} />
      </button>
      {open && (
        <ImageLightbox
          src={url}
          alt={alt}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

export default UploadImagePreview
