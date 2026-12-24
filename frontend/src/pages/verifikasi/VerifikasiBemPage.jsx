import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import {
  approveHmjRegistration,
  approveMemberRequest,
  getHmjDocument,
  getHmjRegistrationDetail,
  getMemberKtm,
  getMemberRequestDetail,
  listHmjRegistrations,
  listMemberRequests,
  rejectHmjRegistration,
  rejectMemberRequest,
} from '../../api/verificationApi.js'
import {
  ConfirmationModal,
  DocumentModal,
  Toast,
} from '../../components/verification/VerificationPanel.jsx'
import { clearOrganizationCaches } from '../../api/orgApi.js'
import { blobErrorMessage } from '../../api/api.js'
import RejectDocumentOptions from '../../components/verification/RejectDocumentOptions.jsx'
import PageHeader from '../../components/PageHeader.jsx'

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function XIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

function formatVerificationDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function InfoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  )
}

export default function VerifikasiBemPage() {
  const [searchParams] = useSearchParams()
  const { user, roles, permissions } = useAuth()
  const roleNames = roles.map((role) => typeof role === 'string' ? role : role?.name).filter(Boolean)
  const isSuperAdmin = user?.peran === 'super_admin' || roleNames.includes('super_admin')
  const bagian = searchParams.get('bagian') === 'anggota' ? 'anggota' : 'hmj'
  const isMemberMode = bagian === 'anggota'
  const requiredPermission = isMemberMode ? 'verify members' : 'verify hmj/ukm'
  const canAccess = isSuperAdmin || permissions.includes(requiredPermission)

  const [items, setItems] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [selectedDetail, setSelectedDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [rejectionReason, setRejectionReason] = useState('')
  const [rejectionError, setRejectionError] = useState('')
  const [dokumenDitolak, setDokumenDitolak] = useState([])
  const [dokumenError, setDokumenError] = useState('')
  const [toastMessage, setToastMessage] = useState('')
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [previewDoc, setPreviewDoc] = useState(null)
  const [ktmPreviewUrl, setKtmPreviewUrl] = useState(null)
  const [downloadingDoc, setDownloadingDoc] = useState(null)

  const [refreshIndex, setRefreshIndex] = useState(0)

  // Saat tab berganti, kosongkan pilihan lama SEBELUM efek pengambil detail berjalan
  const [prevBagian, setPrevBagian] = useState(bagian)
  if (prevBagian !== bagian) {
    setPrevBagian(bagian)
    setSelectedId(null)
    setSelectedDetail(null)
  }

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!canAccess) return
      setLoading(true)
      try {
        const res = isMemberMode ? await listMemberRequests() : await listHmjRegistrations()
        if (cancelled) return
        const list = (res.data ?? []).filter((item) => item.id != null)
        setItems(list)
        if (list.length > 0) {
          setSelectedId((current) => (current && list.some((it) => it.id === current) ? current : list[0].id))
        } else {
          setSelectedId(null)
          setSelectedDetail(null)
        }
      } catch (error) {
        if (!cancelled) setToastMessage(error.response?.data?.message ?? 'Daftar pendaftaran gagal dimuat.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    queueMicrotask(run)
    return () => {
      cancelled = true
    }
  }, [bagian, canAccess, isMemberMode, refreshIndex])

  // Saat pindah tab (HMJ/UKM ↔ Anggota), kosongkan detail lama agar tidak terbaca dengan bentuk data yang salah
  useEffect(() => {
    queueMicrotask(() => {
      setSelectedId(null)
      setSelectedDetail(null)
    })
  }, [bagian])

  useEffect(() => {
    if (!selectedId) {
      queueMicrotask(() => setSelectedDetail(null))
      return
    }
    let cancelled = false
    const fetchDetail = async () => {
      setDetailLoading(true)
      try {
        const res = isMemberMode ? await getMemberRequestDetail(selectedId) : await getHmjRegistrationDetail(selectedId)
        if (!cancelled) {
          setSelectedDetail(res.data ?? null)
          setRejectionReason('')
          setRejectionError('')
          setDokumenDitolak([])
          setDokumenError('')
        }
      } catch (error) {
        if (!cancelled) {
          setSelectedDetail(null)
          const status = error.response?.status
          const message = status === 401
            ? 'Sesi login berakhir. Silakan login kembali.'
            : status === 403
              ? 'Akun BEM tidak aktif atau tidak memiliki akses ke pendaftaran ini.'
              : status === 404
                ? 'Data pendaftaran tidak ditemukan.'
                : error.response?.data?.message ?? error.message ?? 'Gagal memuat detail pendaftar.'
          setToastMessage(message)
        }
      } finally {
        if (!cancelled) setDetailLoading(false)
      }
    }
    queueMicrotask(fetchDetail)
    return () => {
      cancelled = true
    }
  }, [selectedId, isMemberMode])

  useEffect(() => {
    if (!isMemberMode || !selectedId) return undefined

    let cancelled = false
    let objectUrl = null
    getMemberKtm(selectedId)
      .then((response) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(response.data)
        setKtmPreviewUrl(objectUrl)
      })
      .catch(async (error) => {
        const message = await blobErrorMessage(error, 'Foto KTM gagal dimuat.')
        if (!cancelled) {
          setKtmPreviewUrl(null)
          setToastMessage(message)
        }
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [selectedId, isMemberMode])

  const handlePreviewDocument = async (jenis, title, fileName, type = 'pdf') => {
    if (!selectedId) return
    try {
      const response = isMemberMode ? await getMemberKtm(selectedId) : await getHmjDocument(selectedId, jenis)
      const blobUrl = URL.createObjectURL(response.data)
      setPreviewDoc({ title, url: blobUrl, fileName, type })
    } catch (error) {
      setToastMessage(await blobErrorMessage(error, 'Gagal membuka dokumen.'))
    }
  }

  const handleDownloadDocument = async (jenis, fileName) => {
    if (!selectedId || downloadingDoc) return
    setDownloadingDoc(jenis)
    try {
      const response = isMemberMode ? await getMemberKtm(selectedId) : await getHmjDocument(selectedId, jenis)
      const blobUrl = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = blobUrl
      anchor.download = fileName
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(blobUrl)
    } catch (error) {
      setToastMessage(await blobErrorMessage(error, 'Gagal mengunduh dokumen.'))
    } finally {
      setDownloadingDoc(null)
    }
  }

  // Verifikator sudah mengisi alasan atau memilih dokumen: berarti menolak, Setujui dinonaktifkan.
  const hasRejectIntent = Boolean(rejectionReason.trim()) || dokumenDitolak.length > 0
  const approveTitle = hasRejectIntent ? 'Kosongkan alasan penolakan dan pilihan dokumen untuk menyetujui.' : undefined

  const handleApprove = () => {
    if (hasRejectIntent) return
    const targetName = isMemberMode ? selectedDetail?.namaLengkap : selectedDetail?.namaOrganisasi
    setConfirmDialog({
      type: 'approve',
      title: isMemberMode ? 'Setujui Permintaan Anggota' : 'Setujui Registrasi HMJ/UKM',
      message: `Apakah Anda yakin ingin menyetujui ${targetName}?`,
      confirmLabel: 'Setujui',
      confirmVariant: 'approve',
    })
  }

  const handleReject = () => {
    if (!rejectionReason.trim()) {
      setRejectionError('Alasan penolakan wajib diisi.')
      return
    }
    if (dokumenDitolak.length === 0) {
      setDokumenError(isMemberMode ? 'Pilih Foto KTM sebagai dokumen yang perlu diperbaiki.' : 'Pilih minimal satu dokumen yang perlu diperbaiki.')
      return
    }
    setRejectionError('')
    setDokumenError('')
    const targetName = isMemberMode ? selectedDetail?.namaLengkap : selectedDetail?.namaOrganisasi
    setConfirmDialog({
      type: 'reject',
      title: isMemberMode ? 'Tolak Permintaan Anggota' : 'Tolak Registrasi HMJ/UKM',
      message: `Apakah Anda yakin ingin menolak ${targetName}?`,
      confirmLabel: 'Tolak',
      confirmVariant: 'reject',
    })
  }

  const executeAction = async () => {
    if (!confirmDialog || !selectedId) return
    setActionLoading(true)
    try {
      if (confirmDialog.type === 'approve') {
        if (isMemberMode) await approveMemberRequest(selectedId)
        else await approveHmjRegistration(selectedId)
        setToastMessage(`${isMemberMode ? 'Permintaan anggota' : 'Registrasi HMJ/UKM'} berhasil disetujui.`)
      } else {
        if (isMemberMode) await rejectMemberRequest(selectedId, rejectionReason.trim(), dokumenDitolak)
        else await rejectHmjRegistration(selectedId, rejectionReason.trim(), dokumenDitolak)
        setToastMessage(`${isMemberMode ? 'Permintaan anggota' : 'Registrasi HMJ/UKM'} telah ditolak.`)
      }
      setConfirmDialog(null)
      setRejectionReason('')
      setDokumenDitolak([])
      clearOrganizationCaches()
      setRefreshIndex((idx) => idx + 1)
    } catch (error) {
      setConfirmDialog(null)
      setToastMessage(error.response?.data?.message ?? 'Aksi verifikasi gagal diproses.')
    } finally {
      setActionLoading(false)
    }
  }

  const pendingCount = items.length

  if (!canAccess) {
    return (
      <div className="verification-page verification-bem-page">
        <div className="verification-empty">
          <strong>Akses tidak tersedia</strong>
          <span>Permission untuk halaman ini belum diberikan pada role kamu.</span>
        </div>
      </div>
    )
  }

  return (
    <div className="verification-page verification-bem-page">
      <PageHeader
        key={`header-${bagian}`}
        title={isMemberMode ? 'Daftar Permintaan Anggota' : 'Daftar Registrasi HMJ/UKM'}
        subtitle={
          isMemberMode
            ? 'Verifikasi permintaan keanggotaan di organisasi BEM kamu'
            : 'Verifikasi pendaftaran HMJ/UKM yang memilih BEM kamu sebagai induk'
        }
        breadcrumb={['Verifikasi', isMemberMode ? 'Permintaan Anggota' : 'Registrasi HMJ/UKM']}
        icon={isMemberMode ? 'users' : 'shield'}
      />

      <div className="verification-layout" key={`layout-${bagian}`}>
        <section className="verification-list-card" aria-label={isMemberMode ? 'Daftar permintaan anggota' : 'Daftar permohonan registrasi HMJ/UKM'}>
          <header className="verification-card-heading">
            <h2>
              <span className="verification-accent" aria-hidden="true" />
              {isMemberMode ? 'Permintaan Keanggotaan' : 'Permohonan Registrasi HMJ/UKM'}
            </h2>
            <span className="verification-count">
              {loading ? 'Memuat…' : `${pendingCount} Menunggu Tindakan`}
            </span>
          </header>

          <div className={`verification-list ${isMemberMode ? 'verification-list--member' : 'verification-list--hmj'}`}>
            <div className="verification-list__header">
              {isMemberMode ? (
                <>
                  <span>Nama</span>
                  <span>NIM</span>
                  <span>Tanggal</span>
                  <span>Status</span>
                </>
              ) : (
                <>
                  <span>Nama Organisasi</span>
                  <span>Jenis</span>
                  <span>Tanggal</span>
                </>
              )}
            </div>

            {loading ? (
              <div className="verification-empty">Memuat daftar…</div>
            ) : items.length === 0 ? (
              <div className="verification-empty">
                <strong>Tidak ada pendaftaran menunggu</strong>
              </div>
            ) : (
              items.map((item) => {
                const isSelected = item.id === selectedId
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`verification-row${isSelected ? ' is-selected' : ''}`}
                    onClick={() => setSelectedId(item.id)}
                  >
                    {isMemberMode ? (
                      <>
                        <span className="verification-member">
                          <b>{item.initials}</b>
                          <strong>{item.namaLengkap}</strong>
                        </span>
                        <span>{item.nim}</span>
                        <span>{formatVerificationDate(item.tanggal)}</span>
                        <em style={{ textTransform: 'capitalize' }}>{item.status}</em>
                      </>
                    ) : (
                      <>
                        <span className="verification-org">
                          <b>{item.initials}</b>
                          <span>
                            <strong>{item.namaOrganisasi}</strong>
                          </span>
                        </span>
                        <em>{item.jenis}</em>
                        <span>{formatVerificationDate(item.tanggal)}</span>
                      </>
                    )}
                  </button>
                )
              })
            )}
          </div>

          {!isMemberMode && (
            <div className="verification-info-note">
              <InfoIcon />
              <span>
                Pendaftaran yang disetujui akan resmi terdaftar di bawah binaan Badan Eksekutif Mahasiswa
              </span>
            </div>
          )}
        </section>

        <section className="verification-detail-card" aria-label="Detail pendaftar">
          <header className="verification-detail-heading">
            <div>
              <h2>Detail pendaftar</h2>
              <p>Periksa data dan dokumen sebelum memutuskan</p>
            </div>
            <span className="verification-detail-badge">Aktif Ditinjau</span>
          </header>

          {detailLoading ? (
            <div className="verification-empty">Memuat detail…</div>
          ) : !selectedDetail ? (
            <div className="verification-empty">Pilih salah satu pendaftaran untuk melihat detail.</div>
          ) : isMemberMode ? (
            <>
              <div className="verification-info-grid">
                <div>
                  <span>Nama Lengkap</span>
                  <strong>{selectedDetail.namaLengkap}</strong>
                </div>
                 <div>
                   <span>NIM</span>
                   <strong>{selectedDetail.nim || '—'}</strong>
                 </div>
                 <div>
                   <span>Username</span>
                   <strong>{selectedDetail.username || '—'}</strong>
                 </div>
                 <div>
                   <span>Status keanggotaan</span>
                   <strong>{selectedDetail.status || '—'}</strong>
                 </div>
               </div>

              <div className="verification-documents">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <h3 style={{ margin: 0 }}>Foto KTM Mahasiswa</h3>
                  <small style={{ color: 'var(--v-muted)' }}>Verifikasi Identitas</small>
                </div>
                 <div className="verification-ktm" style={{ cursor: 'pointer', rowGap: '4px' }} onClick={() => handlePreviewDocument('ktm', `Foto KTM — ${selectedDetail.namaLengkap}`, selectedDetail.fileName, 'image')}>
                   <div className="verification-ktm__image" style={{ height: '175px', marginBottom: '0', background: 'transparent', overflow: 'hidden', position: 'relative' }}>
                     {ktmPreviewUrl ? (
                       <img src={ktmPreviewUrl} alt={`Foto KTM ${selectedDetail.namaLengkap}`} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '10px' }} />
                     ) : (
                       <div>
                         <small style={{ display: 'block', opacity: 0.85 }}>Foto KTM tidak tersedia</small>
                         <strong>{selectedDetail.namaLengkap}</strong>
                       </div>
                     )}
                     <span style={{ position: 'absolute', left: '14px', bottom: '14px', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '5px 9px', color: '#fff', background: 'rgba(15, 23, 42, 0.62)', borderRadius: '6px', fontSize: '12px' }}>
                       <span aria-hidden="true">▣</span>
                       Kartu Tanda Mahasiswa Aktif
                     </span>
                   </div>
                   <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', marginTop: '2px', gap: '12px' }}>
                     {selectedDetail.fileName && selectedDetail.fileName !== '.' ? (
                       <div style={{ minWidth: 0 }}>
                         <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedDetail.fileName}</strong>
                         <small>{selectedDetail.fileDate} • {selectedDetail.fileSize}</small>
                       </div>
                     ) : <span />}
                     <span className="verification-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginLeft: 'auto', flexShrink: 0 }}><EyeIcon /> Perbesar</span>
                   </div>
                </div>
              </div>

              <div style={{ marginTop: '20px' }}>
                <label htmlFor="alasanPenolakanMember" className="verification-rejection-label">
                  <strong>Alasan penolakan</strong>
                  <span>Wajib diisi jika kamu menolak</span>
                </label>
                <textarea
                  maxLength={1000}
                  id="alasanPenolakanMember"
                  className={`verification-rejection${rejectionError ? ' has-error' : ''}`}
                  placeholder="Tuliskan alasan penolakan jika berkas tidak sesuai…"
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value)
                    if (rejectionError) setRejectionError('')
                  }}
                  disabled={actionLoading}
                />
                {rejectionError && <div className="verification-error">{rejectionError}</div>}
              </div>

              <RejectDocumentOptions
                value={dokumenDitolak}
                documents={[{ value: 'foto_ktm', label: 'Foto KTM' }]}
                onChange={(next) => {
                  setDokumenDitolak(next)
                  if (dokumenError) setDokumenError('')
                }}
                error={dokumenError}
                disabled={actionLoading}
              />

              <div className="verification-actions is-member">
                <button
                  type="button"
                  className="verification-button verification-button--reject"
                  onClick={handleReject}
                  disabled={actionLoading}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <XIcon />
                  <span>Tolak</span>
                </button>
                <button
                  type="button"
                  className="verification-button verification-button--approve"
                  onClick={handleApprove}
                  disabled={actionLoading || hasRejectIntent}
                  title={approveTitle}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <CheckIcon />
                  <span>Setujui</span>
                </button>
              </div>

              <p className="verification-detail-note">
                Hasil verifikasi akan tampil di halaman Status Registrasi pendaftar.
              </p>
            </>
          ) : (
            <>
              <div className="verification-info-grid">
                <div>
                  <span>Nama organisasi</span>
                  <strong>{selectedDetail.namaOrganisasi}</strong>
                </div>
                <div>
                  <span>Jenis</span>
                  <strong>{selectedDetail.jenisLengkap}</strong>
                </div>
                <div>
                  <span>No. telepon</span>
                  <strong>{selectedDetail.nomorTelepon}</strong>
                </div>
                <div>
                  <span>Penanggung jawab</span>
                  <strong>{selectedDetail.penanggungJawab}</strong>
                </div>
                <div>
                  <span>NIM</span>
                  <strong>{selectedDetail.nim}</strong>
                </div>
                 <div>
                   <span>No. WhatsApp</span>
                   <strong>{selectedDetail.whatsapp || '—'}</strong>
                 </div>
                 <div>
                   <span>Username</span>
                   <strong>{selectedDetail.username || '—'}</strong>
                 </div>
                 <div>
                   <span>Status akun</span>
                   <strong>{selectedDetail.statusAkun || '—'}</strong>
                 </div>
               </div>

              <div className="verification-documents">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
                  </svg>
                  Dokumen & Foto Terlampir
                </h3>

                <button
                  type="button"
                  className="verification-doc-row"
                   onClick={() => handlePreviewDocument('ktm', 'Foto selfie dengan KTM', selectedDetail.fileName, 'image')}
                >
                  <span className="verification-file-icon is-image">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect width="18" height="18" x="3" y="3" rx="2" />
                      <circle cx="9" cy="9" r="2" />
                      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                    </svg>
                  </span>
                  <span>
                     <strong>Foto selfie dengan KTM</strong>
                     <small>{Array.isArray(selectedDetail.dokumen)
                       ? (selectedDetail.dokumen.find((document) => document.jenis === 'ktm')?.file || 'Dokumen foto KTM')
                       : (selectedDetail.fileName || 'Dokumen foto KTM')}</small>
                  </span>
                  <span className="verification-link" aria-label="Lihat foto selfie dengan KTM">
                    <EyeIcon />
                  </span>
                </button>

                <div style={{ marginTop: '16px', marginBottom: '6px' }}>
                  <small style={{ fontWeight: 700, color: 'var(--v-navy)', letterSpacing: '0.04em' }}>SURAT KEPUTUSAN (SK)</small>
                </div>

                <div
                  role="button"
                  tabIndex={0}
                  className="verification-doc-row"
                  onClick={() => handlePreviewDocument('sk-organisasi', 'SK Organisasi', 'SK_Organisasi.pdf')}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handlePreviewDocument('sk-organisasi', 'SK Organisasi', 'SK_Organisasi.pdf') } }}
                >
                  <span className="verification-file-icon is-pdf">PDF</span>
                  <span>
                    <strong>SK Organisasi</strong>
                    <small>Maks. 2 MB</small>
                  </span>
                  <button type="button" className="verification-download" aria-label="Unduh SK Organisasi" onClick={(e) => { e.stopPropagation(); handleDownloadDocument('sk-organisasi', 'SK_Organisasi.pdf') }} disabled={downloadingDoc === 'sk-organisasi'}><DownloadIcon /></button>
                </div>

                <div
                  role="button"
                  tabIndex={0}
                  className="verification-doc-row"
                  onClick={() => handlePreviewDocument('sk-kepengurusan', 'SK Kepengurusan', 'SK_Kepengurusan.pdf')}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handlePreviewDocument('sk-kepengurusan', 'SK Kepengurusan', 'SK_Kepengurusan.pdf') } }}
                >
                  <span className="verification-file-icon is-pdf">PDF</span>
                  <span>
                    <strong>SK Kepengurusan</strong>
                    <small>Maks. 2 MB</small>
                  </span>
                  <button type="button" className="verification-download" aria-label="Unduh SK Kepengurusan" onClick={(e) => { e.stopPropagation(); handleDownloadDocument('sk-kepengurusan', 'SK_Kepengurusan.pdf') }} disabled={downloadingDoc === 'sk-kepengurusan'}><DownloadIcon /></button>
                </div>
              </div>

              <div style={{ marginTop: '20px' }}>
                <label htmlFor="alasanPenolakanBem" className="verification-rejection-label">
                  <strong>Alasan penolakan</strong>
                  <span>Wajib diisi jika kamu menolak</span>
                </label>
                <textarea
                  maxLength={1000}
                  id="alasanPenolakanBem"
                  className={`verification-rejection${rejectionError ? ' has-error' : ''}`}
                  placeholder="Tuliskan alasan penolakan jika berkas tidak sesuai…"
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value)
                    if (rejectionError) setRejectionError('')
                  }}
                  disabled={actionLoading}
                />
                {rejectionError && <div className="verification-error">{rejectionError}</div>}
              </div>

              <RejectDocumentOptions
                value={dokumenDitolak}
                onChange={(next) => {
                  setDokumenDitolak(next)
                  if (dokumenError) setDokumenError('')
                }}
                error={dokumenError}
                disabled={actionLoading}
              />

              <div className="verification-actions">
                <button
                  type="button"
                  className="verification-button verification-button--approve"
                  onClick={handleApprove}
                  disabled={actionLoading || hasRejectIntent}
                  title={approveTitle}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <CheckIcon />
                  <span>Setujui</span>
                </button>
                <button
                  type="button"
                  className="verification-button verification-button--reject"
                  onClick={handleReject}
                  disabled={actionLoading}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <XIcon />
                  <span>Tolak</span>
                </button>
              </div>

              <p className="verification-detail-note">
                Hasil verifikasi akan tampil di halaman Status Registrasi pendaftar.
              </p>
            </>
          )}
        </section>
      </div>

      {confirmDialog && (
        <ConfirmationModal
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel}
          confirmVariant={confirmDialog.confirmVariant}
          onConfirm={executeAction}
          onCancel={() => setConfirmDialog(null)}
        />
      )}

      {previewDoc && (
         <DocumentModal
           title={previewDoc.title}
           url={previewDoc.url}
           fileName={previewDoc.fileName}
          type={previewDoc.type}
          onClose={() => {
            if (previewDoc.url) URL.revokeObjectURL(previewDoc.url)
            setPreviewDoc(null)
          }}
        />
      )}

      <Toast message={toastMessage} onClose={() => setToastMessage('')} />
    </div>
  )
}
