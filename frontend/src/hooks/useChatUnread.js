import { useEffect, useRef, useState } from 'react'
import { getConversations } from '../api/chat.js'
import { pushFloatingPopup, relativeTime } from '../components/notifications/useNotifications.js'

function unwrapData(result) {
  return result?.data ?? result
}

function readUnread(result) {
  return Number(unwrapData(result)?.total_belum_dibaca) || 0
}

function readList(result) {
  const data = unwrapData(result)
  if (Array.isArray(data)) return data
  return data?.daftar_percakapan ?? data?.percakapan ?? []
}

function conversationKey(item) {
  return item?.id_percakapan ?? item?.id ?? null
}

function chatUrl() {
  return window.location.pathname.startsWith('/admin') ? '/admin/chat' : '/verifikasi/chat'
}

function previewOf(item) {
  const last = item?.pesan_terakhir ?? {}
  const text = String(last.isi || last.pesan || '').trim()
  return text.length > 80 ? `${text.slice(0, 80)}…` : text || 'Pesan baru'
}

function popupFor(item, added) {
  const opponent = item?.lawan_bicara ?? item?.opponent ?? {}
  const last = item?.pesan_terakhir ?? {}
  return {
    popupId: `chat-${conversationKey(item)}-${last.id_pesan ?? last.id ?? Date.now()}`,
    orgName: opponent.nama || opponent.name || 'Pesan baru',
    orgLogo: opponent.logo || '',
    eventTitle: previewOf(item),
    subtext: added > 1 ? `${added} pesan baru` : 'Pesan baru',
    targetUrl: chatUrl(),
  }
}

// Baris untuk daftar lonceng: satu per percakapan yang punya pesan belum dibaca.
function bellItemFor(item) {
  const opponent = item?.lawan_bicara ?? item?.opponent ?? {}
  const last = item?.pesan_terakhir ?? {}
  const count = Number(item.jumlah_belum_dibaca) || 0
  const name = opponent.nama || opponent.name || 'Percakapan'
  return {
    id: `chat-${conversationKey(item)}`,
    isChat: true,
    icon: 'message',
    title: count > 1 ? `${count} pesan baru dari ${name}` : `Pesan baru dari ${name}`,
    text: previewOf(item),
    time: relativeTime(last.dikirim_pada || item.diperbarui_pada),
    read: false,
    group: 'today',
    targetUrl: chatUrl(),
  }
}

export default function useChatUnread(enabled = true) {
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState([])
  const previousRef = useRef(null)

  useEffect(() => {
    if (!enabled) return undefined
    let active = true

    const refresh = () => {
      getConversations()
        .then((result) => {
          if (!active) return
          setUnread(readUnread(result))

          const list = readList(result)
          const nextItems = list.filter((item) => (Number(item.jumlah_belum_dibaca) || 0) > 0).map(bellItemFor)
          setItems((prev) => (JSON.stringify(prev) === JSON.stringify(nextItems) ? prev : nextItems))

          // Pop up hanya untuk pesan yang masuk setelah pengecekan pertama,
          // dan tidak muncul saat pengguna sudah berada di halaman chat.
          const current = new Map(list.map((item) => [conversationKey(item), Number(item.jumlah_belum_dibaca) || 0]))
          const previous = previousRef.current
          const onChatPage = window.location.pathname.endsWith('/chat')
          if (previous && !onChatPage) {
            list.forEach((item) => {
              const key = conversationKey(item)
              const added = (current.get(key) ?? 0) - (previous.get(key) ?? 0)
              if (added > 0) pushFloatingPopup(popupFor(item, added))
            })
          }
          previousRef.current = current
        })
        .catch(() => {})
    }

    refresh()
    const timer = window.setInterval(() => {
      if (!document.hidden) refresh()
    }, 2000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [enabled])

  return { unread, items }
}
