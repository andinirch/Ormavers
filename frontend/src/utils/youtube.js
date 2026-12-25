export function isValidYouTubeUrl(url) {
  if (!url || !String(url).trim()) return true
  return /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\/)[A-Za-z0-9_-]{6,}/i.test(String(url).trim())
}
