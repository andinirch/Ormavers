import api, { responseData } from './api.js'

const BASE = '/auth/lupa-password'

// Token sementara dari tahap verifikasi (berlaku 10 menit, sekali pakai).
// Disimpan di memori saja, tidak di localStorage.
let resetToken = null

function toError(error, fallback) {
  const status = error?.response?.status
  if (status === 429) {
    return new Error('Terlalu banyak percobaan. Coba lagi dalam satu menit.')
  }
  const data = error?.response?.data
  const firstFieldError = data?.errors ? Object.values(data.errors)?.[0]?.[0] : null
  const message = data?.message
  if (message && message !== 'Data tidak valid') return new Error(message)
  if (firstFieldError) return new Error(firstFieldError)
  if (!error?.response) return new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda.')
  return new Error(message || fallback)
}

export async function identifyForgotPasswordAccount(username) {
  try {
    const res = await api
      .post(`${BASE}/cek-username`, { username: String(username).trim() })
      .then(responseData)
    const data = res?.data ?? {}
    return {
      username: data.username ?? username,
      // BE: 'anggota' | 'akun_organisasi'  ->  halaman: 'anggota' | 'organisasi'
      role: data.peran === 'anggota' ? 'anggota' : 'organisasi',
    }
  } catch (error) {
    throw toError(error, 'Username tidak dapat diperiksa.')
  }
}

export async function verifyForgotPasswordIdentity(payload) {
  const isAnggota = payload.role === 'anggota'
  const endpoint = isAnggota ? 'verifikasi-anggota' : 'verifikasi-organisasi'
  const body = isAnggota
    ? {
        username: payload.username,
        nim: payload.nim,
        nama_ibu_kandung: payload.namaIbuKandung,
        nama_restoran_favorit: payload.namaRestoranFavorit,
      }
    : {
        username: payload.username,
        nim: payload.nimPj,
        tahun_berdiri: payload.tahunBerdiri,
        nama_restoran_favorit: payload.namaRestoranFavorit,
      }

  try {
    const res = await api.post(`${BASE}/${endpoint}`, body).then(responseData)
    resetToken = res?.data?.reset_token ?? null
    return { verified: true, expiresIn: res?.data?.expires_in ?? null }
  } catch (error) {
    resetToken = null
    throw toError(error, 'Data verifikasi tidak sesuai.')
  }
}

export async function resetForgotPassword({ password }) {
  if (!resetToken) {
    throw new Error('Sesi reset password tidak valid atau sudah kedaluwarsa. Silakan ulangi verifikasi.')
  }

  try {
    const res = await api
      .post(`${BASE}/reset`, {
        reset_token: resetToken,
        password_baru: password,
        konfirmasi_password: password,
      })
      .then(responseData)
    resetToken = null
    return { success: true, message: res?.message ?? 'Password berhasil diperbarui.' }
  } catch (error) {
    if (error?.response?.status === 422) resetToken = null
    throw toError(error, 'Password gagal diperbarui.')
  }
}
