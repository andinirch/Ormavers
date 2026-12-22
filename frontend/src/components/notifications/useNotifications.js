/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import api from '../../api/api.js'
import { getNotifications, getUnreadNotificationCount, markAllNotificationsRead, markNotificationRead } from '../../api/notifications.js'
import { getIncomingInvitations } from '../../api/eventInvitation.js'
import { getExploredEvent } from '../../api/eventExploration.js'
import { getEventDetail } from '../../api/eventManagement.js'
import { getOrganizationPortfolio } from '../../api/organizationManagement.js'

const POLL_INTERVAL_MS = 5000
const MAX_POPUPS = 3

const titles = {
  ajakan: 'Ajakan kolaborasi baru',
  undangan: 'Undangan event',
  jawaban: 'Jawaban undangan',
  perubahan_event: 'Event diperbarui',
  penghapusan_event: 'Event dihapus',
  pengingat_event: 'Pengingat event H-7',
  moderasi: 'Moderasi Konten',
}
const icons = {
  ajakan: 'users',
  undangan: 'mail',
  jawaban: 'check-circle',
  perubahan_event: 'calendar',
  penghapusan_event: 'trash',
  pengingat_event: 'clock',
  moderasi: 'shield-alert',
}

export function relativeTime(value) {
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
  if (item.jenis === 'moderasi') {
    const eventId = item.id_event ?? item.event?.id
    const portfolioId = item.id_portofolio ?? item.portofolio?.id_portofolio

    if (eventId) return `/verifikasi/kelola-event/${eventId}`
    if (portfolioId) return '/verifikasi/portofolio-organisasi'
  }

  if (item.jenis === 'jawaban') {
    const eventId = item.id_event ?? item.event?.id

    if (eventId) return `/verifikasi/kelola-event/${eventId}`
  }

  const target = item.target_url || ''
  const targetEventId = target.match(/^\/events\/(\d+)$/)?.[1]
  if (targetEventId) return `/jelajah-event/${targetEventId}`
  if (target === '/organisasi/event' || target.startsWith('/organisasi/event/')) return '/verifikasi/kelola-event'
  if (target.startsWith('/organisasi/ajakan-masuk')) return '/verifikasi/kelola-event'
  // Alamat lain dari server tidak punya route di FE, jadi pengguna tidak dipindahkan.
  return ''
}

function cleanOrgLabel(name = '') {
  return String(name).replace(/^Organisasi\s+/i, '').trim()
}

function extractOrgNameFromMessage(pesan = '') {
  const text = String(pesan).trim()
  const inviteMatch = text.match(/Organisasi\s+(.+?)\s+mengajak/i)
  if (inviteMatch?.[1]) return cleanOrgLabel(inviteMatch[1])
  const answerMatch = text.match(/^(?:Organisasi\s+)?(.+?)\s+(?:menolak|menerima)\s+/i)
  if (answerMatch?.[1]) return cleanOrgLabel(answerMatch[1])
  return ''
}

function pickEmbeddedOrg(item) {
  if (item.jenis === 'jawaban') {
    return (
      item.ajakan?.organisasi_penerima ||
      item.organisasi_penerima ||
      item.pengirim ||
      item.actor_organisasi ||
      item.organisasi ||
      null
    )
  }
  if (item.jenis === 'ajakan' || item.jenis === 'undangan') {
    return (
      item.ajakan?.organisasi_pengirim ||
      item.organisasi_pengirim ||
      item.pengirim ||
      item.actor_organisasi ||
      item.organisasi ||
      item.event?.organisasi ||
      null
    )
  }
  return (
    item.event?.organisasi ||
    item.organisasi_pengirim ||
    item.pengirim ||
    item.organisasi ||
    null
  )
}

function normalize(item) {
  const embeddedOrg = pickEmbeddedOrg(item)
  return {
    id: item.id ?? item.id_notifikasi,
    jenis: item.jenis,
    eventId: item.id_event ?? item.event?.id ?? item.ajakan?.id_event ?? null,
    portfolioId: item.id_portofolio ?? item.portofolio?.id_portofolio ?? null,
    idAjakan: item.id_ajakan ?? item.ajakan?.id ?? null,
    icon: icons[item.jenis] || 'bell',
    title: titles[item.jenis] || 'Pembaruan event',
    text: item.pesan || '',
    eventTitle: item.event?.judul || item.ajakan?.event?.judul || '',
    embeddedOrgName: cleanOrgLabel(embeddedOrg?.nama_organisasi || embeddedOrg?.name || ''),
    embeddedOrgType: embeddedOrg?.jenis_organisasi || '',
    embeddedOrgLogo: embeddedOrg?.logo || embeddedOrg?.logo_url || '',
    time: relativeTime(item.dibuat_pada),
    read: Boolean(item.sudah_baca),
    group: group(item.dibuat_pada),
    targetUrl: resolveTargetUrl(item),
  }
}

function unwrapDetail(result) {
  let value = result

  for (let index = 0; index < 3; index += 1) {
    if (!value || typeof value !== 'object' || !value.data) break
    value = value.data
  }

  return value
}

