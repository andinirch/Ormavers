import { useEffect, useMemo, useState } from 'react'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { getConversations, getConversation, sendMessage, startConversation } from '../../api/chat.js'
import { searchOrganizations } from '../../services/orgApi.js'
import { assetUrl } from '../../api/api.js'
import { useAuth } from '../../context/AuthContext.jsx'
import '../../styles/chat.css'

function unwrapList(result) {
  const data = result?.data ?? result
  if (Array.isArray(data)) return data
  return data?.daftar_percakapan ?? data?.percakapan ?? []
}

function unwrapConversation(result) {
  const data = result?.data ?? result
  return data?.data ?? data
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  if (sameDay) return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return 'Kemarin'
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
}

function messageTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

function opponentOf(item) {
  return item?.lawan_bicara ?? item?.opponent ?? {}
}

function opponentName(item) {
  return opponentOf(item).nama || opponentOf(item).name || 'Percakapan'
}

function opponentLogo(item) {
  const logo = opponentOf(item).logo
  if (!logo) return ''
  if (/^https?:/i.test(logo)) return assetUrl(logo)
  const path = String(logo).replace(/^\/+/, '')
  return assetUrl(path.startsWith('storage/') ? `/${path}` : `/storage/${path}`)
}

function conversationId(item) {
  return item?.id_percakapan ?? item?.id ?? null
}

function ChatAvatar({ item, large = false }) {
  const name = opponentName(item)
  const logo = opponentLogo(item)
  const [failedLogo, setFailedLogo] = useState('')
  return <span className={`chat-avatar${large ? ' chat-avatar--large' : ''}`}>
    {logo && failedLogo !== logo ? <img src={logo} alt="" onError={() => setFailedLogo(logo)} /> : <span>{name.charAt(0).toUpperCase()}</span>}
    {!large && item?.status_online && <i aria-label="Online" />}
  </span>
}

