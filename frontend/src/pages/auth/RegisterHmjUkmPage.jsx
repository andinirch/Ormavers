import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import TextInput from '../../components/form/TextInput.jsx'
import PasswordInput from '../../components/form/PasswordInput.jsx'
import SelectInput from '../../components/form/SelectInput.jsx'
import RadioGroup from '../../components/form/RadioGroup.jsx'
import SubmitButton from '../../components/form/SubmitButton.jsx'
import FormMessage from '../../components/form/FormMessage.jsx'
import KetentuanRegistrasiModal from '../../components/auth/KetentuanRegistrasiModal.jsx'
import KetentuanRegistrasiSection from '../../components/auth/KetentuanRegistrasiSection.jsx'
import OrmaLogo from '../../components/OrmaLogo.jsx'
import Footer from '../../components/Footer.jsx'
import { getUniversitasAktif } from '../../api/orgApi.js'
import { registerHmjUkm } from '../../api/register.js'
import { simpanStatusAwal } from '../../utils/statusAwal.js'
import {
  isNonEmpty,
  requiredError,
  validateDocumentFile,
  validatePhotoFile,
  validateRequiredFields,
  validateTahunBerdiri,
  validateMaxLength,
} from '../../validation/rules.js'
import '../../styles/register-hmj-ukm.css'

const initialValues = {
  universitas: '',
  jenisOrganisasi: '',
  namaOrganisasi: '',
  teleponOrganisasi: '',
  namaPj: '',
  nim: '',
  foto: null,
  whatsapp: '',
  tahunBerdiri: '',
  namaRestoranFavorit: '',
  username: '',
  password: '',
  skOrganisasi: null,
  skKepengurusan: null,
}

const textFields = [
  { name: 'namaOrganisasi', label: 'Nama organisasi' },
  { name: 'teleponOrganisasi', label: 'Nomor telepon organisasi' },
  { name: 'namaPj', label: 'Nama penanggung jawab' },
  { name: 'nim', label: 'NIM' },
  { name: 'whatsapp', label: 'Nomor WhatsApp' },
  { name: 'tahunBerdiri', label: 'Tahun berdiri organisasi' },
  { name: 'namaRestoranFavorit', label: 'Nama restoran favorit' },
  { name: 'username', label: 'Username' },
  { name: 'password', label: 'Password' },
]

const jenisOptions = [
  { value: 'hmj', label: 'HMJ (Himpunan Mahasiswa Jurusan)' },
  { value: 'ukm', label: 'UKM (Unit Kegiatan Mahasiswa)' },
]

