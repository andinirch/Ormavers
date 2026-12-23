import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import { getConversations, getConversation, sendMessage, startConversation } from '../../api/chat.js'
import { searchOrganizations } from '../../api/orgApi.js'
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

function dayKey(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toDateString()
}

// Penanda hari di antara pesan: Hari ini, Kemarin, nama hari (7 hari terakhir), atau tanggal lengkap.
function dayLabel(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const startOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((startOf(new Date()) - startOf(date)) / 86400000)
  if (diffDays === 0) return 'Hari ini'
  if (diffDays === 1) return 'Kemarin'
  if (diffDays > 1 && diffDays < 7) return date.toLocaleDateString('id-ID', { weekday: 'long' })
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

// SKPL: selain Online, tampilkan "Terakhir aktif" beserta waktunya.
function lastActiveLabel(value) {
  const date = new Date(value ?? '')
  if (Number.isNaN(date.getTime())) return 'Offline'
  const time = messageTime(value)
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (date.toDateString() === new Date().toDateString()) return `Terakhir aktif hari ini, ${time}`
  if (date.toDateString() === yesterday.toDateString()) return `Terakhir aktif kemarin, ${time}`
  return `Terakhir aktif ${date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}, ${time}`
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

function ReadTick({ read }) {
  const label = read ? 'Sudah dibaca' : 'Terkirim'
  return <span className={`chat-tick${read ? ' is-read' : ''}`} title={label} aria-label={label}>
    <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {read ? <><path d="M1 8.5l3 3 6.5-6.5" /><path d="M7 11l1.5 1.5L15 6" /></> : <path d="M3 8.5l3 3 7-7" />}
    </svg>
  </span>
}

function ChatPage() {
  const { user } = useAuth()
  const location = useLocation()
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

  // Percakapan hanya terbuka sendiri bila sudah dipilih dari halaman lain (Kirim Pesan).
  const loadConversations = async (openRequested = false) => {
    const result = await getConversations()
    const list = unwrapList(result)
    setConversations(list)
    const requestedId = location.state?.conversationId
    if (openRequested && !selectedId && requestedId) {
      const target = list.find((item) => String(conversationId(item)) === String(requestedId))
      if (target) setSelectedId(conversationId(target))
    }
  }

  useEffect(() => {
    let active = true
    // The initial request and polling synchronize the page with the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadConversations(true).catch(() => { if (active) setError('Percakapan gagal dimuat.') }).finally(() => { if (active) setLoading(false) })
    const timer = window.setInterval(() => { if (!document.hidden) loadConversations(false).catch(() => {}) }, 2000)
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
    if (!selectedId) return undefined
    let active = true
    const timer = window.setInterval(() => {
      if (document.hidden) return
      getConversation(selectedId).then((result) => { if (active) setActiveConversation(unwrapConversation(result)) }).catch(() => {})
    }, 2000)
    return () => { active = false; window.clearInterval(timer) }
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
        {opponent ? <><header className="chat-detail-header"><ChatAvatar item={opponent} large /><div><h2>{opponentName(opponent)}</h2><span className={opponent.status_online ? 'is-online' : ''}>{opponent.status_online ? 'Online' : lastActiveLabel(opponent.terakhir_aktif)}</span></div></header><div className="chat-messages">{detailLoading ? <div className="chat-empty">Memuat pesan...</div> : messages.length ? messages.flatMap((item, index) => { const outgoing = item.sisi_pengirim === activeConversation?.percakapan?.sisi_pengguna || item.is_milik_pengguna; const bubble = <div className={`chat-message ${outgoing ? 'is-outgoing' : 'is-incoming'}`} key={item.id_pesan || item.id}>{item.sisi_pengirim === 'administrator' && item.nama_pengirim && <small className="chat-message-sender">{item.nama_pengirim}</small>}<div>{item.isi || item.isi_pesan}</div><time>{messageTime(item.dikirim_pada)}{outgoing && <ReadTick read={Boolean(item.sudah_dibaca || item.dibaca_pada)} />}</time></div>; const showDay = Boolean(dayKey(item.dikirim_pada)) && (index === 0 || dayKey(item.dikirim_pada) !== dayKey(messages[index - 1].dikirim_pada)); return showDay ? [<div className="chat-day" key={`day-${item.id_pesan || item.id}`}><span>{dayLabel(item.dikirim_pada)}</span></div>, bubble] : [bubble] }) : <div className="chat-empty">Belum ada pesan. Mulai percakapan dengan {opponentName(opponent)}.</div>}</div><form className="chat-composer" onSubmit={handleSend}><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder={messages.length ? 'Tulis pesan...' : 'Tulis balasan...'} /><button className="admin-button" type="submit" disabled={sending || !message.trim()}>Kirim</button></form></> : <div className="chat-detail-empty"><AdminIcon name="message" size={36} /><strong>Pilih percakapan</strong><span>Pilih percakapan di sebelah kiri untuk mulai berkirim pesan.</span></div>}
      </section>
    </div>
  </main>
}

export default ChatPage
