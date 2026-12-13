import { useEffect, useState } from 'react'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import api, { responseData } from '../../api/api.js'
import '../../styles/master-data.css'

const TABS = [
  { key: 'bidang', label: 'Bidang Organisasi', endpoint: '/master/bidang-organisasi', name: 'nama_bidang', id: 'id_bidang' },
  { key: 'kategori', label: 'Kategori Event', endpoint: '/master/kategori-event', name: 'nama_kategori', id: 'id' },
  { key: 'alasan', label: 'Alasan Pelaporan', endpoint: '/master/alasan-pelaporan', name: 'nama_alasan', id: 'id_alasan_pelaporan' },
  { key: 'kampus', label: 'Daftar Kampus', endpoint: '/master/universitas', name: 'nama_universitas', id: 'id_universitas' },
]

function unwrapItems(result) {
  const data = result?.data ?? result
  if (Array.isArray(data)) return data
  return data?.items ?? data?.universitas ?? data?.bidang_organisasi ?? data?.kategori_event ?? data?.alasan_pelaporan ?? []
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

function MasterDataPage() {
  const [tab, setTab] = useState('bidang')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [name, setName] = useState('')
  const [threshold, setThreshold] = useState('3')
  const [toast, setToast] = useState('')

  const activeTab = TABS.find((item) => item.key === tab) ?? TABS[0]

  useEffect(() => {
    let active = true
    // Load the selected master data tab from the existing read-only endpoint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true)
    api.get(activeTab.endpoint).then(responseData).then((result) => {
      if (active) setItems(unwrapItems(result))
    }).catch(() => {
      if (active) setItems([])
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [activeTab.endpoint])

  const openAdd = () => {
    setName('')
    setModal({ mode: 'add', item: null })
  }

  const openEdit = (item) => {
    setName(item[activeTab.name] ?? item.nama ?? item.name ?? '')
    setModal({ mode: 'edit', item })
  }

  const saveItem = (event) => {
    event.preventDefault()
    const value = name.trim()
    if (!value) return
    if (modal.mode === 'edit') {
      setItems((current) => current.map((item) => item[activeTab.id] === modal.item[activeTab.id] ? { ...item, [activeTab.name]: value, diperbarui_pada: new Date().toISOString() } : item))
    } else {
      setItems((current) => [...current, { [activeTab.id]: `local-${Date.now()}`, [activeTab.name]: value, diperbarui_pada: new Date().toISOString() }])
    }
    setModal(null)
  }

  const deleteItem = () => {
    setToast('Data sedang digunakan dan tidak dapat dihapus.')
    window.setTimeout(() => setToast(''), 3000)
  }

  return <main className="admin-page master-data-page">
    <PageHeader title="Data Master" subtitle="Kelola referensi data yang digunakan oleh ORMAVERS." icon="sliders" />
    <nav className="master-data-tabs" aria-label="Tab data master">{TABS.map((item) => <button type="button" className={tab === item.key ? 'is-active' : ''} key={item.key} onClick={() => setTab(item.key)}>{item.label}</button>)}<button type="button" className={tab === 'ambang' ? 'is-active' : ''} onClick={() => setTab('ambang')}>Ambang Batas Pelapor</button></nav>
    {toast && <div className="master-data-toast" role="alert"><AdminIcon name="info" size={16} />{toast}</div>}
    {tab === 'ambang' ? <section className="admin-panel master-data-threshold"><div className="admin-panel-heading"><div><h2>Ambang Batas Pelapor</h2><p>Atur jumlah minimum pelapor sebelum sanksi akun diberikan.</p></div></div><form onSubmit={(event) => { event.preventDefault(); setToast('Ambang batas pelapor berhasil disimpan sementara.') }}><label htmlFor="reporter-threshold">Jumlah Pelapor Minimum</label><input id="reporter-threshold" type="number" min="1" value={threshold} onChange={(event) => setThreshold(event.target.value)} /><p>Berlaku untuk pemberian sanksi akun, tidak untuk suspend konten.</p><button className="admin-button" type="submit">Simpan</button></form></section> : <section key={tab} className="admin-panel master-data-card"><div className="admin-panel-heading"><div><h2>{activeTab.label}</h2><p>Data {activeTab.label.toLowerCase()} yang tersedia di sistem.</p></div><button className="admin-button" type="button" onClick={openAdd}>+ Tambah</button></div>{loading ? <div className="admin-empty master-data-empty"><strong>Memuat data...</strong></div> : <div className="admin-table-wrap"><table><thead><tr><th>Nama</th><th>Tanggal Diperbarui</th><th>Aksi</th></tr></thead><tbody>{items.length ? items.map((item) => <tr key={item[activeTab.id] ?? item.id}><td>{item[activeTab.name] ?? item.nama ?? item.name ?? '—'}</td><td>{formatDate(item.diperbarui_pada ?? item.updated_at ?? item.created_at)}</td><td><div className="master-data-actions"><button type="button" onClick={() => openEdit(item)}>Ubah</button><button type="button" onClick={deleteItem}>Hapus</button></div></td></tr>) : <tr><td colSpan="3">Belum ada data.</td></tr>}</tbody></table></div>}</section>}
    {modal && <div className="master-data-modal-backdrop" role="presentation"><form className="admin-dialog master-data-modal" onSubmit={saveItem}><div className="admin-dialog-heading"><div><h2>{modal.mode === 'edit' ? 'Ubah' : 'Tambah'} {activeTab.label}</h2><p>Isi nama data master di bawah ini.</p></div><button className="admin-close" type="button" onClick={() => setModal(null)} aria-label="Tutup">×</button></div><label htmlFor="master-data-name">Nama</label><input id="master-data-name" autoFocus value={name} onChange={(event) => setName(event.target.value)} required /><div className="admin-dialog-actions"><button className="admin-button admin-button--muted" type="button" onClick={() => setModal(null)}>Batal</button><button className="admin-button" type="submit">Simpan</button></div></form></div>}
  </main>
}

export default MasterDataPage
