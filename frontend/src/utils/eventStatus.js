// Helper status event yang dihitung dari wall-clock Asia/Jakarta (WIB).
//
// String datetime dari API bisa berbentuk "YYYY-MM-DD HH:mm:ss" (naive, WIB)
// atau ISO ("YYYY-MM-DDTHH:mm:ss.000000Z"). String naive diperlakukan sebagai
// WIB, sedangkan ISO dengan suffix "Z"/offset dikonversi ke WIB lebih dulu,
// supaya jam tidak bergeser 7 jam karena konversi UTC browser.

const DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/
const TIME_PATTERN = /^(\d{2}):(\d{2})/
const TIMEZONE_SUFFIX_PATTERN = /(?:Z|[+-]\d{2}:?\d{2})$/i
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000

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

function hasTimezoneSuffix(value) {
  return TIMEZONE_SUFFIX_PATTERN.test(String(value ?? '').trim())
}

// Konversi instant (UTC/offset) menjadi komponen wall-clock Asia/Jakarta (WIB, UTC+7).
function wibWallClockParts(instant) {
  const shifted = new Date(instant.getTime() + WIB_OFFSET_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
  }
}

// Mengembalikan Date yang komponen lokalnya merepresentasikan wall-clock WIB.
// String naive ("YYYY-MM-DD HH:mm:ss") dianggap WIB; string ISO dengan suffix
// "Z"/offset dikonversi dulu ke WIB agar tidak bergeser 7 jam.
export function parseLocalDateTime(value) {
  if (!value) return null
  const raw = String(value).trim()

  if (hasTimezoneSuffix(raw)) {
    const instant = new Date(raw)
    if (Number.isNaN(instant.getTime())) return null
    const wib = wibWallClockParts(instant)
    return new Date(wib.year, wib.month - 1, wib.day, wib.hour, wib.minute, wib.second, 0)
  }

  const parts = parseParts(raw)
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

// Waktu "sekarang" dalam wall-clock WIB agar perbandingan status konsisten.
export function nowWib(date = new Date()) {
  const wib = wibWallClockParts(date)
  return new Date(wib.year, wib.month - 1, wib.day, wib.hour, wib.minute, wib.second, 0)
}

// Batas akhir acara: tanggal_event + end_time, atau akhir hari bila end_time kosong.
export function getEventEnd(event) {
  const parsed = parseLocalDateTime(event?.tanggal_event ?? event?.tanggalEvent)
  if (!parsed) return null

  const endValue = event?.end_time ?? event?.endTime
  const match = TIME_PATTERN.exec(String(endValue ?? '').trim())
  const hour = match ? Number(match[1]) : 23
  const minute = match ? Number(match[2]) : 59
  const second = 59

  const date = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
    hour,
    minute,
    second,
    0,
  )
  return Number.isNaN(date.getTime()) ? null : date
}

// Waktu pelaksanaan dimulai pada tanggal_event + start_time. Tanpa jam mulai, ikut batas akhir acara seperti di BE.
export function hasEventStarted(event, now = nowWib()) {
  const parsed = parseLocalDateTime(event?.tanggal_event ?? event?.tanggalEvent)
  if (!parsed) return false

  const match = TIME_PATTERN.exec(String(event?.start_time ?? event?.startTime ?? '').trim())
  if (!match) return now.getTime() > getEventEnd(event).getTime()

  const start = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
    Number(match[1]),
    Number(match[2]),
  )
  return now.getTime() >= start.getTime()
}

// Sama dengan Event::isTerkunciModerasi di BE; kalimat pesannya disalin dari EventService.
const MODERATION_LOCK = {
  disuspend: {
    label: 'Disuspend',
    editMessage: 'Event sedang disuspend dan tidak dapat diubah',
  },
  disembunyikan: {
    label: 'Disembunyikan',
    editMessage: 'Event telah disembunyikan karena pelanggaran dan tidak dapat diubah',
  },
}

export function getModerationLock(event) {
  return MODERATION_LOCK[event?.status_moderasi ?? event?.statusModerasi] ?? null
}

export function resolveEventStatus(event, now = nowWib()) {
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
