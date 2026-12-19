import { useEffect, useState } from 'react'
import Swal from 'sweetalert2'
import { useAuth } from '../../context/AuthContext.jsx'
import { assetUrl } from '../../api/api.js'
import { getProfile, updateProfile, uploadProfilePhoto } from '../../api/profile.js'
import PageHeader from '../../components/PageHeader.jsx'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import DataVerifikasiPemulihanCard from '../../components/profile/DataVerifikasiPemulihanCard.jsx'
import '../../styles/profile.css'

function formatRole(value) {
  const text = String(value ?? '').replace(/_/g, ' ').trim()
  if (!text) return '—'
  return text.charAt(0).toUpperCase() + text.slice(1)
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

function Field({ label, value, name, onChange, placeholder }) {
  return (
    <label className="profile-field">
      <span>{label}</span>
      <span className="profile-field__control">
        <input type="text" name={name} value={value ?? ''} onChange={onChange} placeholder={placeholder} />
      </span>
    </label>
  )
}

function ProfilePage() {
  const { user, roles, refreshUser } = useAuth()
  const [personal, setPersonal] = useState({ name: '', username: '', nim: '', whatsapp: '' })
  const [draft, setDraft] = useState({ name: '', username: '', nim: '', whatsapp: '' })
  const [photoUrl, setPhotoUrl] = useState(null)
  const [recoveryData, setRecoveryData] = useState({
    nama_ibu_kandung: null,
    tahun_berdiri: null,
    nama_restoran_favorit: null,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    let active = true

    getProfile()
      .then((result) => {
        if (!active) return
        const data = result?.data ?? result
        const loaded = {
          name: data?.nama ?? '',
          username: data?.username ?? '',
          nim: data?.nim ?? '',
          whatsapp: data?.nomor_whatsapp ?? '',
        }
        setPersonal(loaded)
        setDraft(loaded)
        setPhotoUrl(assetUrl(data?.foto_profil_url) || null)
        setRecoveryData({
          nama_ibu_kandung: null,
          tahun_berdiri: null,
          nama_restoran_favorit: null,
          ...(data?.data_verifikasi_pemulihan ?? {}),
        })
      })
      .catch(() => {
        if (active) setMessage('Data profil gagal dimuat.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleChange = (event) => {
    setDraft((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const handlePhotoChange = async (event) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return

    const acceptedTypes = ['image/jpeg', 'image/png']
    const maxBytes = 2 * 1024 * 1024
    if (!acceptedTypes.includes(file.type)) {
      await Swal.fire({ icon: 'warning', title: 'Format tidak didukung', text: 'Foto harus berformat JPG, JPEG, atau PNG.', confirmButtonColor: '#2563eb' })
      input.value = ''
      return
    }
    if (file.size > maxBytes) {
      await Swal.fire({ icon: 'warning', title: 'Ukuran terlalu besar', text: 'Ukuran foto maksimal 2 MB.', confirmButtonColor: '#2563eb' })
      input.value = ''
      return
    }

    setSaving(true)
    setMessage(null)
    try {
      const result = await uploadProfilePhoto(file)
      const nextUrl = assetUrl(result?.data?.foto_profil_url ?? result?.foto_profil_url)
      if (nextUrl) setPhotoUrl(nextUrl)
      await refreshUser()
      await Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Foto profil berhasil diubah.', confirmButtonColor: '#2563eb' })
    } catch (error) {
      await Swal.fire({
        icon: 'error',
        title: 'Gagal mengunggah foto',
        text: error.response?.data?.message ?? error.response?.data?.errors?.foto?.[0] ?? error.message ?? 'Foto profil gagal diubah.',
        confirmButtonColor: '#2563eb',
      })
    } finally {
      input.value = ''
      setSaving(false)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)

    try {
      const result = await updateProfile({
        nama: draft.name,
        username: draft.username,
        nim: draft.nim || null,
        nomor_whatsapp: draft.whatsapp || null,
      })
      const data = result?.data ?? result
      const saved = {
        name: data?.nama ?? draft.name,
        username: data?.username ?? draft.username,
        nim: data?.nim ?? '',
        whatsapp: data?.nomor_whatsapp ?? '',
      }
      setPersonal(saved)
      setDraft(saved)
      if (data?.data_verifikasi_pemulihan) {
        setRecoveryData((current) => ({ ...current, ...data.data_verifikasi_pemulihan }))
      }
      await refreshUser()
      await Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: 'Data profil berhasil diperbarui.',
        confirmButtonColor: '#2563eb',
      })
    } catch (error) {
      const errors = error.response?.data?.errors
      const detail = errors ? Object.values(errors).flat().join('\n') : null
      await Swal.fire({
        icon: 'error',
        title: 'Gagal menyimpan',
        text: detail ?? error.response?.data?.message ?? 'Data profil gagal diperbarui.',
        confirmButtonColor: '#2563eb',
      })
    } finally {
      setSaving(false)
    }
  }

  const displayName = personal.name || user?.nama || user?.username || 'Administrator'
  const roleName = formatRole(roles?.[0]?.name ?? roles?.[0] ?? user?.peran)
  const initials = getInitials(displayName) || 'A'

  const recoveryItems = [
    { label: 'Nama ibu kandung', value: recoveryData.nama_ibu_kandung },
    { label: 'Tahun berdiri organisasi', value: recoveryData.tahun_berdiri },
    { label: 'Nama restoran favorit', value: recoveryData.nama_restoran_favorit },
  ].filter((item) => item.value !== null && item.value !== undefined && String(item.value).trim() !== '')

  return (
    <main className="admin-page admin-profile-page profile-page">
      <PageHeader
        title="Profil Saya"
        subtitle="Informasi akun yang sedang digunakan pada Admin Panel."
        breadcrumb={['Admin Panel', 'Profil Saya']}
        icon="profile-bold"
      />

      {loading ? (
        <div className="profile-layout">
          <div className="profile-side">
            <div className="profile-card profile-skeleton" style={{ height: '280px' }}>
              <div className="skeleton-shimmer" />
            </div>
          </div>
        </div>
      ) : (
        <div className="profile-layout">
          <div className="profile-side">
            <section className="profile-card profile-summary">
              <div className="profile-avatar">{photoUrl ? <img src={photoUrl} alt="Foto profil" onError={() => setPhotoUrl(null)} /> : initials}</div>
              <h2>{displayName}</h2>
              <span className="profile-role">{roleName}</span>
              <label className="profile-button profile-button--outline">
                <AdminIcon name="camera" /> Ubah foto profil
                <input className="profile-photo-input" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={handlePhotoChange} disabled={saving} />
              </label>
              <small>JPG/JPEG/PNG · Maks. 2 MB</small>
            </section>
          </div>

          <div className="profile-main">
            <section className="profile-card">
              <h2><AdminIcon name="users" /> Data diri</h2>
              <p className="profile-card__subtitle">Kelola nama, NIM, dan username akun Administrator.</p>
              <form className="profile-form" onSubmit={handleSubmit}>
                <Field label="Nama" name="name" value={draft.name} onChange={handleChange} placeholder="Nama lengkap" />
                <Field label="NIM" name="nim" value={draft.nim} onChange={handleChange} placeholder="Belum tersedia" />
                <Field label="Username" name="username" value={draft.username} onChange={handleChange} placeholder="Username" />
                <button className="profile-button" type="submit" disabled={saving}>
                  <AdminIcon name="save" /> {saving ? 'Menyimpan…' : 'Simpan perubahan'}
                </button>
              </form>
            </section>

            {recoveryItems.length > 0 && (
              <DataVerifikasiPemulihanCard items={recoveryItems} />
            )}

            {message && <p className="profile-message" role="status">{message}</p>}
          </div>
        </div>
      )}
    </main>
  )
}

export default ProfilePage
