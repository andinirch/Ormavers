/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { getNotifications, getUnreadNotificationCount, markAllNotificationsRead, markNotificationRead } from '../../api/notifications.js'
import { getIncomingInvitations } from '../../api/eventInvitation.js'

const POLL_INTERVAL_MS = 12000
const MAX_POPUPS = 3

const titles = {
  ajakan: 'Ajakan kolaborasi baru',
  undangan: 'Undangan event',
  jawaban: 'Jawaban undangan',
  perubahan_event: 'Event diperbarui',
  penghapusan_event: 'Event dihapus',
  pengingat_event: 'Pengingat event H-7',
}
const icons = {
  ajakan: 'users',
  undangan: 'mail',
  jawaban: 'check-circle',
  perubahan_event: 'calendar',
  penghapusan_event: 'trash',
  pengingat_event: 'clock',
}

function relativeTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (seconds < 60) return `${seconds || 1} detik lalu`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} menit lalu`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} jam lalu`
  return `${Math.floor(hours / 24)} hari lalu`
}

function group(value) {
  const date = new Date(value)
  return date.toDateString() === new Date().toDateString() ? 'today' : 'earlier'
}

function resolveTargetUrl(item) {
  const target = item.target_url || ''
  if (target.startsWith('/events/')) return target.replace('/events/', '/jelajah-event/')
  if (target === '/organisasi/event' || target.startsWith('/organisasi/event/')) return '/verifikasi/kelola-event'
  if (target.startsWith('/organisasi/ajakan-masuk')) return '/verifikasi/kelola-event'
  return target
}

function extractOrgNameFromMessage(pesan = '') {
  const match = String(pesan).match(/Organisasi\s+(.+?)\s+mengajak/i)
  if (match?.[1]) return match[1].trim()
  const rejectedMatch = String(pesan).match(/^(.+?)\s+(?:menolak|menerima)\s+/i)
  if (rejectedMatch?.[1]) return rejectedMatch[1].trim()
  return ''
}

function normalize(item) {
  return {
    id: item.id ?? item.id_notifikasi,
    jenis: item.jenis,
    idAjakan: item.id_ajakan ?? item.ajakan?.id ?? null,
    icon: icons[item.jenis] || 'bell',
    title: titles[item.jenis] || 'Pembaruan event',
    text: item.pesan || '',
    eventTitle: item.event?.judul || '',
    time: relativeTime(item.dibuat_pada),
    read: Boolean(item.sudah_baca),
    group: group(item.dibuat_pada),
    targetUrl: resolveTargetUrl(item),
  }
}

export function pushFloatingPopup(detail) {
  window.dispatchEvent(new CustomEvent('ormavers:push-popup', { detail }))
}

