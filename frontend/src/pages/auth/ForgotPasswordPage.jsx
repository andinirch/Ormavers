import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Swal from 'sweetalert2'
import TextInput from '../../components/form/TextInput.jsx'
import PasswordInput from '../../components/form/PasswordInput.jsx'
import SubmitButton from '../../components/form/SubmitButton.jsx'
import FormMessage from '../../components/form/FormMessage.jsx'
import { isNonEmpty, requiredError } from '../../validation/rules.js'
import {
  identifyForgotPasswordAccount,
  resetForgotPassword,
  verifyForgotPasswordIdentity,
} from '../../api/forgotPassword.js'
import '../../styles/forgot-password.css'

const INITIAL_VALUES = {
  username: '',
  nim: '',
  namaIbuKandung: '',
  namaRestoranFavorit: '',
  nimPj: '',
  tahunBerdiri: '',
  passwordBaru: '',
  konfirmasiPassword: '',
}

const STEP_LABELS = [
  { number: 1, label: 'Identifikasi' },
  { number: 2, label: 'Verifikasi Identitas' },
  { number: 3, label: 'Password Baru' },
]

function validatePassword(value) {
  if (!isNonEmpty(value)) return requiredError('Password Baru')
  if (value.length < 8) return 'Password minimal 8 karakter.'
  if (!/[a-zA-Z]/.test(value) || !/\d/.test(value)) {
    return 'Password harus mengandung huruf dan angka.'
  }
  return null
}

