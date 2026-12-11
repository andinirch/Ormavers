/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import ImageWithFallback from '../../components/ImageWithFallback.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { assetUrl } from '../../api/api.js'
import { createEventSharelink, getEventByShareToken, getExploredEvent } from '../../api/eventExploration.js'
import EventLocationPicker from '../../components/event/EventLocationPicker.jsx'
import '../../styles/event-exploration.css'
import '../../styles/event-management.css'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const formatDate = (value) => { if (!value) return '-'; const [date] = String(value).split(/[ T]/); const [year, month, day] = date.split('-').map(Number); return year && month && day ? `${day} ${MONTHS[month - 1]} ${year}` : value }
const formatDateTime = (value) => {
  const base = formatDate(value)
  if (!value || base === '-') return base
  const time = String(value).split(/[ T]/)[1]
  if (!time) return base
  return `${base}, ${time.slice(0, 5).replace(':', '.')} WIB`
}
const formatEventSchedule = (event) => {
  const baseDate = formatDate(event?.tanggal_event)
  if (!event?.start_time && !event?.end_time) return formatDateTime(event?.tanggal_event)
  const start = event?.start_time ? String(event.start_time).slice(0, 5).replace(':', '.') : ''
  const end = event?.end_time ? String(event.end_time).slice(0, 5).replace(':', '.') : ''
  if (start && end) return `${baseDate}, ${start} – ${end} WIB`
  if (start) return `${baseDate}, ${start} WIB`
  return `${baseDate}, s/d ${end} WIB`
}
function posterUrl(poster) { const raw = poster?.url || poster?.path_file || poster?.poster || poster?.image || poster?.thumbnail || poster?.cover_image || poster?.banner || poster?.foto || poster; if (!raw) return ''; if (/^(https?:|data:|blob:)/i.test(String(raw))) return assetUrl(String(raw)); return assetUrl(String(raw).startsWith('/storage/') ? String(raw) : `/storage/${String(raw).replace(/^\/+/, '')}`) }
const normalize = (result) => result?.data?.data || result?.data || null
function eventStatus(event) { const date = new Date(`${event?.tanggal_event}T00:00:00`); if (!Number.isNaN(date.getTime()) && date < new Date(new Date().toDateString())) return ['Selesai', 'is-done']; const value = event?.status_pendaftaran || 'Belum Dibuka'; return [value, value === 'Dibuka' ? 'is-open' : 'is-closed'] }
function LineIcon({ type }) { const paths = { calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>, clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>, link: <><path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" /><path d="M14 11a5 5 0 0 0-7.1-.1l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1" /></>, flag: <><path d="M5 21V4" /><path d="M5 5c4-3 7 3 12 0v9c-5 3-8-3-12 0" /></>, share: <><circle cx="18" cy="5" r="2" /><circle cx="6" cy="12" r="2" /><circle cx="18" cy="19" r="2" /><path d="m8 11 8-5M8 13l8 5" /></> }; return <svg className="detail-line-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg> }
function PosterFallback() { return <div className="exploration-detail-poster-fallback"><AdminIcon name="image" size={42} /></div> }
function ErrorState({ notFound, retry, backTo, backLabel }) {
  return (
    <div className="exploration-state">
      <div className="exploration-state__illustration is-error">
        <AdminIcon name={notFound ? 'search' : 'alert-circle'} size={42} />
      </div>
      <h2>{notFound ? 'Event tidak dapat diakses.' : 'Gagal memuat detail event.'}</h2>
      <p>{notFound ? 'Event tidak ditemukan atau Anda tidak memiliki akses untuk melihatnya.' : 'Terjadi kesalahan saat mengambil data.'}</p>
      {retry && <button className="exploration-outline-button" onClick={retry}>Coba lagi</button>}
      <Link className="exploration-back" to={backTo || '/jelajah-event'}>
        {backLabel || '← Kembali ke Jelajah Event'}
      </Link>
    </div>
  )
}
function ShareModal({ onClose }) { const [copied, setCopied] = useState(false); const url = window.location.href; const copy = async () => { try { await navigator.clipboard.writeText(url) } catch { void 0 } setCopied(true); setTimeout(() => setCopied(false), 2000) }; return <div className="exploration-modal-backdrop" role="presentation" onClick={onClose}><div className="exploration-share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(eventClick) => eventClick.stopPropagation()}><h2 id="share-title">Bagikan Event</h2><div className="exploration-share-input"><input value={url} readOnly aria-label="Tautan event" /><button onClick={copy}>{copied ? 'Tersalin!' : 'Salin tautan'}</button></div><p className="exploration-share-helper"><AdminIcon name="info" size={12} /> Tautan hanya dapat dibuka oleh pengguna yang sudah login dan terverifikasi.</p><div className="exploration-share-footer"><button className="exploration-share-close" onClick={onClose}>Tutup</button></div></div></div> }
function ReportModal({ onClose }) {
  const [reason, setReason] = useState('')
  const [description, setDescription] = useState('')
  const [evidence, setEvidence] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!reason || !description.trim()) {
      setError('Alasan pelaporan dan keterangan wajib diisi.')
      return
    }
    setError('')
    setNotice('Laporan siap dikirim setelah endpoint backend tersedia.')
  }

  const handleDrop = (event) => {
    event.preventDefault()
    const file = event.dataTransfer.files?.[0]
    if (file) setEvidence(file)
  }

  return (
    <div className="exploration-modal-backdrop" role="presentation" onClick={onClose}>
      <div className="exploration-report-modal" role="dialog" aria-modal="true" aria-labelledby="report-title" onClick={(eventClick) => eventClick.stopPropagation()}>
        <div className="exploration-report-modal__header">
          <div>
            <h2 id="report-title">Laporkan Konten</h2>
            <p>Laporkan konten yang dianggap melanggar atau tidak sesuai.</p>
          </div>
          <button type="button" className="exploration-report-modal__close" onClick={onClose} aria-label="Tutup form laporan">&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          <label className="exploration-report-field">
            <span>Alasan Pelaporan</span>
            <select value={reason} onChange={(event) => setReason(event.target.value)}>
              <option value="">Pilih alasan pelaporan</option>
            </select>
          </label>
          <label className="exploration-report-field">
            <span>Keterangan <em className="exploration-report-required">*</em></span>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Jelaskan detail pelanggaran atau alasan pelaporan" rows={5} />
          </label>
          <div className="exploration-report-field">
            <span>Bukti Tangkapan Layar <small>(Opsional)</small></span>
            <label className={`exploration-report-upload${evidence ? ' has-file' : ''}`} htmlFor="report-evidence" onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
                <span className="exploration-report-upload__icon" aria-hidden="true"><AdminIcon name="upload-cloud" size={24} /></span>
              <span className="exploration-report-upload__copy">
                <strong>{evidence ? evidence.name : 'Klik atau seret file ke sini'}</strong>
                <small>{evidence ? 'File berhasil dipilih' : 'JPG/JPEG atau PNG, maks. 2 MB'}</small>
              </span>
            </label>
            <input id="report-evidence" className="exploration-report-upload__input" type="file" accept="image/*" onChange={(event) => setEvidence(event.target.files?.[0] || null)} />
            {evidence && <button type="button" className="exploration-report-file-remove" onClick={() => setEvidence(null)}>Hapus file</button>}
          </div>
          {error && <p className="exploration-report-message is-error" role="alert">{error}</p>}
          {notice && <p className="exploration-report-message is-notice" role="status">{notice}</p>}
          <div className="exploration-report-modal__actions">
            <button type="button" className="exploration-outline-button" onClick={onClose}>Batal</button>
            <button type="submit" className="exploration-primary-button">Kirim Laporan</button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DetailContent({ event, onShare, canReport, onReport }) {
  const [zoomOpen, setZoomOpen] = useState(false)
  const [posterDirection, setPosterDirection] = useState(null)
  const [statusText, statusClass] = eventStatus(event)
  const posters = event.galeri_poster || event.posters || event.images || event.gallery || event.foto || (event.poster_utama ? [event.poster_utama] : [])
  const [active, setActive] = useState(0)
  const current = posters[active]
  const collaborators = event.kolaborator || event.collaborators || event.partners || []
  const registrationPeriod =
    event.periode_mulai && event.periode_selesai
      ? `${formatDateTime(event.periode_mulai)} – ${formatDateTime(event.periode_selesai)}`
      : formatDate(event.periode_mulai || event.periode_selesai)

  return (
    <div className="exploration-detail-layout">
      <div className="exploration-detail-left">
        <div className="exploration-gallery">
          <button
            key={active}
            type="button"
            className={`exploration-gallery__main exploration-gallery__zoom${posterDirection ? ` is-slide-${posterDirection}` : ''}`}
            onClick={() => current && setZoomOpen(true)}
            aria-label="Perbesar poster"
            style={{ cursor: current ? 'zoom-in' : 'default', border: 0, padding: 0 }}
          >
            {current ? <ImageWithFallback src={posterUrl(current)} alt={event.judul} fallback={<PosterFallback />} /> : <PosterFallback />}
          </button>

          {zoomOpen && (
            <div className="poster-lightbox" onClick={() => setZoomOpen(false)} role="dialog" aria-modal="true">
              <div className="poster-lightbox__content" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="poster-lightbox__close"
                  onClick={() => setZoomOpen(false)}
                  aria-label="Tutup preview poster"
                >
                  <AdminIcon name="close" size={22} />
                </button>
                <img src={posterUrl(current)} alt={event.judul} />
              </div>
            </div>
          )}

          {posters.length > 1 && (
            <div className="exploration-gallery__controls">
              <button
                type="button"
                disabled={active === 0}
                onClick={() => {
                  setPosterDirection('prev')
                  setActive((index) => index - 1)
                }}
              >
                ‹ Sebelumnya
              </button>
              <div className="exploration-gallery__dots">
                {posters.map((poster, index) => (
                  <button
                    key={poster.id || index}
                    type="button"
                    className={index === active ? 'is-current' : ''}
                    onClick={() => {
                      setPosterDirection(null)
                      setActive(index)
                    }}
                    aria-label={`Poster ${index + 1}`}
                  />
                ))}
              </div>
              <button
                type="button"
                disabled={active === posters.length - 1}
                onClick={() => {
                  setPosterDirection('next')
                  setActive((index) => index + 1)
                }}
              >
                Berikutnya ›
              </button>
            </div>
          )}
        </div>

        <div className="exploration-detail-actions">
                    {canReport && (
            <button type="button" className="exploration-report-button" onClick={onReport}>
              <LineIcon type="flag" /> Laporkan
            </button>
          )}
          <button type="button" className="exploration-primary-button" onClick={onShare}>
            <LineIcon type="share" /> Bagikan
          </button>
        </div>
      </div>

      <aside className="exploration-detail-sidebar">
        <h1>{event.judul}</h1>
        <p className="exploration-organizer">
          Diselenggarakan oleh <strong>{event.organisasi?.nama_organisasi || '-'}</strong>
        </p>
        <div className="exploration-pills">
          <span className="detail-pill">{event.nama_kategori || event.kategori?.nama_kategori || event.tag || 'Lainnya'}</span>
          <span className="detail-pill">{event.jangkauan_publikasi?.replaceAll('_', '-') || '-'}</span>
          <span className={`detail-pill detail-pill--status ${statusClass}`}>
            ● {statusText === 'Dibuka' ? 'Pendaftaran: Dibuka' : statusText}
          </span>
        </div>

        <div className="exploration-info-box">
          <p>
            <LineIcon type="calendar" />
            <span>
              <strong>Tanggal &amp; Jam:</strong> {formatEventSchedule(event)}
            </span>
          </p>
          {event.location_name && (
            <p>
              <AdminIcon name="compass" size={16} />
              <span>
                <strong>Tempat:</strong> {event.location_name}
              </span>
            </p>
          )}
          <p>
            <LineIcon type="clock" />
            <span>
              <strong>Periode pendaftaran:</strong> {registrationPeriod}
            </span>
          </p>
          <p>
            <LineIcon type="link" />
            <span>
              <strong>Tautan pendaftaran:</strong>{' '}
              <a href={event.tautan_pendaftaran} target="_blank" rel="noreferrer">
                Buka tautan
              </a>
            </span>
          </p>
        </div>

        {collaborators.length > 0 && (
          <section className="detail-collaborators">
            <h3>Kolaborator:</h3>
            <div className="exploration-collaborators">
              {collaborators.map((item) => (
                <span key={item.id_organisasi || item.id || item.nama_organisasi}>
                  {item.nama_organisasi || item.name}
                </span>
              ))}
            </div>
          </section>
        )}

        {event.latitude != null && event.longitude != null && (
          <EventLocationPicker
            readOnly
            latitude={event.latitude}
            longitude={event.longitude}
            locationName={event.location_name}
          />
        )}
      </aside>

      <article className="exploration-description">
        <h2>Deskripsi</h2>
        <p>{event.deskripsi || 'Deskripsi event belum tersedia.'}</p>
      </article>
    </div>
  )
}

export default function EventDetailPage({ shareToken = null }) {
  const { id } = useParams()
  const { user, roles } = useAuth()
  const roleNames = roles.map((role) => typeof role === 'string' ? role : role?.name).filter(Boolean)
  const canReport = user?.peran === 'akun_organisasi'
    && (roleNames.includes('akun_bem') || roleNames.includes('akun_hmj_ukm'))
  const [searchParams] = useSearchParams()
  const fromSource = searchParams.get('from')
  const backTo = fromSource === 'kelola-event' ? '/verifikasi/kelola-event' : (window.location.pathname.startsWith('/admin') ? '/admin/jelajah-event' : '/jelajah-event')
  const backLabel = fromSource === 'kelola-event' ? '← Kembali ke Kelola Event' : '← Kembali ke Jelajah Event'

  const [event, setEvent] = useState(null)
  const [state, setState] = useState('loading')
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const load = async () => {
    setState('loading')
    try {
      const result = shareToken ? await getEventByShareToken(shareToken) : await getExploredEvent(id)
      setEvent(normalize(result))
      setState('ready')
    } catch (error) {
      setState(error.response?.status === 403 || error.response?.status === 404 ? 'not-found' : 'error')
    }
  }
  useEffect(() => {
    load()
  }, [id, shareToken])
  if (state === 'loading')
    return (
      <main className="event-exploration-page">
        <div className="exploration-detail-skeleton" />
        <div className="exploration-detail-skeleton exploration-detail-skeleton--short" />
      </main>
    )
  if (state !== 'ready')
    return (
      <main className="event-exploration-page">
        <ErrorState notFound={state === 'not-found'} retry={state === 'error' ? load : null} backTo={backTo} backLabel={backLabel} />
      </main>
    )
  return (
    <main className="event-exploration-page">
      <PageHeader title="Detail Event" subtitle="Informasi lengkap event dari organisasi lain." breadcrumb={['Ormavers', 'Jelajah Event', 'Detail']} icon="compass" backTo={backTo || '/jelajah-event'} />
      <DetailContent
        event={event}
        backTo={backTo}
        backLabel={backLabel}
        onShare={async () => {
          try {
            await createEventSharelink(event.id)
          } catch {
            void 0
          }
          setShareOpen(true)
        }}
        canReport={canReport}
        onReport={() => setReportOpen(true)}
      />
      {shareOpen && <ShareModal event={event} onClose={() => setShareOpen(false)} />}
      {reportOpen && <ReportModal onClose={() => setReportOpen(false)} />}
    </main>
  )
}