function UploadField({ id, name, accept, onChange, fileName, error, kind, children }) {
  return (
    <div className={`rhmj-upload-field ${error ? 'has-error' : ''}`}>
      <label className={`rhmj-upload rhmj-upload--${kind}`} htmlFor={id}>
        <input
          id={id}
          name={name}
          type="file"
          accept={accept}
          onChange={onChange}
          required
          className="rhmj-upload__input"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {children}
        {fileName && <span className="rhmj-upload__filename" title={fileName}>{fileName}</span>}
      </label>
      {error && (
        <p className="form-field__error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function Header() {
  return (
    <header className="rhmj-header">
      <OrmaLogo to="/" className="rhmj-brand rhmj-logo" />
      <nav className="rhmj-nav" aria-label="Navigasi utama">
        <span className="rhmj-nav__active">Pendaftaran</span>
      </nav>
      <div className="rhmj-header__actions">
        <div className="rhmj-login-group">
          <Link className="rhmj-login" to="/login">Masuk</Link>
          <span className="rhmj-login-note">Sudah punya akun?</span>
        </div>
        <span className="rhmj-profile" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="3" />
            <path d="M5.5 19c.8-3.1 3.2-5 6.5-5s5.7 1.9 6.5 5" />
          </svg>
        </span>
      </div>
    </header>
  )
}

function RegisterHmjUkmPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [setujuKetentuan, setSetujuKetentuan] = useState(false)
  const [modalKetentuanOpen, setModalKetentuanOpen] = useState(false)
  const [universitasOptions, setUniversitasOptions] = useState([])
  const [universitasLoading, setUniversitasLoading] = useState(true)

  useEffect(() => {
    let active = true
    getUniversitasAktif().then((items) => {
      if (!active) return
      setUniversitasOptions(items)
      setUniversitasLoading(false)
    }).catch(() => {
      if (!active) return
      setUniversitasOptions([])
      setUniversitasLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  const handleFileChange = (name) => (event) => {
    const file = event.target.files?.[0] ?? null
    setValues((prev) => ({ ...prev, [name]: file }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitError('')
    const nextErrors = {
      ...validateRequiredFields(
        textFields.map((field) => ({
          name: field.name,
          label: field.label,
          value: values[field.name],
        })),
      ),
    }
    if (!isNonEmpty(values.universitas)) {
      nextErrors.universitas = requiredError('Universitas/Instansi')
    }
    if (!isNonEmpty(values.jenisOrganisasi)) {
      nextErrors.jenisOrganisasi = requiredError('Jenis organisasi')
    }
    const fotoError = validatePhotoFile(values.foto)
    if (fotoError) nextErrors.foto = fotoError
    const skOrganisasiError = validateDocumentFile(values.skOrganisasi, 'SK Organisasi')
    if (skOrganisasiError) nextErrors.skOrganisasi = skOrganisasiError
    const skKepengurusanError = validateDocumentFile(values.skKepengurusan, 'SK Kepengurusan')
    if (skKepengurusanError) nextErrors.skKepengurusan = skKepengurusanError
    setErrors(nextErrors)
    const extraErrors = {}
    if (!nextErrors.tahunBerdiri) {
      const tahunError = validateTahunBerdiri(values.tahunBerdiri, 'Tahun berdiri organisasi')
      if (tahunError) extraErrors.tahunBerdiri = tahunError
    }
    if (!nextErrors.namaRestoranFavorit) {
      const restoranError = validateMaxLength(values.namaRestoranFavorit, 100, 'Nama restoran favorit')
      if (restoranError) extraErrors.namaRestoranFavorit = restoranError
    }
    if (Object.keys(extraErrors).length > 0) {
      Object.assign(nextErrors, extraErrors)
      setErrors({ ...nextErrors })
    }
    if (Object.keys(nextErrors).length > 0) {
      return
    }
    if (!setujuKetentuan) {
      setErrors({ setuju_ketentuan: 'Anda harus menyetujui Ketentuan Penggunaan terlebih dahulu.' })
      return
    }
    const formData = new FormData()
    const fields = {
      id_universitas: values.universitas,
      jenis_organisasi: values.jenisOrganisasi,
      nama_organisasi: values.namaOrganisasi,
      nomor_telepon_organisasi: values.teleponOrganisasi,
      nama: values.namaPj,
      nim: values.nim,
      nomor_whatsapp: values.whatsapp,
      tahun_berdiri: values.tahunBerdiri,
      nama_restoran_favorit: values.namaRestoranFavorit,
      username: values.username,
      password: values.password,
      setuju_ketentuan: setujuKetentuan ? '1' : '',
      foto_ktm: values.foto,
      sk_organisasi: values.skOrganisasi,
      sk_kepengurusan: values.skKepengurusan,
    }
    Object.entries(fields).forEach(([name, value]) => formData.append(name, value))
    try {
      await registerHmjUkm(formData)
      simpanStatusAwal({ jenisPendaftar: 'organisasi', jenisOrganisasi: values.jenisOrganisasi, namaPendaftar: values.namaOrganisasi })
      navigate('/status-registrasi', { replace: true })
    } catch (error) {
      const apiErrors = error.response?.data?.errors ?? {}
      const mappedErrors = Object.fromEntries(Object.entries(apiErrors).map(([name, messages]) => [
        { id_universitas: 'universitas', jenis_organisasi: 'jenisOrganisasi', nama_organisasi: 'namaOrganisasi', nomor_telepon_organisasi: 'teleponOrganisasi', nama: 'namaPj', nomor_whatsapp: 'whatsapp', tahun_berdiri: 'tahunBerdiri', nama_restoran_favorit: 'namaRestoranFavorit', foto_ktm: 'foto', sk_organisasi: 'skOrganisasi', sk_kepengurusan: 'skKepengurusan' }[name] ?? name,
        messages[0],
      ]))
      setErrors(mappedErrors)
      // Tanpa rincian per kolom (mis. 429 atau server mati) pesan tetap harus tampil.
      if (!error.response?.data?.errors) {
        const code = error.response?.status
        setSubmitError((code >= 400 && code < 500 && error.response.data?.message) || 'Registrasi gagal. Periksa kembali data yang dimasukkan.')
      }
    }
  }

  const universitasPlaceholder = universitasLoading ? 'Memuat daftar universitas…' : 'Pilih universitas/instansi'

  return (
    <div className="rhmj-page">
      <Header />
      <main className="rhmj-main">
        <article className="rhmj-card">
          <div className="rhmj-eyebrow"><span aria-hidden="true" />FORMULIR RESMI</div>
          <h1>Formulir registrasi HMJ/UKM</h1>
          <p className="rhmj-subtitle">Dilakukan oleh penanggung jawab HMJ/UKM</p>
          <form className="auth-form rhmj-form" onSubmit={handleSubmit} noValidate>
            <section className="rhmj-section">
              <h2>Pilih universitas/instansi</h2>
              <SelectInput id="universitas" name="universitas" label="Universitas/Instansi" value={values.universitas} onChange={handleChange} options={universitasOptions} placeholder={universitasPlaceholder} required hint="Hanya universitas yang BEM-nya sudah terdaftar dan terverifikasi yang tersedia" disabled={universitasLoading || universitasOptions.length === 0} error={errors.universitas} />
            </section>
            <hr />
            <section className="rhmj-section">
              <h2>Data organisasi</h2>
              <RadioGroup name="jenisOrganisasi" legend="Jenis" value={values.jenisOrganisasi} onChange={handleChange} options={jenisOptions} required error={errors.jenisOrganisasi} />
              <TextInput id="namaOrganisasi" name="namaOrganisasi" label="Nama organisasi" placeholder="Contoh: HMJ Teknik Informatika atau UKM Tapak Suci" value={values.namaOrganisasi} onChange={handleChange} required error={errors.namaOrganisasi} />
              <TextInput id="teleponOrganisasi" name="teleponOrganisasi" label="Nomor telepon organisasi" type="tel" placeholder="Contoh: 081234567890" value={values.teleponOrganisasi} onChange={handleChange} required error={errors.teleponOrganisasi} />
            </section>
            <hr />
            <section className="rhmj-section">
              <h2>Data penanggung jawab</h2>
              <TextInput id="namaPj" name="namaPj" label="Nama penanggung jawab" placeholder="Nama lengkap" value={values.namaPj} onChange={handleChange} required error={errors.namaPj} />
              <TextInput id="nim" name="nim" label="NIM" placeholder="Nomor Induk Mahasiswa" value={values.nim} onChange={handleChange} required error={errors.nim} />
              <UploadField id="foto" name="foto" accept="image/jpeg" onChange={handleFileChange('foto')} required error={errors.foto} fileName={values.foto?.name} kind="photo">
                <span className="rhmj-upload__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7.5 18.5h8.75a4.25 4.25 0 0 0 .54-8.47A5.5 5.5 0 0 0 6.1 8.9 3.75 3.75 0 0 0 7.5 18.5Z" />
                    <path d="M12 16V10.5m0 0-2.25 2.25M12 10.5l2.25 2.25" />
                  </svg>
                </span>
                <strong>Unggah foto selfie memegang KTM</strong>
                <small>Format file: JPG/JPEG, maksimal 1 MB</small>
              </UploadField>
              <TextInput id="whatsapp" name="whatsapp" label="Nomor WhatsApp" type="tel" placeholder="Contoh: 0812xxxxxxxx" value={values.whatsapp} onChange={handleChange} required error={errors.whatsapp} />
              <TextInput id="tahunBerdiri" name="tahunBerdiri" label="Tahun berdiri organisasi" placeholder="Contoh: 2015" value={values.tahunBerdiri} onChange={handleChange} required error={errors.tahunBerdiri} />
              <TextInput id="namaRestoranFavorit" name="namaRestoranFavorit" label="Nama restoran favorit" placeholder="Nama restoran favorit Anda" value={values.namaRestoranFavorit} onChange={handleChange} required error={errors.namaRestoranFavorit} />
              <TextInput id="username" name="username" label="Username" placeholder="Buat username akun" value={values.username} onChange={handleChange} required autoComplete="username" error={errors.username} />
              <PasswordInput id="password" name="password" label="Password" placeholder="Buat kata sandi aman" value={values.password} onChange={handleChange} required autoComplete="new-password" error={errors.password} />
            </section>
            <hr />
            <section className="rhmj-section">
              <h2>Unggah SK</h2>
              <div className="rhmj-doc-grid">
                <UploadField id="skOrganisasi" name="skOrganisasi" accept="application/pdf" onChange={handleFileChange('skOrganisasi')} required error={errors.skOrganisasi} fileName={values.skOrganisasi?.name} kind="document">
                  <span className="rhmj-upload__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6.5 3.75h7l4 4v12.5H6.5z" />
                      <path d="M13.5 3.75v4h4M12 16.5v-5m0 0-2 2m2-2 2 2" />
                    </svg>
                  </span><strong>SK Organisasi</strong><small>PDF, maksimal 2 MB</small>
                </UploadField>
                <UploadField id="skKepengurusan" name="skKepengurusan" accept="application/pdf" onChange={handleFileChange('skKepengurusan')} required error={errors.skKepengurusan} fileName={values.skKepengurusan?.name} kind="document">
                  <span className="rhmj-upload__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6.5 3.75h7l4 4v12.5H6.5z" />
                      <path d="M13.5 3.75v4h4M12 16.5v-5m0 0-2 2m2-2 2 2" />
                    </svg>
                  </span><strong>SK Kepengurusan saat ini</strong><small>PDF, maksimal 2 MB</small>
                </UploadField>
              </div>
            </section>
            {submitError && <FormMessage variant="error">{submitError}</FormMessage>}
            <KetentuanRegistrasiSection
              agreed={setujuKetentuan}
              error={errors.setuju_ketentuan}
              onOpen={() => setModalKetentuanOpen(true)}
            />
            <div className="form-actions"><SubmitButton disabled={!setujuKetentuan}>Kirim registrasi <span aria-hidden="true">→</span></SubmitButton></div>
            <p className="rhmj-note">Data kamu akan diperiksa oleh BEM induk.</p>
          </form>
        </article>
      </main>
      <Footer variant="full" />
      <KetentuanRegistrasiModal
        open={modalKetentuanOpen}
        agreed={setujuKetentuan}
        onAgreedChange={(next) => {
          setSetujuKetentuan(next)
          setErrors((prev) => ({ ...prev, setuju_ketentuan: undefined }))
        }}
        onClose={() => setModalKetentuanOpen(false)}
      />
    </div>
  )
}

export default RegisterHmjUkmPage