function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [values, setValues] = useState(INITIAL_VALUES)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [role, setRole] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((previous) => ({ ...previous, [name]: value }))
    setErrors((previous) => ({ ...previous, [name]: undefined }))
    setMessage('')
  }

  const handleStepOne = async (event) => {
    event.preventDefault()
    setMessage('')

    if (!isNonEmpty(values.username)) {
      setErrors({ username: requiredError('Username') })
      return
    }

    setErrors({})
    setLoading(true)
    try {
      const result = await identifyForgotPasswordAccount(values.username)
      setRole(result?.role ?? null)
      setStep(2)
    } catch (error) {
      setMessage(error?.message ?? 'Username tidak dapat diperiksa.')
    } finally {
      setLoading(false)
    }
  }

  const handleStepTwo = async (event) => {
    event.preventDefault()
    setMessage('')

    const identityFields = role === 'anggota'
      ? [
          { name: 'nim', label: 'NIM' },
          { name: 'namaIbuKandung', label: 'Nama Ibu Kandung' },
          { name: 'namaRestoranFavorit', label: 'Nama Restoran Favorit' },
        ]
      : [
          { name: 'nimPj', label: 'NIM PJ' },
          { name: 'tahunBerdiri', label: 'Tahun Berdiri' },
          { name: 'namaRestoranFavorit', label: 'Nama Restoran Favorit' },
        ]

    const nextErrors = {}
    identityFields.forEach((field) => {
      if (!isNonEmpty(values[field.name])) {
        nextErrors[field.name] = requiredError(field.label)
      }
    })
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) return

    const payload = role === 'anggota'
      ? {
          username: values.username,
          role,
          nim: values.nim,
          namaIbuKandung: values.namaIbuKandung,
          namaRestoranFavorit: values.namaRestoranFavorit,
        }
      : {
          username: values.username,
          role,
          nimPj: values.nimPj,
          tahunBerdiri: values.tahunBerdiri,
          namaRestoranFavorit: values.namaRestoranFavorit,
        }

    setLoading(true)
    try {
      await verifyForgotPasswordIdentity(payload)
      setStep(3)
    } catch (error) {
      setMessage(error?.message ?? 'Data verifikasi tidak sesuai.')
    } finally {
      setLoading(false)
    }
  }

  const handleStepThree = async (event) => {
    event.preventDefault()
    setMessage('')

    const nextErrors = {}
    const passwordError = validatePassword(values.passwordBaru)
    if (passwordError) nextErrors.passwordBaru = passwordError

    if (!isNonEmpty(values.konfirmasiPassword)) {
      nextErrors.konfirmasiPassword = requiredError('Konfirmasi Password')
    } else if (values.passwordBaru !== values.konfirmasiPassword) {
      nextErrors.konfirmasiPassword = 'Konfirmasi password tidak sama dengan password baru.'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setLoading(true)
    try {
      const result = await resetForgotPassword({
        username: values.username,
        password: values.passwordBaru,
      })
      await Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: result?.message ?? 'Password berhasil diperbarui.',
        confirmButtonColor: '#2563eb',
      })
      navigate('/login', { replace: true })
    } catch (error) {
      setMessage(error?.message ?? 'Password gagal diperbarui.')
    } finally {
      setLoading(false)
    }
  }

  const backToIdentification = () => {
    setErrors({})
    setMessage('')
    setRole(null)
    setValues((previous) => ({ ...previous, nim: '', namaIbuKandung: '', namaRestoranFavorit: '', nimPj: '', tahunBerdiri: '' }))
    setStep(1)
  }

  return (
    <main className="forgot-password-page">
      <section className="forgot-password-card" aria-labelledby="forgot-password-title">
        <p className="forgot-password-eyebrow">PEMULIHAN AKUN</p>
        <h1 id="forgot-password-title">Lupa Password</h1>
        <p className="forgot-password-subtitle">
          Ikuti langkah verifikasi untuk membuat password baru.
        </p>

        <ol className="forgot-password-steps" aria-label="Tahap pemulihan password">
          {STEP_LABELS.map((item) => {
            const isCurrent = step === item.number
            const isComplete = step > item.number
            return (
              <li
                key={item.number}
                className={`forgot-password-step${isCurrent ? ' is-current' : ''}${isComplete ? ' is-complete' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span className="forgot-password-step__number">{item.number}</span>
                <span className="forgot-password-step__label">{item.label}</span>
              </li>
            )
          })}
        </ol>

        {step === 1 && (
          <form className="auth-form forgot-password-form" onSubmit={handleStepOne} noValidate>
            <TextInput
              id="username"
              name="username"
              label="Username"
              placeholder="Masukkan username"
              value={values.username}
              onChange={handleChange}
              required
              autoComplete="username"
              error={errors.username}
            />
            {message && <FormMessage variant="error">{message}</FormMessage>}
            <div className="form-actions">
              <SubmitButton loading={loading} loadingText="Memeriksa username…">
                Lanjutkan
              </SubmitButton>
            </div>
          </form>
        )}

        {step === 2 && (
          <form className="auth-form forgot-password-form forgot-password-form--next" onSubmit={handleStepTwo} noValidate>
            <div className="forgot-password-role">
              Akun terdaftar sebagai <strong>{role === 'anggota' ? 'Anggota' : 'Organisasi'}</strong>.
            </div>

            {role === 'anggota' ? (
              <>
                <TextInput
                  id="nim"
                  name="nim"
                  label="NIM"
                  placeholder="Masukkan NIM"
                  value={values.nim}
                  onChange={handleChange}
                  required
                  error={errors.nim}
                />
                <TextInput
                  id="namaIbuKandung"
                  name="namaIbuKandung"
                  label="Nama Ibu Kandung"
                  placeholder="Masukkan nama ibu kandung"
                  value={values.namaIbuKandung}
                  onChange={handleChange}
                  required
                  error={errors.namaIbuKandung}
                />
                <TextInput
                  id="namaRestoranFavorit"
                  name="namaRestoranFavorit"
                  label="Nama Restoran Favorit"
                  placeholder="Masukkan nama restoran favorit"
                  value={values.namaRestoranFavorit}
                  onChange={handleChange}
                  required
                  error={errors.namaRestoranFavorit}
                />
              </>
            ) : (
              <>
                <TextInput
                  id="nimPj"
                  name="nimPj"
                  label="NIM PJ"
                  placeholder="Masukkan NIM penanggung jawab"
                  value={values.nimPj}
                  onChange={handleChange}
                  required
                  error={errors.nimPj}
                />
                <TextInput
                  id="tahunBerdiri"
                  name="tahunBerdiri"
                  label="Tahun Berdiri"
                  placeholder="Contoh: 2015"
                  value={values.tahunBerdiri}
                  onChange={handleChange}
                  required
                  error={errors.tahunBerdiri}
                />
                <TextInput
                  id="namaRestoranFavorit"
                  name="namaRestoranFavorit"
                  label="Nama Restoran Favorit"
                  placeholder="Masukkan nama restoran favorit"
                  value={values.namaRestoranFavorit}
                  onChange={handleChange}
                  required
                  error={errors.namaRestoranFavorit}
                />
              </>
            )}

            {message && <FormMessage variant="error">{message}</FormMessage>}
            <div className="forgot-password-actions">
              <button type="button" className="forgot-password-back" onClick={backToIdentification} disabled={loading}>
                Kembali
              </button>
              <SubmitButton loading={loading} loadingText="Memverifikasi data…">
                Lanjutkan
              </SubmitButton>
            </div>
          </form>
        )}

        {step === 3 && (
          <form className="auth-form forgot-password-form forgot-password-form--next" onSubmit={handleStepThree} noValidate>
            <PasswordInput
              id="passwordBaru"
              name="passwordBaru"
              label="Password Baru"
              placeholder="Minimal 8 karakter, huruf dan angka"
              value={values.passwordBaru}
              onChange={handleChange}
              required
              autoComplete="new-password"
              error={errors.passwordBaru}
              hint="Gunakan minimal 8 karakter yang mengandung huruf dan angka."
            />
            <PasswordInput
              id="konfirmasiPassword"
              name="konfirmasiPassword"
              label="Konfirmasi Password"
              placeholder="Ulangi password baru"
              value={values.konfirmasiPassword}
              onChange={handleChange}
              required
              autoComplete="new-password"
              error={errors.konfirmasiPassword}
            />
            {message && <FormMessage variant="error">{message}</FormMessage>}
            <div className="form-actions">
              <SubmitButton loading={loading} loadingText="Menyimpan password…">
                Simpan Password
              </SubmitButton>
            </div>
          </form>
        )}

        <p className="forgot-password-login">
          Ingat passwordnya? <Link to="/login">Kembali ke halaman login</Link>
        </p>
      </section>
    </main>
  )
}

export default ForgotPasswordPage
