import { useState } from 'react'
import { Link } from 'react-router-dom'
import Swal from 'sweetalert2'
import AdminIcon from '../admin/AdminIcon.jsx'
import ImageWithFallback from '../ImageWithFallback.jsx'
import ImageLightbox from '../ImageLightbox.jsx'
import { assetUrl } from '../../api/api.js'
import { getModerationLock, hasEventStarted, resolveEventStatus } from '../../utils/eventStatus.js'

const BULAN_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

// Poster dapat dikirim sebagai `url` (Jelajah/Detail) atau `path_file` (Event Saya).
// `path_file` adalah path relatif disk "public", jadi perlu digabung ke /storage/.
// Format final masih menunggu konfirmasi backend (lihat catatan PRD 4.13).
function resolvePoster(poster) {
  if (!poster) return ''
  const raw = poster.url || poster.path_file || ''
  if (!raw) return ''
  if (/^(https?:|data:|blob:)/i.test(raw) || raw.startsWith('/storage/')) {
    return assetUrl(raw)
  }
  return assetUrl(`/storage/${String(raw).replace(/^\/+/, '')}`)
}

function formatShort(value, withYear = true, withTime = false) {
  if (!value) return ''
  const [datePart, timePart] = String(value).split(/[ T]/)
  const [year, month, day] = datePart.split('-').map(Number)
  if (!year || !month || !day) return ''
  const mon = BULAN_ID[month - 1] ?? ''
  const base = withYear ? `${day} ${mon} ${year}` : `${day} ${mon}`
  if (withTime && timePart) return `${base}, ${timePart.slice(0, 5).replace(':', '.')} WIB`
  return base
}

function statusLabel(status) {
  return status.key === 'selesai' ? status.label : `Pendaftaran: ${status.label}`
}

function EventCard({
  event,
  onDelete,
  deleting,
  portfolioEligible = false,
  sudahMasukPortofolio = false,
  onAddToPortfolio,
  detailTo,
}) {
  const [previewOpen, setPreviewOpen] = useState(false)
  const poster = resolvePoster(event.poster)
  const kategori = event.namaKategori || event.tag || 'Tanpa kategori'
  const isPembuat = event.peran === 'pembuat'
  const tanggalDate = formatShort(event.tanggalEvent, true, false) || 'Tanggal tidak tersedia'
  const jamMulai = event.startTime ? String(event.startTime).slice(0, 5).replace(':', '.') : ''
  const tanggal = jamMulai ? `${tanggalDate}, ${jamMulai} WIB` : tanggalDate
  const status = resolveEventStatus(event)
  const moderationLock = getModerationLock(event)
  const isSelesai = status.key === 'selesai'
  // Pembuat selalu boleh (event selesai); kolaborator hanya jika sudah diterima
  // (tercermin dari portfolioEligible yang berasal dari daftar events-selesai).
  const canAddPortfolio = isSelesai && (isPembuat || portfolioEligible)

  return (
    <article className="event-card card">
      <div className="event-card__poster">
        {poster
          ? (
            <button
              type="button"
              className="event-card__poster-zoom image-zoom-trigger"
              aria-label={`Perbesar poster ${event.judul}`}
              onClick={(clickEvent) => {
                clickEvent.stopPropagation()
                setPreviewOpen(true)
              }}
            >
              <ImageWithFallback src={poster} alt={event.judul} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }} />
            </button>
          )
          : <span className="event-card__poster-fallback"><AdminIcon name="image" size={26} /></span>}
      </div>

      <div className="event-card__body">
        <div className="event-card__pills">
          <span className="event-card__pill is-category">{kategori}</span>
          <span className="event-card__pill is-period">
            <AdminIcon name="calendar" size={13} /> {tanggal}
          </span>
          <span className={`event-card__pill is-status ${status.className}`}>
            <span className="event-card__pill-dot" aria-hidden="true" /> {statusLabel(status)}
          </span>
          {!isPembuat && (
            <span className="event-card__pill is-role">Kolaborator</span>
          )}
          {moderationLock && (
            <span className="event-card__pill is-suspended">{moderationLock.label}</span>
          )}
        </div>

        <h3 className="event-card__title">{event.judul}</h3>
        {event.deskripsi && <p className="event-card__desc">{event.deskripsi}</p>}

        <div className="event-card__actions">
          <div className="event-card__actions-left">
            {detailTo ? <Link to={detailTo} className="event-card__btn is-neutral"><AdminIcon name="eye" size={16} /> Detail</Link> : <button type="button" className="event-card__btn is-neutral" disabled title="Detail event akan tersedia pada tahap berikutnya"><AdminIcon name="eye" size={16} /> Detail</button>}
            {isPembuat && !hasEventStarted(event) && (moderationLock ? (
              <button type="button" className="event-card__btn is-neutral" onClick={() => Swal.fire({ icon: 'error', title: 'Gagal mengubah', text: moderationLock.editMessage, confirmButtonColor: '#2563eb' })}>
                <AdminIcon name="edit" size={16} /> Ubah
              </button>
            ) : (
              <Link to={`/verifikasi/kelola-event/${event.id}/edit`} className="event-card__btn is-neutral">
                <AdminIcon name="edit" size={16} /> Ubah
              </Link>
            ))}
            {canAddPortfolio && (
              sudahMasukPortofolio ? (
                <span className="event-card__btn is-portfolio-done">
                  <AdminIcon name="check-circle" size={16} /> Ada di Portofolio
                </span>
              ) : (
                <button
                  type="button"
                  className="event-card__btn is-portfolio"
                  onClick={() => onAddToPortfolio?.(event)}
                  disabled={!portfolioEligible}
                  title={portfolioEligible ? undefined : 'Data portofolio belum siap'}
                >
                  <AdminIcon name="folder-special" size={16} /> Portofolio
                </button>
              )
            )}
          </div>

          {isPembuat && (
            <div className="event-card__actions-right">
              <button
                type="button"
                className="event-card__btn is-danger"
                onClick={() => onDelete?.(event)}
                disabled={deleting}
                title="Hapus event"
              >
                <AdminIcon name="trash" size={16} /> {deleting ? 'Menghapus…' : 'Hapus'}
              </button>
            </div>
          )}
        </div>
      </div>

      {previewOpen && poster && (
        <ImageLightbox
          src={poster}
          alt={event.judul}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </article>
  )
}

export default EventCard
