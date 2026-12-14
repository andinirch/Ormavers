/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Swal from 'sweetalert2'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { assetUrl } from '../../api/api.js'
import { getExploredEvent } from '../../api/eventExploration.js'
import { confirmViolation, deleteReportedContent, getContentReportDetail, getDeleteConfirmation, getRejectConfirmation, getSuspendConfirmation, getViolationConfirmation, rejectReport, suspendContent } from '../../api/contentReports.js'
import '../../styles/content-reports.css'

const STATUS_LABELS = { menunggu: 'Menunggu', ditinjau: 'Ditinjau', disuspend: 'Disuspend', ditindak: 'Ditindak', ditolak: 'Ditolak', selesai: 'Selesai' }

function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const text = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(date)
  return `${text} WIB`
}

function friendlyError(requestError, fallback) {
  const message = requestError?.response?.data?.message
  if (!message || /SQLSTATE|Connection:|SQL:|Exception|Stack trace/i.test(message)) {
    console.error(requestError)
    return fallback
  }
  return message
}

function resolveEvidence(raw) {
  if (!raw) return ''
  const value = String(raw)
  if (/^(https?:|data:|blob:)/i.test(value) || value.startsWith('/storage/')) return assetUrl(value)
  return assetUrl(`/storage/${value.replace(/^\/+/, '')}`)
}

function ContentPreviewImage({ kind, id, title }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let active = true
    setSrc('')
    if (kind !== 'event' || !id) return undefined
    getExploredEvent(id).then((body) => {
      const ev = body?.data?.event ?? body?.event ?? body?.data ?? body ?? {}
      const poster = ev.poster ?? ev.poster_utama ?? ev.posterUtama ?? ev.posters?.[0]
      const raw = typeof poster === 'string' ? poster : poster?.url || poster?.path_file || ''
      if (active) setSrc(resolveEvidence(raw))
    }).catch(() => {})
    return () => { active = false }
  }, [kind, id])
  return src ? <img src={src} alt={title} /> : <AdminIcon name="image" size={38} />
}

function pickContentImage(konten) {
  if (!konten) return ''
  const candidates = [
    konten.poster_utama,
    konten.dokumentasi,
    konten.poster,
    konten.posters?.[0],
    konten.data?.poster_utama,
    konten.data?.posters?.[0],
    konten.data?.dokumentasi,
    konten.data?.event?.poster_utama,
    konten.media?.[0],
    konten.gambar,
    konten.foto,
    konten.thumbnail,
    konten.poster_url,
    konten.gambar_url,
    konten.foto_url,
  ]
  for (const item of candidates) {
    if (!item) continue
    const raw = typeof item === 'string' ? item : item.url || item.path_file || item.path || ''
    if (raw) return raw
  }
  return ''
}
function normalizeDetail(payload) {
  const laporan = payload?.laporan || {}
  const konten = payload?.konten || null
  const details = Array.isArray(payload?.detail_pelapor) ? payload.detail_pelapor : []
  return {
    title: konten?.judul || laporan.judul_konten || 'Konten telah dihapus',
    image: resolveEvidence(pickContentImage(konten)),
    contentKind: konten?.jenis_konten || laporan.jenis_konten,
    contentId: konten?.id,
    type: laporan.jenis_konten === 'portofolio' ? 'Portofolio' : 'Event',
    organization: laporan.organisasiTerlapor?.nama_organisasi || laporan.organisasi_terlapor?.nama_organisasi || laporan.organisasi_terlapor || '-',
    tanggalPublikasi: formatDateTime(konten?.data?.dibuat_pada || konten?.dibuat_pada),
    tanggalEvent: formatDateTime(konten?.data?.tanggal_event || konten?.tanggal_event),
    deskripsiLengkap: konten?.data?.deskripsi || konten?.deskripsi || konten?.ringkasan || '-',
    statusKonten: payload?.konten_dihapus ? 'Dihapus' : konten?.status_moderasi || 'Aktif',
    status: laporan.status_laporan || 'menunggu',
    statusLabel: laporan.status_label,
    deleted: Boolean(payload?.konten_dihapus),
    reporters: details.map((item) => ({
      organization: item.organisasiPelapor?.nama_organisasi || item.organisasi_pelapor?.nama_organisasi || '-',
      reason: item.alasanPelaporan?.nama_alasan || item.alasan_pelaporan?.nama_alasan || '-',
      description: item.keterangan || '-',
      evidence: resolveEvidence(item.bukti_url || item.bukti || ''),
    })),
  }
}