async function lookupOrgByName(name) {
  const cleaned = cleanOrgLabel(name)
  if (!cleaned) return null
  for (const endpoint of ['/organisasi', '/public/organisasi']) {
    try {
      const res = await api.get(endpoint, { params: { search: cleaned, per_page: 5 } })
      const raw = res?.data?.data?.data || res?.data?.data || res?.data || []
      const list = Array.isArray(raw) ? raw : []
      const exact =
        list.find((org) => cleanOrgLabel(org?.nama_organisasi).toLowerCase() === cleaned.toLowerCase()) ||
        list[0]
      if (exact) return exact
    } catch {
      // Lanjut ke fallback berikutnya
    }
  }
  return null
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
  const orgCacheRef = useRef(new Map())
  const eventOrgCacheRef = useRef(new Map())
  const moderationContentCacheRef = useRef(new Map())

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

      const enriched = await Promise.all(normalized.map(async (item) => {
        if (item.jenis !== 'moderasi') return item
        if (!item.eventId && !item.portfolioId) return item

        const contentType = item.eventId ? 'event' : 'portofolio'
        const contentId = item.eventId || item.portfolioId
        const cacheKey = `${contentType}-${contentId}`

        let content = moderationContentCacheRef.current.get(cacheKey)

        if (content === undefined) {
          try {
            const detail = contentType === 'event'
              ? await getEventDetail(contentId)
              : await getOrganizationPortfolio(contentId)

            content = unwrapDetail(detail)
            moderationContentCacheRef.current.set(cacheKey, content)
          } catch {
            content = null
          }
        }

        const contentTitle = content?.judul || ''
        const contentLabel = contentType === 'event' ? 'Event' : 'Portofolio'
        const contentOrg = content?.organisasi || content?.event?.organisasi || {}

        return {
          ...item,
          contentTitle,
          embeddedOrgName: item.embeddedOrgName || cleanOrgLabel(
            contentOrg.nama_organisasi || contentOrg.name || ''
          ),
          embeddedOrgType: item.embeddedOrgType || contentOrg.jenis_organisasi || '',
          embeddedOrgLogo: item.embeddedOrgLogo || contentOrg.logo || contentOrg.logo_url || '',
          eventTitle: contentTitle || item.eventTitle,
          text: contentTitle
            ? `${contentLabel} "${contentTitle}" disuspend.`
            : item.text,
        }
      }))

      setItems(enriched)

      try {
        const c = await getUnreadNotificationCount()
        setUnreadFromApi(Number(c?.unread_count ?? c?.data?.unread_count ?? 0) || 0)
      } catch {
        setUnreadFromApi(list.filter((item) => !item.sudah_baca).length)
      }

      if (seenIdsRef.current === null) {
        seenIdsRef.current = new Set(enriched.map((item) => item.id))
      } else {
        const freshUnread = enriched.filter((item) => !item.read && !seenIdsRef.current.has(item.id))
        enriched.forEach((item) => seenIdsRef.current.add(item.id))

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

          const batch = freshUnread.slice(0, MAX_POPUPS).reverse()
          for (const item of batch) {
            const matched = item.idAjakan ? incomingMap.get(String(item.idAjakan)) : null
            const sender = matched?.organisasi_pengirim

            let orgName =
              cleanOrgLabel(sender?.nama_organisasi) ||
              item.embeddedOrgName ||
              extractOrgNameFromMessage(item.text)
            let orgType = sender?.jenis_organisasi || item.embeddedOrgType || ''
            let orgLogo = sender?.logo || item.embeddedOrgLogo || ''
            let eventTitle = matched?.event?.judul || item.eventTitle || ''

            // Ambil organisasi penyelenggara dari detail event jika logo belum tersedia (mis. perubahan_event / pengingat_event)
            if (!orgLogo && item.eventId) {
              const evKey = String(item.eventId)
              let evData = eventOrgCacheRef.current.get(evKey)
              if (evData === undefined) {
                try {
                  const evRes = await getExploredEvent(item.eventId)
                  evData = evRes?.data?.data || evRes?.data || null
                } catch {
                  evData = null
                }
                eventOrgCacheRef.current.set(evKey, evData)
              }
              if (evData) {
                if (!eventTitle && evData.judul) eventTitle = evData.judul
                if (evData.organisasi) {
                  if (!orgName) orgName = cleanOrgLabel(evData.organisasi.nama_organisasi)
                  if (!orgType) orgType = evData.organisasi.jenis_organisasi || ''
                  if (!orgLogo) orgLogo = evData.organisasi.logo || ''
                }
              }
            }

            // Ambil logo organisasi dari direktori jika nama organisasi sudah diketahui (mis. jawaban undangan)
            if (!orgLogo && orgName) {
              const orgKey = orgName.toLowerCase()
              let orgData = orgCacheRef.current.get(orgKey)
              if (orgData === undefined) {
                orgData = await lookupOrgByName(orgName)
                orgCacheRef.current.set(orgKey, orgData)
              }
              if (orgData) {
                orgName = cleanOrgLabel(orgData.nama_organisasi) || orgName
                if (!orgType) orgType = orgData.jenis_organisasi || ''
                if (!orgLogo) orgLogo = orgData.logo || ''
              }
            }

            const finalOrgName = orgName || (item.jenis === 'moderasi' ? 'Ormavers' : item.title)
            const finalEventTitle = eventTitle || item.text
            const subtext =
              finalOrgName !== item.title && finalEventTitle !== item.title
                ? item.title
                : ''

            enqueuePopup({
              ...item,
              popupId: `notif-${item.id}`,
              orgName: finalOrgName,
              orgType,
              orgLogo,
              eventTitle: finalEventTitle,
              subtext,
            })
          }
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
    if (!item.read && item.id && !item.isChat) {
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