/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
import { useEffect, useState } from 'react'
import Swal from 'sweetalert2'
import AdminIcon from './admin/AdminIcon.jsx'
import { getReportForm, submitContentReport } from '../api/reportContent.js'
import '../styles/event-exploration.css'

const MAX_EVIDENCE_BYTES = 2 * 1024 * 1024
const ALLOWED_EVIDENCE_TYPES = ['image/jpeg', 'image/png']

function friendlyError(requestError, fallback) {
  const message = requestError?.response?.data?.message
  if (!message || /SQLSTATE|Connection:|SQL:|Exception|Stack trace/i.test(message)) {
    console.error(requestError)
    return fallback
  }
  return message
}

export default function ReportContentModal({ jenisKonten, idKonten, onClose }) {
  const [status, setStatus] = useState('loading')
  const [blockedMessage, setBlockedMessage] = useState('')
  const [loadError, setLoadError] = useState('')
  const [reasons, setReasons] = useState([])
  const [reasonId, setReasonId] = useState('')
  const [description, setDescription] = useState('')
  const [evidence, setEvidence] = useState(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadForm = ({ reset = false } = {}) => {
    setStatus('loading')
    setLoadError('')
    setBlockedMessage('')
    if (reset) {
      setReasons([])
      setReasonId('')
      setDescription('')
      setEvidence(null)
      setError('')
    }
    getReportForm(jenisKonten, idKonten)
      .then((result) => {
        const data = result?.data || {}
        setReasons(Array.isArray(data.alasan_pelaporan) ? data.alasan_pelaporan : [])
        setStatus('ready')
      })
      .catch((requestError) => {
        const statusCode = requestError.response?.status
        if (statusCode === 409 || statusCode === 403) {
          setBlockedMessage(friendlyError(requestError, 'Anda tidak dapat melaporkan konten ini.'))
          setStatus('blocked')
          return
        }
        setLoadError(friendlyError(requestError, 'Formulir laporan gagal dimuat.'))
        setStatus('failed')
      })
  }

  useEffect(() => {
    loadForm()
  }, [jenisKonten, idKonten])

  const handleDrop = (event) => {
    event.preventDefault()
    const file = event.dataTransfer.files?.[0]
    if (file) setEvidence(file)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    const trimmed = description.trim()
    if (!reasonId) {
      setError('Alasan pelaporan wajib dipilih.')
      return
    }
    if (!trimmed) {
      setError('Keterangan wajib diisi.')
      return
    }
    if (trimmed.length > 2000) {
      setError('Keterangan maksimal 2000 karakter.')
      return
    }
    if (evidence) {
      if (!ALLOWED_EVIDENCE_TYPES.includes(evidence.type)) {
        setError('Bukti harus berformat JPG, JPEG, atau PNG.')
        return
      }
      if (evidence.size > MAX_EVIDENCE_BYTES) {
        setError('Berkas melebihi batas maksimal 2 MB.')
        return
      }
    }
    setError('')
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('jenis_konten', jenisKonten)
      formData.append('id_konten', String(idKonten))
      formData.append('id_alasan_pelaporan', String(reasonId))
      formData.append('keterangan', trimmed)
      if (evidence) formData.append('bukti', evidence)
      const result = await submitContentReport(formData)
      await Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: result?.message || 'Laporan konten berhasil dikirim.',
        confirmButtonColor: '#2563eb',
      })
      onClose()
    } catch (requestError) {
      const payload = requestError.response?.data
      if (requestError.response?.status === 422 && payload?.errors) {
        setError(Object.values(payload.errors)[0]?.[0] || payload.message || 'Data tidak valid.')
      } else {
        setError(friendlyError(requestError, 'Laporan gagal dikirim.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const isBusy = status === 'loading' || submitting

  return (
    <div className="exploration-modal-backdrop" role="presentation" onClick={() => !isBusy && onClose()}>
      <div className="exploration-report-modal" role="dialog" aria-modal="true" aria-labelledby="report-title" onClick={(eventClick) => eventClick.stopPropagation()}>
        <div className="exploration-report-modal__header">
          <div>
            <h2 id="report-title">Laporkan Konten</h2>
            <p>Laporkan konten yang dianggap melanggar atau tidak sesuai.</p>
          </div>
          <button type="button" className="exploration-report-modal__close" onClick={onClose} aria-label="Tutup form laporan" disabled={isBusy}>&times;</button>
        </div>

        {status === 'loading' && <p className="exploration-report-message" role="status">Memuat formulir laporan...</p>}

        {status === 'blocked' && (
          <div>
            <p className="exploration-report-message is-notice" role="status">{blockedMessage}</p>
            <div className="exploration-report-modal__actions">
              <button type="button" className="exploration-primary-button" onClick={onClose}>Tutup</button>
            </div>
          </div>
        )}

        {status === 'failed' && (
          <div>
            <p className="exploration-report-message is-error" role="alert">{loadError}</p>
            <div className="exploration-report-modal__actions">
              <button type="button" className="exploration-outline-button" onClick={onClose}>Batal</button>
              <button type="button" className="exploration-primary-button" onClick={() => loadForm({ reset: true })}>Coba lagi</button>
            </div>
          </div>
        )}

        {status === 'ready' && (
          <form onSubmit={handleSubmit} noValidate>
            <div className="exploration-report-field" role="group" aria-label="Alasan Pelaporan">
              <span>Alasan Pelaporan <em className="exploration-report-required">*</em></span>
              {reasons.length === 0 ? (
                <p className="exploration-report-message is-error" role="alert">Daftar alasan pelaporan tidak tersedia.</p>
              ) : (
                <div className="exploration-report-reasons">
                  {reasons.map((item) => (
                    <label key={item.id_alasan_pelaporan} className="exploration-report-reason">
                      <input
                        type="checkbox"
                        name="alasan-pelaporan"
                        checked={String(reasonId) === String(item.id_alasan_pelaporan)}
                        onChange={() => setReasonId(item.id_alasan_pelaporan)}
                      />
                      <span>{item.nama_alasan}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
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
              <input id="report-evidence" className="exploration-report-upload__input" type="file" accept="image/jpeg,image/png" onChange={(event) => setEvidence(event.target.files?.[0] || null)} />
              {evidence && <button type="button" className="exploration-report-file-remove" onClick={() => setEvidence(null)}>Hapus file</button>}
            </div>
            {error && <p className="exploration-report-message is-error" role="alert">{error}</p>}
            <div className="exploration-report-modal__actions">
              <button type="button" className="exploration-outline-button" onClick={onClose} disabled={submitting}>Batal</button>
              <button type="submit" className="exploration-primary-button" disabled={submitting}>{submitting ? 'Mengirim...' : 'Kirim Laporan'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