function ModerationDialog({ titleId, title, confirmLabel, dialog, error, loading, onClose, onConfirm }) {
  if (!dialog && !error && !loading) return null
  return (
    <div className="report-action-modal-backdrop" role="presentation" onClick={() => !loading && onClose()}>
      <div className="report-action-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(event) => event.stopPropagation()}>
        <h2 id={titleId}>{title}</h2>
        {error && <p className="report-action-modal__error" role="alert">{error}</p>}
        <p>{dialog?.pesan_konfirmasi}</p>
        <div className="report-action-modal__actions">
          <button type="button" disabled={loading} onClick={onClose}>Batal</button>
          <button type="button" disabled={loading || Boolean(error)} onClick={onConfirm}>{loading ? 'Memproses...' : confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}

function EvidenceModal({ evidence, onClose }) {
  if (!evidence) return null
  return <div className="report-evidence-backdrop" role="presentation" onClick={onClose}><div className="report-evidence-modal" role="dialog" aria-modal="true" aria-label="Bukti laporan" onClick={(event) => event.stopPropagation()}><button type="button" onClick={onClose} aria-label="Tutup bukti"><AdminIcon name="close" size={20} /></button><img src={evidence} alt="Bukti laporan" /></div></div>
}

export default function ContentReportDetailPage() {
  const { id } = useParams()
  const [evidence, setEvidence] = useState('')
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [suspendDialog, setSuspendDialog] = useState(null)
  const [suspendLoading, setSuspendLoading] = useState(false)
  const [suspendError, setSuspendError] = useState('')
  const [violationDialog, setViolationDialog] = useState(null)
  const [violationLoading, setViolationLoading] = useState(false)
  const [violationError, setViolationError] = useState('')
  const [rejectDialog, setRejectDialog] = useState(null)
  const [rejectLoading, setRejectLoading] = useState(false)
  const [rejectError, setRejectError] = useState('')
  const [deleteDialog, setDeleteDialog] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const loadDetail = async () => {
    const result = await getContentReportDetail(id)
    setReport(normalizeDetail(result?.data || {}))
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getContentReportDetail(id)
      .then((result) => { if (active) setReport(normalizeDetail(result?.data || {})) })
      .catch((requestError) => { if (active) setError(friendlyError(requestError, 'Detail laporan gagal dimuat.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  const openRejectConfirmation = async () => {
    setRejectError('')
    setRejectLoading(true)
    try {
      const result = await getRejectConfirmation(id)
      const data = result?.data
      if (!data?.pesan_konfirmasi) throw new Error('Pesan konfirmasi penolakan tidak tersedia dari backend.')
      setRejectDialog(data)
    } catch (requestError) {
      setRejectError(friendlyError(requestError, 'Konfirmasi penolakan gagal dimuat.'))
    } finally {
      setRejectLoading(false)
    }
  }

  const handleReject = async () => {
    setRejectLoading(true)
    setRejectError('')
    try {
      const result = await rejectReport(id)
      await loadDetail()
      setRejectDialog(null)
      await Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: result?.message || 'Laporan berhasil ditolak.',
        confirmButtonColor: '#2563eb',
      })
    } catch (requestError) {
      setRejectError(friendlyError(requestError, 'Laporan gagal ditolak.'))
    } finally {
      setRejectLoading(false)
    }
  }

  const openDeleteConfirmation = async () => {
    setDeleteError('')
    setDeleteLoading(true)
    try {
      const result = await getDeleteConfirmation(id)
      const data = result?.data
      if (!data?.pesan_konfirmasi) throw new Error('Pesan konfirmasi penghapusan tidak tersedia dari backend.')
      setDeleteDialog(data)
    } catch (requestError) {
      setDeleteError(friendlyError(requestError, 'Konfirmasi penghapusan gagal dimuat.'))
    } finally {
      setDeleteLoading(false)
    }
  }

  const handleDelete = async () => {
    setDeleteLoading(true)
    setDeleteError('')
    try {
      const result = await deleteReportedContent(id)
      await loadDetail()
      setDeleteDialog(null)
      await Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: result?.message || 'Konten berhasil dihapus.',
        confirmButtonColor: '#2563eb',
      })
    } catch (requestError) {
      setDeleteError(friendlyError(requestError, 'Konten gagal dihapus.'))
    } finally {
      setDeleteLoading(false)
    }
  }

  const openSuspendConfirmation = async () => {
    setSuspendError('')
    setSuspendLoading(true)
    try {
      const result = await getSuspendConfirmation(id)
      const data = result?.data
      if (!data?.pesan_konfirmasi) {
        setSuspendError('Pesan konfirmasi suspend tidak tersedia dari backend.')
        return
      }
      setSuspendDialog(data)
    } catch (requestError) {
      setSuspendError(friendlyError(requestError, 'Konfirmasi suspend gagal dimuat.'))
    } finally {
      setSuspendLoading(false)
    }
  }

  const handleSuspend = async () => {
    setSuspendLoading(true)
    setSuspendError('')
    try {
      const result = await suspendContent(id)
      await loadDetail()
      setSuspendDialog(null)
      await Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: result?.message || 'Konten berhasil disuspend.',
        confirmButtonColor: '#2563eb',
      })
    } catch (requestError) {
      setSuspendError(friendlyError(requestError, 'Konten gagal disuspend.'))
    } finally {
      setSuspendLoading(false)
    }
  }

  const openViolationConfirmation = async () => {
    setViolationError('')
    setViolationLoading(true)
    try {
      const result = await getViolationConfirmation(id)
      const data = result?.data
      if (!data?.pesan_konfirmasi) {
        setViolationError('Pesan konfirmasi pelanggaran tidak tersedia dari backend.')
        return
      }
      setViolationDialog(data)
    } catch (requestError) {
      setViolationError(friendlyError(requestError, 'Konfirmasi pelanggaran gagal dimuat.'))
    } finally {
      setViolationLoading(false)
    }
  }

  const handleViolation = async () => {
    setViolationLoading(true)
    setViolationError('')
    try {
      const result = await confirmViolation(id)
      await loadDetail()
      setViolationDialog(null)
      await Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: result?.message || 'Pelanggaran berhasil dikonfirmasi.',
        confirmButtonColor: '#2563eb',
      })
    } catch (requestError) {
      setViolationError(friendlyError(requestError, 'Pelanggaran gagal dikonfirmasi.'))
    } finally {
      setViolationLoading(false)
    }
  }

  if (loading) return <main className="admin-page content-report-detail-page"><div className="reports-empty"><p>Memuat detail laporan...</p></div></main>
  if (error || !report) return <main className="admin-page content-report-detail-page"><div className="reports-empty"><h2>Detail laporan gagal dimuat</h2><p>{error || 'Laporan tidak ditemukan.'}</p></div></main>

  const isDeleted = report.deleted
  const contentStatus = String(report.statusKonten || '').toLowerCase()
  const contentStatusLabel = report.statusKonten ? `${report.statusKonten.charAt(0).toUpperCase()}${report.statusKonten.slice(1)}` : ''
  const canSuspend = contentStatus === 'aktif'
  const canFlagViolation = contentStatus === 'aktif' || contentStatus === 'disuspend'
  const canReject = report.status === 'menunggu' || report.status === 'disuspend'
  const canDelete = contentStatus === 'disuspend' || contentStatus === 'disembunyikan'

  return <main className="admin-page content-report-detail-page">
    <PageHeader title="Detail Laporan" breadcrumb={['Admin Panel', 'Laporan Konten', 'Detail']} icon="flag" backTo="/admin/laporan-konten" action={isDeleted ? <span className="report-deleted-badge"><AdminIcon name="trash" size={14} /> Konten Sudah Dihapus</span> : null} />
    <div className="report-detail-grid">
      <section className="admin-panel report-preview-panel"><div className="report-preview-heading"><span>PRATINJAU KONTEN DILAPORKAN</span><span className="report-content-status">{isDeleted ? 'Dihapus' : contentStatusLabel}</span></div>{isDeleted ? <div className="report-deleted-preview"><span className="report-deleted-preview__icon"><AdminIcon name="trash" size={30} /></span><h3>{report.title}</h3><p>Konten telah dihapus</p><small>Postingan ini tidak lagi tersedia untuk pratinjau karena telah dihapus dari sistem.</small></div> : <div className="report-content-preview"><div className="report-preview-image">{report.image ? <img src={report.image} alt={report.title} /> : <ContentPreviewImage kind={report.contentKind} id={report.contentId} title={report.title} />}</div><h3>{report.title}</h3><div className="report-content-meta"><span><AdminIcon name="building" size={14} /> Organisasi Pemilik: <strong>{report.organization}</strong></span><span><AdminIcon name="calendar" size={14} /> Dipublikasikan: <strong>{report.tanggalPublikasi || '-'}</strong></span></div><div className="report-content-description"><h4>Ringkasan Deskripsi Konten</h4><p>{report.deskripsiLengkap}</p></div></div>}</section>
      <div className="report-detail-side"><section className="admin-panel report-summary-panel"><h2>Ringkasan Kasus</h2><div className="report-summary-boxes"><div className="report-summary-box"><span>Jumlah Pelapor</span><strong>{report.reporters.length} Organisasi</strong></div><div className="report-summary-box"><span>Status Laporan</span><span className={`report-status report-status--${report.status}`}>{STATUS_LABELS[report.status]}</span></div></div></section><section className="admin-panel report-reporters-panel"><div className="report-panel-title"><h2>Daftar Pelapor</h2><span>{report.reporters.length} Entri</span></div>{report.reporters.map((item, index) => <article className="reporter-item" key={`${item.organization}-${index}`}><div><h3>{item.organization}</h3><strong className="reporter-reason-badge">Alasan: {item.reason}</strong><p><b>Keterangan:</b> {item.description}</p></div><button type="button" className="reporter-evidence-thumb" disabled={!item.evidence} onClick={() => setEvidence(item.evidence)} aria-label={`Buka bukti dari ${item.organization}`}>{item.evidence ? <img src={item.evidence} alt={`Bukti dari ${item.organization}`} /> : <AdminIcon name="image" size={16} />}</button></article>)}</section></div>
    </div>
    <section className="report-actions-panel">
      <div className="report-actions-heading">
        <p>Tindakan moderasi laporan</p>
        <small>{isDeleted ? 'Tindakan moderasi konten dinonaktifkan karena konten sudah dihapus.' : 'Pilih satu tindakan untuk laporan ini.'}</small>
      </div>
      <div className="report-actions-groups">
        <div className="report-actions-group report-actions-group--review">
          <span className="report-actions-group__label">Tinjau laporan</span>
          <div className="report-actions-group__row">
            <button type="button" className="report-action-btn report-action-btn--neutral" disabled={!canReject || rejectLoading} onClick={openRejectConfirmation}><AdminIcon name="close" size={14} /> Tolak Laporan</button>
            <button type="button" className="report-action-btn report-action-btn--warning" disabled={!canSuspend || suspendLoading} onClick={openSuspendConfirmation}><AdminIcon name="eye-off" size={14} /> Suspend Konten</button>
            <button type="button" className="report-action-btn report-action-btn--primary" disabled={!canFlagViolation || violationLoading} onClick={openViolationConfirmation}><AdminIcon name="check" size={14} /> Konfirmasi Pelanggaran</button>
          </div>
        </div>
        <div className="report-actions-group report-actions-group--final">
          <span className="report-actions-group__label">Tindakan lanjutan (permanen)</span>
          <div className="report-actions-group__row">
            <span className="report-delete-action">
              <button type="button" className="report-action-btn report-action-btn--danger-soft" disabled={!canDelete || deleteLoading} onClick={openDeleteConfirmation}><AdminIcon name="trash" size={14} /> Hapus Konten</button>
              {!canDelete && <small>{isDeleted ? `Nonaktif selama konten berstatus ${contentStatusLabel}` : 'Tersedia setelah konten disuspend atau disembunyikan.'}</small>}
            </span>
            <Link to={`/admin/laporan-konten/${id}/sanksi`} className="report-action-btn report-action-btn--danger"><AdminIcon name="shield" size={14} /> Beri Sanksi Akun</Link>
          </div>
        </div>
      </div>
    </section>
    <EvidenceModal evidence={evidence} onClose={() => setEvidence('')} />
    <ModerationDialog titleId="suspend-title" title="Suspend Konten" confirmLabel="Suspend Konten" dialog={suspendDialog} error={suspendError} loading={suspendLoading} onClose={() => { setSuspendDialog(null); setSuspendError('') }} onConfirm={handleSuspend} />
    <ModerationDialog titleId="violation-title" title="Konfirmasi Pelanggaran" confirmLabel="Konfirmasi Pelanggaran" dialog={violationDialog} error={violationError} loading={violationLoading} onClose={() => { setViolationDialog(null); setViolationError('') }} onConfirm={handleViolation} />
    <ModerationDialog titleId="reject-title" title="Tolak Laporan" confirmLabel="Tolak Laporan" dialog={rejectDialog} error={rejectError} loading={rejectLoading} onClose={() => { setRejectDialog(null); setRejectError('') }} onConfirm={handleReject} />
    <ModerationDialog titleId="delete-title" title="Hapus Konten" confirmLabel="Hapus Konten" dialog={deleteDialog} error={deleteError} loading={deleteLoading} onClose={() => { setDeleteDialog(null); setDeleteError('') }} onConfirm={handleDelete} />
  </main>
}
