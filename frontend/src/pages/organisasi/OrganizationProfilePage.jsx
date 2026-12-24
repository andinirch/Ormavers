import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../context/AuthContext.jsx'
import { getProfile, updatePassword, updateProfile, uploadProfilePhoto } from '../../api/profile.js'

import { getMyRegistrationStatus } from '../../api/registrationStatusApi.js'
import { findBemIndukInfo, getOrganizationDetail } from '../../api/orgApi.js'
import Swal from 'sweetalert2'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import ImageLightbox from '../../components/ImageLightbox.jsx'
import PasswordInput from '../../components/form/PasswordInput.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import DataVerifikasiPemulihanCard from '../../components/profile/DataVerifikasiPemulihanCard.jsx'
import { useObjectUrl } from '../../hooks/useObjectUrl.js'
import '../../styles/profile.css'

const PHOTO_TYPES = ['image/jpeg', 'image/png']
const MAX_PHOTO_BYTES = 2 * 1024 * 1024

function resolveAssetUrl(url) {
  if (!url) return null
  const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api'
  const apiOrigin = new URL(apiUrl).origin

  try {
    const assetUrl = new URL(url, apiOrigin)
    if (assetUrl.pathname.startsWith('/storage/')) {
      return `${apiOrigin}${assetUrl.pathname}${assetUrl.search}${assetUrl.hash}`
    }
    return assetUrl.toString()
  } catch {
    return `${apiOrigin}${url.startsWith('/') ? url : `/${url}`}`
  }
}

function roleKey(user, roles) {
  const roleNames = roles?.map((role) => typeof role === 'string' ? role : role?.name).filter(Boolean) ?? []
  if (roleNames.includes('akun_hmj_ukm')) return 'hmj'
  if (roleNames.includes('akun_bem')) return 'bem'
  if (user?.peran === 'anggota' || user?.peran === 'member' || roleNames.includes('anggota') || roleNames.includes('member')) return 'anggota'
  if (user?.peran === 'akun_hmj_ukm') return 'hmj'
  return 'bem'
}

