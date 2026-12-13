import { assetUrl } from '../api/api.js'

export function eventPoster(event) {
  const poster = event.poster_utama || event.poster
  const raw = typeof poster === 'string' ? poster : poster?.url || poster?.path_file || ''
  if (!raw) return ''
  if (/^https?:/i.test(raw)) return assetUrl(raw)
  return assetUrl(String(raw).startsWith('/storage/') ? raw : `/storage/${String(raw).replace(/^\/+/, '')}`)
}

export function eventStatusLabel(status) {
  return status.key === 'dibuka' ? 'Pendaftaran Dibuka' : status.label
}
