import { useEffect, useState } from 'react'
import { getConversations } from '../api/chat.js'

function readUnread(result) {
  const data = result?.data ?? result
  return Number(data?.total_belum_dibaca) || 0
}

export default function useChatUnread(enabled = true) {
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    if (!enabled) return undefined
    let active = true

    const refresh = () => {
      getConversations()
        .then((result) => {
          if (active) setUnread(readUnread(result))
        })
        .catch(() => {})
    }

    refresh()
    const timer = window.setInterval(() => {
      if (!document.hidden) refresh()
    }, 12000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [enabled])

  return unread
}