function ChatPage() {
  const { user } = useAuth()
  const isAdministrator = user?.peran === 'administrator'
  const [conversations, setConversations] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [activeConversation, setActiveConversation] = useState(null)
  const [search, setSearch] = useState('')
  const [composeOpen, setComposeOpen] = useState(false)
  const [organizationSearch, setOrganizationSearch] = useState('')
  const [organizations, setOrganizations] = useState([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const loadConversations = async (selectFirst = false) => {
    const result = await getConversations()
    const list = unwrapList(result)
    setConversations(list)
    if (selectFirst && !selectedId && list[0]) setSelectedId(conversationId(list[0]))
  }

  useEffect(() => {
    let active = true
    // The initial request and polling synchronize the page with the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadConversations(true).catch(() => { if (active) setError('Percakapan gagal dimuat.') }).finally(() => { if (active) setLoading(false) })
    const timer = window.setInterval(() => { if (!document.hidden) loadConversations(false).catch(() => {}) }, 12000)
    return () => { active = false; window.clearInterval(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!selectedId) {
      Promise.resolve().then(() => setActiveConversation(null))
      return undefined
    }
    let active = true
    Promise.resolve().then(() => { if (active) setDetailLoading(true) })
    getConversation(selectedId).then((result) => {
      if (active) setActiveConversation(unwrapConversation(result))
    }).catch(() => { if (active) setError('Riwayat pesan gagal dimuat.') }).finally(() => { if (active) setDetailLoading(false) })
    return () => { active = false }
  }, [selectedId])

  useEffect(() => {
    if (!composeOpen || !organizationSearch.trim()) {
      Promise.resolve().then(() => setOrganizations([]))
      return undefined
    }
    let active = true
    const timer = window.setTimeout(() => {
      searchOrganizations({ keyword: organizationSearch }).then((items) => { if (active) setOrganizations(items.slice(0, 8)) }).catch(() => { if (active) setOrganizations([]) })
    }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  }, [composeOpen, organizationSearch])

  const filtered = useMemo(() => conversations.filter((item) => opponentName(item).toLowerCase().includes(search.trim().toLowerCase())), [conversations, search])
  const selected = conversations.find((item) => conversationId(item) === selectedId) || activeConversation?.percakapan
  const messages = activeConversation?.riwayat_pesan ?? activeConversation?.messages ?? []
  const opponent = selected || activeConversation?.percakapan

  const openStarted = async (payload) => {
    try {
      const result = await startConversation(payload)
      const data = result?.data ?? result
      const conversation = data?.percakapan ?? data
      const id = conversationId(conversation)
      setComposeOpen(false)
      setOrganizationSearch('')
      await loadConversations(false)
      if (id) setSelectedId(id)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Percakapan baru gagal dibuat.')
    }
  }

  const handleSend = async (event) => {
    event.preventDefault()
    const value = message.trim()
    if (!value || !selectedId || sending) return
    setSending(true)
    try {
      await sendMessage(selectedId, value)
      setMessage('')
      const result = await getConversation(selectedId)
      setActiveConversation(unwrapConversation(result))
      await loadConversations(false)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Pesan gagal dikirim.')
    } finally { setSending(false) }
  }

  return <main className="admin-page chat-page">
    <PageHeader title="Chat" subtitle="Berkomunikasi dengan Administrator dan organisasi lain." icon="message" />
    {error && <div className="chat-alert" role="alert">{error}<button type="button" onClick={() => setError('')} aria-label="Tutup pesan">×</button></div>}
    <div className="chat-layout">
      <section className="chat-conversations admin-panel" aria-label="Percakapan">
        <div className="chat-list-heading"><h2>Percakapan</h2><span>{conversations.reduce((total, item) => total + (Number(item.jumlah_belum_dibaca) || 0), 0) || ''}</span></div>
        <label className="chat-search"><AdminIcon name="search" size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari percakapan..." /></label>
        {!isAdministrator && <button className="admin-button chat-new-button" type="button" onClick={() => setComposeOpen((value) => !value)}><span>+</span> Percakapan Baru</button>}
        {composeOpen && !isAdministrator && <div className="chat-new-menu"><button type="button" onClick={() => openStarted({ tujuan: 'administrator' })}>Hubungi Administrator</button><button type="button" onClick={() => setOrganizationSearch('')}>Cari organisasi</button><input autoFocus value={organizationSearch} onChange={(event) => setOrganizationSearch(event.target.value)} placeholder="Cari organisasi..." />{organizations.map((item) => <button type="button" className="chat-organization-option" key={item.id} onClick={() => openStarted({ id_organisasi_tujuan: item.id })}>{item.name}</button>)}</div>}
        <div className="chat-list">{loading ? <div className="chat-empty">Memuat percakapan...</div> : filtered.length ? filtered.map((item) => <button type="button" className={`chat-row${conversationId(item) === selectedId ? ' is-selected' : ''}`} key={conversationId(item)} onClick={() => setSelectedId(conversationId(item))}><ChatAvatar item={item} /><span className="chat-row-content"><strong>{opponentName(item)}</strong><small>{item.pesan_terakhir?.isi || item.pesan_terakhir?.pesan || 'Belum ada pesan'}</small></span><span className="chat-row-meta"><time>{formatTime(item.pesan_terakhir?.dikirim_pada || item.diperbarui_pada)}</time>{Number(item.jumlah_belum_dibaca) > 0 && <b>{item.jumlah_belum_dibaca}</b>}</span></button>) : <div className="chat-empty">Belum ada percakapan.</div>}</div>
      </section>
      <section className="chat-detail admin-panel" aria-label="Detail percakapan">
        {opponent ? <><header className="chat-detail-header"><ChatAvatar item={opponent} large /><div><h2>{opponentName(opponent)}</h2><span className={opponent.status_online ? 'is-online' : ''}>{opponent.status_online ? 'Online' : 'Offline'}</span></div></header><div className="chat-messages">{detailLoading ? <div className="chat-empty">Memuat pesan...</div> : messages.length ? messages.map((item) => { const outgoing = item.sisi_pengirim === activeConversation?.percakapan?.sisi_pengguna || item.is_milik_pengguna; return <div className={`chat-message ${outgoing ? 'is-outgoing' : 'is-incoming'}`} key={item.id_pesan || item.id}><div>{item.isi || item.isi_pesan}</div><time>{messageTime(item.dikirim_pada)}</time></div> }) : <div className="chat-empty">Belum ada pesan. Mulai percakapan dengan {opponentName(opponent)}.</div>}</div><form className="chat-composer" onSubmit={handleSend}><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder={messages.length ? 'Tulis pesan...' : 'Tulis balasan...'} /><button className="admin-button" type="submit" disabled={sending || !message.trim()}>Kirim</button></form></> : <div className="chat-detail-empty"><AdminIcon name="message" size={36} /><strong>Pilih percakapan</strong><span>Pilih percakapan di sebelah kiri untuk mulai berkirim pesan.</span></div>}
      </section>
    </div>
  </main>
}

export default ChatPage
