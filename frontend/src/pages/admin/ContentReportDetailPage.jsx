/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { assetUrl } from '../../api/api.js'
import { getExploredEvent } from '../../api/eventExploration.js'
import { confirmViolation, getContentReportDetail, getSuspendConfirmation, getViolationConfirmation, suspendContent } from '../../api/contentReports.js'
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
  const candidates = [konten.poster, konten.posters?.[0], konten.media?.[0], konten.gambar, konten.foto, konten.thumbnail, konten.poster_url, konten.gambar_url, konten.foto_url]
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
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectNotice, setRejectNotice] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteNotice, setDeleteNotice] = useState('')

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
      await suspendContent(id)
      await loadDetail()
      setSuspendDialog(null)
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
      await confirmViolation(id)
      await loadDetail()
      setViolationDialog(null)
    } catch (requestError) {
      setViolationError(friendlyError(requestError, 'Pelanggaran gagal dikonfirmasi.'))
    } finally {
      setViolationLoading(false)
    }
  }

  if (loading) return <main className="admin-page content-report-detail-page"><div className="reports-empty"><p>Memuat detail laporan...</p></div></main>
  if (error || !report) return <main className="admin-page content-report-detail-page"><div className="reports-empty"><h2>Detail laporan gagal dimuat</h2><p>{error || 'Laporan tidak ditemukan.'}</p></div></main>

  const isDeleted = report.deleted

  return <main className="admin-page content-report-detail-page">
    <PageHeader title="Detail Laporan" breadcrumb={['Admin Panel', 'Laporan Konten', 'Detail']} icon="flag" backTo="/admin/laporan-konten" action={isDeleted ? <span className="report-deleted-badge"><AdminIcon name="trash" size={14} /> Konten Sudah Dihapus</span> : null} />
    <div className="report-detail-grid">
      <section className="admin-panel report-preview-panel"><div className="report-preview-heading"><span>PRATINJAU KONTEN DILAPORKAN</span><span className="report-content-status">{isDeleted ? 'Dihapus' : report.statusKonten}</span></div>{isDeleted ? <div className="report-deleted-preview"><span className="report-deleted-preview__icon"><AdminIcon name="trash" size={30} /></span><h3>{report.title}</h3><p>Konten telah dihapus</p><small>Postingan ini tidak lagi tersedia untuk pratinjau karena telah dihapus dari sistem.</small></div> : <div className="report-content-preview"><div className="report-preview-image">{report.image ? <img src={report.image} alt={report.title} /> : <ContentPreviewImage kind={report.contentKind} id={report.contentId} title={report.title} />}</div><h3>{report.title}</h3><div className="report-content-meta"><span><AdminIcon name="building" size={14} /> Organisasi Pemilik: <strong>{report.organization}</strong></span><span><AdminIcon name="calendar" size={14} /> Dipublikasikan: <strong>{report.tanggalPublikasi || '-'}</strong></span></div><div className="report-content-description"><h4>Ringkasan Deskripsi Konten</h4><p>{report.deskripsiLengkap}</p></div></div>}</section>
      <div className="report-detail-side"><section className="admin-panel report-summary-panel"><h2>Ringkasan Kasus</h2><div className="report-summary-boxes"><div className="report-summary-box"><span>Jumlah Pelapor</span><strong>{report.reporters.length} Organisasi</strong></div><div className="report-summary-box"><span>Status Laporan</span><span className={`report-status report-status--${report.status}`}>{STATUS_LABELS[report.status]}</span></div></div></section><section className="admin-panel report-reporters-panel"><div className="report-panel-title"><h2>Daftar Pelapor</h2><span>{report.reporters.length} Entri</span></div>{report.reporters.map((item, index) => <article className="reporter-item" key={`${item.organization}-${index}`}><div><h3>{item.organization}</h3><strong className="reporter-reason-badge">Alasan: {item.reason}</strong><p><b>Keterangan:</b> {item.description}</p></div><button type="button" className="reporter-evidence-thumb" disabled={!item.evidence} onClick={() => setEvidence(item.evidence)} aria-label={`Buka bukti dari ${item.organization}`}>{item.evidence ? <img src={item.evidence} alt={`Bukti dari ${item.organization}`} /> : <AdminIcon name="image" size={16} />}</button></article>)}</section></div>
    </div>
    <section className="report-actions-panel"><p>{isDeleted ? 'Tindakan moderasi konten dinonaktifkan karena konten sudah dihapus.' : 'Tindakan moderasi laporan'}</p><div className="report-actions-groups"><div className="report-actions-group report-actions-group--neutral"><button type="button" disabled={isDeleted || suspendLoading} onClick={openSuspendConfirmation}>Suspend Konten</button><button type="button" disabled={isDeleted || violationLoading} onClick={openViolationConfirmation}>Konfirmasi Pelanggaran</button><button type="button" disabled={isDeleted || report.status === 'ditolak'} onClick={() => { setRejectReason(''); setRejectNotice(''); setRejectOpen(true) }}>Tolak Laporan</button></div><div className="report-actions-group report-actions-group--final"><span className="report-delete-action"><button type="button" disabled={isDeleted} onClick={() => { setDeleteNotice(''); setDeleteOpen(true) }}>Hapus Konten</button>{isDeleted && <small>Nonaktif selama konten berstatus {report.statusKonten}</small>}</span><Link to={`/admin/laporan-konten/${id}/sanksi`} className="report-sanction-button">Beri Sanksi Akun</Link></div></div></section>
    <EvidenceModal evidence={evidence} onClose={() => setEvidence('')} />
    <ModerationDialog titleId="suspend-title" title="Suspend Konten" confirmLabel="Suspend Konten" dialog={suspendDialog} error={suspendError} loading={suspendLoading} onClose={() => { setSuspendDialog(null); setSuspendError('') }} onConfirm={handleSuspend} />
    <ModerationDialog titleId="violation-title" title="Konfirmasi Pelanggaran" confirmLabel="Konfirmasi Pelanggaran" dialog={violationDialog} error={violationError} loading={violationLoading} onClose={() => { setViolationDialog(null); setViolationError('') }} onConfirm={handleViolation} />
    {rejectOpen && <div className="report-action-modal-backdrop" role="presentation" onClick={() => setRejectOpen(false)}><div className="report-action-modal" role="dialog" aria-modal="true" aria-labelledby="reject-title" onClick={(event) => event.stopPropagation()}><h2 id="reject-title">Tolak Laporan</h2><p>Masukkan alasan penolakan laporan ini.</p><label className="report-reject-field"><span>Alasan Penolakan</span><textarea value={rejectReason} onChange={(event) => { setRejectReason(event.target.value); setRejectNotice('') }} placeholder="Jelaskan alasan penolakan" rows={4} /></label>{rejectNotice && <p className="report-action-modal__notice" role="status">{rejectNotice}</p>}<div className="report-action-modal__actions"><button type="button" onClick={() => setRejectOpen(false)}>Batal</button><button type="button" onClick={() => { if (!rejectReason.trim()) { setRejectNotice('Alasan penolakan wajib diisi.'); return } setRejectNotice('Laporan siap ditolak setelah endpoint backend tersedia.') }}>Tolak Laporan</button></div></div></div>}
    {deleteOpen && <div className="report-action-modal-backdrop" role="presentation" onClick={() => setDeleteOpen(false)}><div className="report-action-modal report-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title" onClick={(event) => event.stopPropagation()}><h2 id="delete-title">Hapus Konten</h2><p>Apakah Anda yakin ingin menghapus konten ini? Penghapusan bersifat permanen.</p>{deleteNotice && <p className="report-action-modal__notice" role="status">{deleteNotice}</p>}<div className="report-action-modal__actions"><button type="button" onClick={() => setDeleteOpen(false)}>Batal</button><button type="button" className="report-delete-modal__confirm" onClick={() => setDeleteNotice('Penghapusan konten siap diproses setelah endpoint backend tersedia.')}>Hapus Konten</button></div></div></div>}
  </main>
}
