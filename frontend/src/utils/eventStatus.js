// Helper status event yang dihitung dari waktu lokal perangkat (WIB).
//
// String datetime dari API bisa berbentuk "YYYY-MM-DD HH:mm:ss" atau ISO
// ("YYYY-MM-DDTHH:mm:ss.000000Z"). Komponen tanggal/jam sengaja dibaca
// langsung dan dibangun sebagai Date lokal, bukan di-parse sebagai UTC,
// supaya jam tidak bergeser 7 jam karena suffix "Z"/offset.

const DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/
const TIME_PATTERN = /^(\d{2}):(\d{2})/

export const EVENT_STATUS = {
  selesai: { key: 'selesai', label: 'Selesai', className: 'is-done' },
  belum: { key: 'belum', label: 'Belum Dibuka', className: 'is-soon' },
  ditutup: { key: 'ditutup', label: 'Ditutup', className: 'is-closed' },
  dibuka: { key: 'dibuka', label: 'Dibuka', className: 'is-open' },
}

function parseParts(value) {
  if (!value) return null
  const match = DATE_TIME_PATTERN.exec(String(value).trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!year || !month || !day) return null
  return {
    year,
    month,
    day,
    hour: match[4] != null ? Number(match[4]) : 0,
    minute: match[5] != null ? Number(match[5]) : 0,
    second: match[6] != null ? Number(match[6]) : 0,
  }
}

// Mengembalikan Date lokal dari komponen datetime API.
export function parseLocalDateTime(value) {
  const parts = parseParts(value)
  if (!parts) return null
  const date = new Date(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    0,
  )
  return Number.isNaN(date.getTime()) ? null : date
}

// Batas akhir acara: tanggal_event + end_time, atau akhir hari bila end_time kosong.
export function getEventEnd(event) {
  const parts = parseParts(event?.tanggal_event ?? event?.tanggalEvent)
  if (!parts) return null

  const endValue = event?.end_time ?? event?.endTime
  const match = TIME_PATTERN.exec(String(endValue ?? '').trim())
  const hour = match ? Number(match[1]) : 23
  const minute = match ? Number(match[2]) : 59
  const second = 59

  const date = new Date(parts.year, parts.month - 1, parts.day, hour, minute, second, 0)
  return Number.isNaN(date.getTime()) ? null : date
}

export function resolveEventStatus(event, now = new Date()) {
  const eventEnd = getEventEnd(event)
  if (eventEnd && now.getTime() > eventEnd.getTime()) return EVENT_STATUS.selesai

  const periodeMulai = parseLocalDateTime(event?.periode_mulai ?? event?.periodeMulai)
  const periodeSelesai = parseLocalDateTime(event?.periode_selesai ?? event?.periodeSelesai)

  if (periodeMulai && now.getTime() < periodeMulai.getTime()) return EVENT_STATUS.belum
  if (periodeSelesai && now.getTime() > periodeSelesai.getTime()) return EVENT_STATUS.ditutup
  if (periodeMulai || periodeSelesai) return EVENT_STATUS.dibuka

  // Fallback bila event tidak memiliki periode pendaftaran.
  const apiStatus = String(event?.status_pendaftaran ?? event?.statusPendaftaran ?? '').trim()
  if (apiStatus === EVENT_STATUS.ditutup.label) return EVENT_STATUS.ditutup
  if (apiStatus === EVENT_STATUS.belum.label) return EVENT_STATUS.belum
  return EVENT_STATUS.dibuka
}