function getInitials(name) {
  return (name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}


function Field({ label, value, name, onChange, readOnly = false, type = 'text', icon, placeholder }) {
  return (
    <label className="profile-field">
      <span>{label}</span>
      <span className="profile-field__control">
        <input type={type} name={name} value={value ?? ''} onChange={onChange} readOnly={readOnly} placeholder={placeholder} />
        {icon}
      </span>
    </label>
  )
}

function CameraIcon() {
  return <svg className="profile-button__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7.5h3l1.5-2h5L16 7.5h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z" /><circle cx="12" cy="13.5" r="3.25" /></svg>
}

function LockIcon() {
  return <svg className="profile-button__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
}

function OrganizationIcon() {
  return <svg className="profile-organization__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M6 20V6h12v14M9 6V3h6v3M9 10h2M13 10h2M9 14h2M13 14h2" /></svg>
}

function SkeletonCard({ height = '200px', className = '' }) {
  return (
    <div className={`profile-card profile-skeleton ${className}`} style={{ height }}>
      <div className="skeleton-shimmer" />
    </div>
  )
}

function buildMemberList(organizations, organizationDetail) {
  if (organizations.length > 0) return organizations
  if (organizationDetail) {
    return [{
      id_organisasi: organizationDetail.id_organisasi,
      nama_organisasi: organizationDetail.nama_organisasi,
      jenis_organisasi: organizationDetail.jenis_organisasi,
    }]
  }
  return []
}

function OrganizationProfilePage() {
  const { user, roles, refreshUser } = useAuth()
  const key = roleKey(user, roles)
  const roleName = key === 'anggota' ? 'Anggota' : key === 'hmj' ? 'Akun Organisasi HMJ/UKM' : 'Akun Organisasi BEM'
  const personalTitle = key === 'anggota' ? 'Data diri anggota' : 'Data penanggung jawab organisasi'
  const [personal, setPersonal] = useState({ name: '', nim: '', whatsapp: '', username: '' })
  const [personalDraft, setPersonalDraft] = useState({ name: '', nim: '', whatsapp: '', username: '' })
  const [recoveryData, setRecoveryData] = useState({
    nama_ibu_kandung: null,
    tahun_berdiri: null,
    nama_restoran_favorit: null,
  })
  const [photoUrl, setPhotoUrl] = useState(null)
  const [pendingPhotoFile, setPendingPhotoFile] = useState(null)
  const photoInputRef = useRef(null)
  const [photoSaving, setPhotoSaving] = useState(false)
  const [previewFailed, setPreviewFailed] = useState(false)
  // Berkas yang bukan gambar tidak dipratinjau, agar foto yang sedang tampil tidak ikut hilang.
  const pendingPhotoUrl = useObjectUrl(PHOTO_TYPES.includes(pendingPhotoFile?.type) ? pendingPhotoFile : null)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [organizationDetail, setOrganizationDetail] = useState(null)
  const [organizationPhone, setOrganizationPhone] = useState(null)
  const [organizations, setOrganizations] = useState([])
  const [memberParents, setMemberParents] = useState({})
  const [password, setPassword] = useState({ old: '', next: '', confirm: '' })
  const [message, setMessage] = useState(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [orgLoading, setOrgLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const updatePersonal = (event) => setPersonalDraft((current) => ({ ...current, [event.target.name]: event.target.value }))
  const savePersonal = async (event) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      const result = await updateProfile({
        nama: personalDraft.name,
        username: personalDraft.username,
        nim: personalDraft.nim || null,
        nomor_whatsapp: personalDraft.whatsapp || null,
      })
      const data = result?.data ?? result
      const saved = {
        name: data?.nama ?? personalDraft.name,
        nim: data?.nim ?? '',
        whatsapp: data?.nomor_whatsapp ?? '',
        username: data?.username ?? personalDraft.username,
      }
      setPersonal(saved)
      setPersonalDraft(saved)
      if (data?.data_verifikasi_pemulihan) {
        setRecoveryData((current) => ({ ...current, ...data.data_verifikasi_pemulihan }))
      }
      await refreshUser()
      await Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Data profil berhasil diperbarui.', confirmButtonColor: '#2563eb' })
    } catch (error) {
      const errors = error.response?.data?.errors
      const detail = errors ? Object.values(errors).flat().join('\n') : null
      await Swal.fire({ icon: 'error', title: 'Gagal menyimpan', text: detail ?? error.response?.data?.message ?? 'Data profil gagal diperbarui.', confirmButtonColor: '#2563eb' })
    } finally {
      setSaving(false)
    }
  }
  const savePassword = async (event) => {
    event.preventDefault()
    if (password.next.length < 8) {
      await Swal.fire({ icon: 'warning', title: 'Password belum valid', text: 'Password baru minimal 8 karakter.', confirmButtonColor: '#2563eb' })
      return
    }
    if (password.next !== password.confirm) {
      await Swal.fire({ icon: 'warning', title: 'Konfirmasi tidak cocok', text: 'Konfirmasi password tidak sama dengan password baru.', confirmButtonColor: '#2563eb' })
      return
    }
    setSaving(true)
    setMessage(null)
    try {
      await updatePassword({ password_lama: password.old, password_baru: password.next, konfirmasi_password: password.confirm })
      setPassword({ old: '', next: '', confirm: '' })
       await Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Password berhasil diubah.', confirmButtonColor: '#2563eb' })
    } catch (error) {
      const errors = error.response?.data?.errors ?? {}
      const errorMessage = error.response?.data?.message 
        ?? errors.password_lama?.[0]
        ?? errors.password_baru?.[0]
        ?? errors.konfirmasi_password?.[0]
        ?? 'Password gagal diubah. Silakan coba lagi.'
       await Swal.fire({ icon: 'error', title: 'Gagal mengubah password', text: errorMessage, confirmButtonColor: '#2563eb' })
    } finally {
      setSaving(false)
    }
  }

  const openPhotoPicker = () => photoInputRef.current?.click()

  const choosePhoto = (event) => {
    const input = event.target
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    setPreviewFailed(false)
    setPendingPhotoFile(file)
  }

  // Foto baru diperiksa dan disimpan setelah tombol Simpan Foto ditekan (SKPL 1-09); kalimat pesannya sama dengan BE.
  // Bila gagal, pilihan dipertahankan agar pengguna bisa mengganti foto atau menyimpan ulang.
  const savePhoto = async () => {
    const file = pendingPhotoFile
    if (!file) return
    const reject = (title, text) => Swal.fire({ icon: 'warning', title, text, confirmButtonColor: '#2563eb' })
    if (!PHOTO_TYPES.includes(file.type)) return reject('Format tidak didukung', 'Foto harus berformat JPG, JPEG, atau PNG')
    if (file.size > MAX_PHOTO_BYTES) return reject('Ukuran terlalu besar', 'Ukuran foto maksimal 2 MB')

    setSaving(true)
    setPhotoSaving(true)
    try {
      const result = await uploadProfilePhoto(file)
      const nextUrl = resolveAssetUrl(result?.data?.foto_profil_url ?? result?.foto_profil_url)
      if (photoUrl?.startsWith('blob:')) URL.revokeObjectURL(photoUrl)
      setPhotoUrl(nextUrl || URL.createObjectURL(file))
      setPendingPhotoFile(null)
      await refreshUser()
      await Swal.fire({ icon: 'success', title: 'Berhasil', text: result?.message ?? 'Foto Profil Berhasil Diubah', confirmButtonColor: '#2563eb' })
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'Gagal mengunggah foto', text: error.response?.data?.errors?.foto?.[0] ?? error.response?.data?.message ?? error.message ?? 'Foto profil gagal diubah.', confirmButtonColor: '#2563eb' })
    } finally {
      setSaving(false)
      setPhotoSaving(false)
    }
  }
  useEffect(() => {
    let active = true
    
    // Load profile data (fast)
    getProfile().then((result) => {
      if (!active) return
      const data = result?.data ?? result
      const loaded = {
        name: data?.nama ?? '',
        nim: data?.nim ?? '',
        whatsapp: data?.nomor_whatsapp ?? '',
        username: data?.username ?? '',
      }
      setPersonal(loaded)
      setPersonalDraft(loaded)
      setRecoveryData({
        nama_ibu_kandung: null,
        tahun_berdiri: null,
        nama_restoran_favorit: null,
        ...(data?.data_verifikasi_pemulihan ?? {}),
      })
      setPhotoUrl(resolveAssetUrl(data?.foto_profil_url))
      if (Array.isArray(data?.organisasi_diikuti)) setOrganizations(data.organisasi_diikuti)
    }).catch(() => {
      if (active) setMessage('Data profil gagal dimuat.')
    }).finally(() => {
      if (active) setProfileLoading(false)
    })
    
    // Load organization data (mungkin lambat)
    getMyRegistrationStatus().then((statusResult) => {
       if (!active) return
        if (statusResult?.data?.organisasiDetail) {
          setOrganizationDetail(statusResult.data.organisasiDetail)
        }
    }).catch(() => {
      // Silent fail untuk org data
    }).finally(() => {
      if (active) setOrgLoading(false)
    })
    
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (key !== 'anggota') return
    const list = buildMemberList(organizations, organizationDetail)
    let active = true
    Promise.all(list.map(async (item) => {
      const id = item.id_organisasi ?? item.id
      const detail = await getOrganizationDetail(id).catch(() => null)
      const universityId = detail?.university?.value ?? detail?.id_universitas ?? null
      const universityName = detail?.university?.label ?? detail?.nama_universitas ?? null
      const info = item.jenis_organisasi === 'bem'
        ? null
        : await findBemIndukInfo({ universityId, universityName }).catch(() => null)
      return [id, { campus: detail?.university?.label ?? null, bem: info }]
    })).then((entries) => {
      if (active) setMemberParents(Object.fromEntries(entries))
    })
    return () => { active = false }
  }, [key, organizations, organizationDetail])

  // nomor_whatsapp pada profil milik penanggung jawab; telepon organisasi ada di detail organisasi.
  useEffect(() => {
    const id = organizationDetail?.id_organisasi
    if (key === 'anggota' || !id) return
    let active = true
    getOrganizationDetail(id)
      .then((detail) => { if (active) setOrganizationPhone(detail?.nomor_telepon ?? null) })
      .catch(() => {})
    return () => { active = false }
  }, [key, organizationDetail])

  const memberList = key === 'anggota' ? buildMemberList(organizations, organizationDetail) : []

  const renderMemberItem = (item) => {
    const id = item.id_organisasi ?? item.id
    const lookup = memberParents[id]
    const campus = lookup?.campus ?? lookup?.bem?.universityName ?? null
    const details = [
      { label: 'Nama organisasi', value: item.nama_organisasi },
      { label: 'Kampus', value: campus },
    ]
    return (
      <div className="profile-member-org-group" key={id}>
        {details.filter((detail) => detail.value).map((detail) => (
          <div className="profile-detail" key={detail.label}>
            <small>{detail.label}</small>
            <strong>{detail.value}</strong>
          </div>
        ))}
      </div>
    )
  }

  const displayName = personal.name || organizationDetail?.nama_organisasi || 'Profil Saya'
  const initials = getInitials(displayName) || 'P'
  const organization = key === 'anggota' ? {
    name: organizationDetail?.nama_organisasi ?? null,
    campus: null,
    type: organizationDetail?.jenis_organisasi?.toUpperCase() ?? null,
  } : {
    name: organizationDetail?.nama_organisasi ?? null,
    campus: organizationDetail?.nama_universitas ?? null,
    type: organizationDetail?.jenis_organisasi?.toUpperCase() ?? null,
    phone: organizationPhone || null,
  }
  const organizationLabels = { name: 'Nama organisasi', campus: 'Kampus', type: 'Jenis', phone: 'No. telepon' }
  const recoveryItems = key === 'anggota'
    ? [
        { label: 'Nama ibu kandung', value: recoveryData.nama_ibu_kandung },
        { label: 'Nama restoran favorit', value: recoveryData.nama_restoran_favorit },
      ]
    : [
        { label: 'Tahun berdiri organisasi', value: recoveryData.tahun_berdiri },
        { label: 'Nama restoran favorit', value: recoveryData.nama_restoran_favorit },
      ]
  // Selama belum disimpan, foto pilihan hanya pratinjau di kartu ini; foto tersimpan tidak berubah.
  const isChoosingPhoto = Boolean(pendingPhotoFile)
  const avatarUrl = (!previewFailed && pendingPhotoUrl) || photoUrl
  const avatarContent = avatarUrl
    ? <img src={avatarUrl} alt={isChoosingPhoto ? 'Pratinjau foto profil' : 'Foto profil'} onError={() => (avatarUrl === pendingPhotoUrl ? setPreviewFailed(true) : setPhotoUrl(null))} />
    : initials

  const content = (
    <main className="admin-page profile-page">
      <PageHeader
        title="Profil Saya"
        subtitle="Kelola data diri, password, dan foto profil"
        breadcrumb={['Pengaturan', 'Profil Saya']}
        icon="profile-bold"
      />
      {(profileLoading || orgLoading) && (
        <div className="profile-layout">
          <div className="profile-side">
            <SkeletonCard height="280px" />
            {orgLoading && <SkeletonCard height="250px" />}
          </div>
        </div>
      )}
      {!profileLoading && (
      <div className="profile-layout">
        <div className="profile-side">
          <section className="profile-card profile-summary">
            <div className="profile-photo">
              <div className="profile-avatar">
                {isChoosingPhoto
                  ? <button type="button" className="profile-avatar__zoom profile-avatar__change" aria-label="Ubah Foto Profil" title="Pilih foto lain" onClick={openPhotoPicker} disabled={saving}>{avatarContent}</button>
                  : photoUrl
                    ? <button type="button" className="profile-avatar__zoom image-zoom-trigger" aria-label="Perbesar foto profil" onClick={() => setLightboxOpen(true)}>{avatarContent}</button>
                    : initials}
              </div>
            </div>
            <h2>{displayName}</h2>
            <span className={`profile-role${key === 'anggota' ? ' profile-role--member' : ''}`}>{key === 'anggota' && <span className="profile-role__dot" aria-hidden="true" />}{roleName}</span>
            <input ref={photoInputRef} className="profile-photo-input" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" tabIndex={-1} aria-hidden="true" onChange={choosePhoto} />
            <button type="button" className={`profile-button profile-photo__action${isChoosingPhoto ? '' : ' profile-button--outline'}`} onClick={isChoosingPhoto ? savePhoto : openPhotoPicker} disabled={saving}>
              {isChoosingPhoto
                ? <><AdminIcon name="save" /> {photoSaving ? 'Menyimpan...' : 'Simpan Foto'}</>
                : <><CameraIcon /> Ubah Foto Profil</>}
            </button>
            <small>JPG/JPEG/PNG · Maks. 2 MB</small>
          </section>
          <section className={`profile-card profile-organization${key === 'anggota' ? ' profile-organization--member' : ''}`}><header className="profile-organization__heading"><h2><OrganizationIcon /> Organisasi</h2></header>{key === 'anggota' ? (memberList.length > 0 ? <div className="profile-member-org-list">{memberList.map(renderMemberItem)}</div> : <p className="profile-empty-state">Data organisasi yang diikuti belum tersedia.</p>) : Object.entries(organization).map(([label, value]) => <div className="profile-detail" key={label}><small>{organizationLabels[label] ?? label}</small><strong>{value}</strong></div>)}</section>

        </div>
        <div className="profile-main">
          <section className="profile-card"><h2><AdminIcon name="users" /> Data diri</h2><p className="profile-card__subtitle">{personalTitle}</p><form className={`profile-form${key === 'anggota' ? ' profile-form--member' : ''}`} onSubmit={savePersonal}><Field label={key === 'anggota' ? 'Nama lengkap' : 'Nama penanggung jawab'} name="name" value={personalDraft.name} onChange={updatePersonal} /><Field label="NIM" name="nim" value={personalDraft.nim} onChange={updatePersonal} placeholder="Belum tersedia" /><>{key !== 'anggota' && <Field label="Nomor WhatsApp" name="whatsapp" value={personalDraft.whatsapp} onChange={updatePersonal} />}</><Field label="Username" name="username" value={personalDraft.username} onChange={updatePersonal} placeholder="Username" /><button className="profile-button" type="submit"><AdminIcon name="save" /> Simpan perubahan</button></form></section>
          <DataVerifikasiPemulihanCard items={recoveryItems} />
          <section className="profile-card"><h2><AdminIcon name="lock-refresh" /> Ubah password</h2><form className="profile-form profile-password-form" onSubmit={savePassword}><PasswordInput id="old-password" label="Password lama" name="old" value={password.old} onChange={(e) => setPassword({ ...password, old: e.target.value })} placeholder="Masukkan password saat ini" required /><PasswordInput id="new-password" label="Password baru" name="next" value={password.next} onChange={(e) => setPassword({ ...password, next: e.target.value })} placeholder="Minimal 8 karakter" required /><PasswordInput id="confirm-password" label="Konfirmasi password baru" name="confirm" value={password.confirm} onChange={(e) => setPassword({ ...password, confirm: e.target.value })} placeholder="Ulangi password baru" required /><button className="profile-button" type="submit"><LockIcon /> Ubah password</button></form></section>
           {message && <p className="profile-message" role="status">{message}</p>}
         </div>
       </div>
      )}
      {lightboxOpen && photoUrl && (
        <ImageLightbox
          src={photoUrl}
          alt="Foto profil"
          onClose={() => setLightboxOpen(false)}
        />
      )}
     </main>
   )

  return content
}

export default OrganizationProfilePage