export default function useNotifications() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, roles } = useAuth()
  const [items, setItems] = useState([])
  const [unreadFromApi, setUnreadFromApi] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [popups, setPopups] = useState([])

  const seenIdsRef = useRef(null)
  const loadingRef = useRef(false)

  const roleNames = roles.map((role) => (typeof role === 'string' ? role : role?.name)).filter(Boolean)
  const organizationRole = user?.peran === 'akun_organisasi' || roleNames.includes('akun_bem') || roleNames.includes('akun_hmj_ukm')
  const supported = organizationRole && (pathname.startsWith('/verifikasi') || pathname.startsWith('/jelajah-event')) && !pathname.includes('/administrator') && !pathname.includes('/admin')

  const enqueuePopup = useCallback((popupItem) => {
    setPopups((current) => {
      const popupId = popupItem.popupId || `notif-${popupItem.id || Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      if (current.some((entry) => entry.popupId === popupId)) return current
      const next = [{ ...popupItem, popupId }, ...current]
      return next.slice(0, MAX_POPUPS)
    })
  }, [])

  const dismissPopup = useCallback((popupId) => {
    setPopups((current) => current.filter((item) => item.popupId !== popupId))
  }, [])

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!supported) {
      setItems([])
      setUnreadFromApi(0)
      setError('')
      seenIdsRef.current = null
      return
    }
    if (loadingRef.current) return
    loadingRef.current = true
    if (!silent) setLoading(true)
    setError('')
    try {
      const result = await getNotifications()
      const payload = result?.data || result?.notifikasi || {}
      const list = Array.isArray(payload) ? payload : payload.notifikasi || []
      const normalized = list.map(normalize)
      setItems(normalized)

      try {
        const c = await getUnreadNotificationCount()
        setUnreadFromApi(Number(c?.unread_count ?? c?.data?.unread_count ?? 0) || 0)
      } catch {
        setUnreadFromApi(list.filter((item) => !item.sudah_baca).length)
      }

      if (seenIdsRef.current === null) {
        seenIdsRef.current = new Set(normalized.map((item) => item.id))
      } else {
        const freshUnread = normalized.filter((item) => !item.read && !seenIdsRef.current.has(item.id))
        normalized.forEach((item) => seenIdsRef.current.add(item.id))

        if (freshUnread.length > 0) {
          let incomingMap = new Map()
          const hasInvitationNotif = freshUnread.some((item) => item.jenis === 'ajakan' || item.jenis === 'undangan')
          if (hasInvitationNotif) {
            try {
              const incomingRes = await getIncomingInvitations({ status: 'menunggu' })
              const incomingList = Array.isArray(incomingRes?.data) ? incomingRes.data : []
              incomingMap = new Map(incomingList.map((entry) => [String(entry.id), entry]))
            } catch {
              incomingMap = new Map()
            }
          }

          freshUnread.slice(0, MAX_POPUPS).reverse().forEach((item) => {
            const matched = item.idAjakan ? incomingMap.get(String(item.idAjakan)) : null
            const sender = matched?.organisasi_pengirim
            const orgName = sender?.nama_organisasi || extractOrgNameFromMessage(item.text) || item.title
            const orgType = sender?.jenis_organisasi || ''
            const orgLogo = sender?.logo || ''
            const eventTitle = matched?.event?.judul || item.eventTitle || item.text

            enqueuePopup({
              ...item,
              popupId: `notif-${item.id}`,
              orgName,
              orgType,
              orgLogo,
              eventTitle,
              subtext: item.eventTitle ? item.title : '',
            })
          })
        }
      }
    } catch (requestError) {
      if (!silent) {
        setItems([])
        setUnreadFromApi(0)
        setError(requestError.response?.data?.message || 'Notifikasi gagal dimuat. Periksa endpoint backend.')
      }
    } finally {
      loadingRef.current = false
      if (!silent) setLoading(false)
    }
  }, [supported, enqueuePopup])

  // Muat ulang saat route berubah
  useEffect(() => {
    load()
  }, [load, pathname])

  // Auto-polling 12 detik, pause saat document.hidden, refetch saat kembali aktif
  useEffect(() => {
    if (!supported) return undefined

    let timer = null
    const startPolling = () => {
      clearInterval(timer)
      if (!document.hidden) {
        timer = setInterval(() => {
          if (!document.hidden) load({ silent: true })
        }, POLL_INTERVAL_MS)
      }
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearInterval(timer)
      } else {
        load({ silent: true })
        startPolling()
      }
    }

    const onFocus = () => {
      if (!document.hidden) load({ silent: true })
    }

    const onExternalRefresh = () => load({ silent: true })

    startPolling()
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', onFocus)
    window.addEventListener('ormavers:notifications-refresh', onExternalRefresh)

    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('ormavers:notifications-refresh', onExternalRefresh)
    }
  }, [supported, load])

  // Dengarkan custom event global untuk memunculkan floating popup (mis. penolakan ajakan)
  useEffect(() => {
    const onPushPopup = (event) => {
      if (event.detail) enqueuePopup(event.detail)
    }
    window.addEventListener('ormavers:push-popup', onPushPopup)
    return () => window.removeEventListener('ormavers:push-popup', onPushPopup)
  }, [enqueuePopup])

  const markRead = async (item) => {
    if (!item.read && item.id) {
      setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry)))
      setUnreadFromApi((count) => Math.max(0, count - 1))
      try {
        await markNotificationRead(item.id)
      } catch {
        load({ silent: true })
      }
    }
    if (item.targetUrl) navigate(item.targetUrl)
  }

  const markAllRead = async () => {
    setItems((current) => current.map((item) => ({ ...item, read: true })))
    setUnreadFromApi(0)
    try {
      await markAllNotificationsRead()
    } catch {
      load({ silent: true })
    }
  }

  return {
    items,
    unread: unreadFromApi,
    loading,
    error,
    popups,
    dismissPopup,
    markRead,
    markAllRead,
    refresh: load,
  }
}
