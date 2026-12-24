import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import logo from '../../assets/OrmaversLogo.png'
import api, { assetUrl, responseData } from '../../api/api.js'
import { useInView } from '../../hooks/useInView.js'
import '../../styles/landing.css'

// Foto sementara. Untuk menggantinya, timpa file public/images/landing/kampus.jpeg
const FOTO_KAMPUS = '/images/landing/kampus.jpeg'

const DAFTAR = [
  { to: '/registrasi/bem', judul: 'Daftar sebagai BEM', isi: 'Penanggung jawab BEM universitas' },
  { to: '/registrasi/hmj-ukm', judul: 'Daftar sebagai HMJ/UKM', isi: 'Pilih BEM induk yang sudah terverifikasi' },
  { to: '/registrasi/anggota', judul: 'Daftar sebagai Anggota', isi: 'Bergabung ke organisasi terverifikasi' },
]

// CONTOH: dipakai saat event dari API kosong atau gagal dimuat.
const EVENT_CONTOH = [
  { judul: 'Open Recruitment UKM Fotografi', penyelenggara: 'UKM Fotografi Contoh', hari: '20', bulan: 'Des 2026', cakupan: 'Multi-universitas' },
  { judul: 'Seminar Kepemimpinan Mahasiswa', penyelenggara: 'BEM Universitas Contoh A', hari: '05', bulan: 'Jan 2027', cakupan: 'Satu universitas' },
  { judul: 'Lomba Debat Antar HMJ', penyelenggara: 'HMJ Teknik Contoh', hari: '18', bulan: 'Jan 2027', cakupan: 'Internal' },
  { judul: 'Workshop Desain Poster', penyelenggara: 'UKM Seni Contoh', hari: '25', bulan: 'Jan 2027', cakupan: 'Multi-universitas' },
  { judul: 'Pelatihan Public Speaking', penyelenggara: 'BEM Universitas Contoh B', hari: '08', bulan: 'Feb 2027', cakupan: 'Satu universitas' },
]

// CONTOH: data sementara. Ganti dengan data dari API saat endpoint publik dari BE sudah ada.
const ORGANISASI_CONTOH = [
  { nama: 'BEM Universitas Contoh A', jenis: 'BEM', kampus: 'Universitas Contoh A' },
  { nama: 'HMJ Informatika Contoh', jenis: 'HMJ', kampus: 'Universitas Contoh A' },
  { nama: 'UKM Fotografi Contoh', jenis: 'UKM', kampus: 'Universitas Contoh B' },
  { nama: 'BEM Universitas Contoh B', jenis: 'BEM', kampus: 'Universitas Contoh B' },
  { nama: 'HMJ Hukum Contoh', jenis: 'HMJ', kampus: 'Universitas Contoh C' },
  { nama: 'UKM Seni Contoh', jenis: 'UKM', kampus: 'Universitas Contoh C' },
]

// Ikon garis sederhana. Tiap ikon adalah daftar path SVG.
const IKON = {
  users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
  megaphone: ['M3 11l18-5v12L3 14v-3z', 'M11.6 16.8a3 3 0 1 1-5.8-1.6'],
  shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4'],
  calendar: ['M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M16 2v4', 'M8 2v4', 'M3 10h18'],
  check: ['M5 13l4 4L19 7'],
  building: ['M3 21h18', 'M5 21V7l8-4v18', 'M19 21V11l-6-4', 'M9 9h.01', 'M9 12h.01', 'M9 15h.01'],
  compass: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z'],
  briefcase: ['M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z', 'M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16'],
  message: ['M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z'],
  userplus: ['M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2', 'M8.5 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M20 8v6', 'M23 11h-6'],
}

function Icon({ name }) {
  return <svg className="landing-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {IKON[name].map((d) => <path key={d} d={d} />)}
  </svg>
}

// Membungkus elemen agar muncul halus saat pertama kali terlihat di layar.
function Reveal({ delay = 0, className = '', children }) {
  const [ref, inView] = useInView()
  return <div ref={ref} className={`reveal ${inView ? 'is-visible' : ''} ${className}`} style={{ '--delay': `${delay}ms` }}>{children}</div>
}

// Tombol Daftar yang membuka menu kecil berisi tiga jalur registrasi.
function DaftarMenu({ variant = 'primary', align = 'right' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return <div className={`landing-menu landing-menu--${align}`} ref={ref}>
    <button type="button" className={`landing-button ${variant === 'ghost' ? 'landing-button--ghost' : ''}`} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
      Daftar <span aria-hidden="true">▾</span>
    </button>
    {open && <div className="landing-menu-list">
      {DAFTAR.map((item) => <Link key={item.to} to={item.to} onClick={() => setOpen(false)}>
        <strong>{item.judul}</strong>
        <span>{item.isi}</span>
      </Link>)}
    </div>}
  </div>
}

// Foto kampus. Kalau file belum ada, gambarnya disembunyikan dan latar gradien yang tampil.
function FotoKampus() {
  return <img src={FOTO_KAMPUS} alt="Gedung kampus PTMA" onError={(e) => { e.currentTarget.style.display = 'none' }} />
}

// Maskot rubah (gambar asli dengan SVG): telinga bergerak dan mata berkedip.
function FoxMascot({ className = '' }) {
  return <svg className={className} viewBox="0 0 240 240" aria-hidden="true">
    <defs>
      <linearGradient id="landing-fox-fur" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fb923c" />
        <stop offset="1" stopColor="#ea580c" />
      </linearGradient>
    </defs>
    <g className="landing-fox-ear landing-fox-ear--left">
      <path d="M48 34L100 78L50 118Z" fill="url(#landing-fox-fur)" />
      <path d="M60 58L88 82L58 100Z" fill="#7c2d12" />
    </g>
    <g className="landing-fox-ear landing-fox-ear--right">
      <path d="M192 34L140 78L190 118Z" fill="url(#landing-fox-fur)" />
      <path d="M180 58L152 82L182 100Z" fill="#7c2d12" />
    </g>
    <path d="M120 66C160 66 200 84 214 128C200 170 160 200 120 214C80 200 40 170 26 128C40 84 80 66 120 66Z" fill="url(#landing-fox-fur)" />
    <path d="M26 128C56 112 92 150 120 146C148 150 184 112 214 128C200 170 160 200 120 214C80 200 40 170 26 128Z" fill="#fff7ed" />
    <ellipse cx="60" cy="152" rx="11" ry="6" fill="#fdba74" opacity=".7" />
    <ellipse cx="180" cy="152" rx="11" ry="6" fill="#fdba74" opacity=".7" />
    <g className="landing-fox-eyes">
      <ellipse cx="86" cy="112" rx="8" ry="11" fill="#1e293b" />
      <ellipse cx="154" cy="112" rx="8" ry="11" fill="#1e293b" />
      <circle cx="89" cy="107" r="3" fill="#fff" />
      <circle cx="157" cy="107" r="3" fill="#fff" />
    </g>
    <path d="M107 166Q120 160 133 166Q129 181 120 185Q111 181 107 166Z" fill="#1e293b" />
    <path d="M120 185V193M120 193Q109 201 99 193M120 193Q131 201 141 193" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

// Bentuk poster untuk tiap posisi relatif terhadap poster yang sedang di tengah (d = -3 sampai 3).
// x dan y dalam satuan --u. Poster di tengah lurus dan besar, poster lain miring dan lebih kecil.
const SLOT_EVENT = [
  { x: -23, y: 1, s: 0.6, rz: 6, ry: 40, o: 0 },
  { x: -18, y: 0.8, s: 0.78, rz: 5, ry: 28, o: 1 },
  { x: -10.8, y: 0.9, s: 0.95, rz: -8, ry: 16, o: 1 },
  { x: 0, y: 0, s: 1.3, rz: 0, ry: 0, o: 1 },
  { x: 10.8, y: 0.4, s: 0.95, rz: -6, ry: -14, o: 1 },
  { x: 18, y: 0.7, s: 0.78, rz: 4, ry: -30, o: 1 },
  { x: 23, y: 1, s: 0.6, rz: -4, ry: -40, o: 0 },
]

// Mengubah jarak d (boleh pecahan) menjadi gaya poster, dicampur halus di antara dua posisi terdekat.
function gayaEvent(d) {
  const c = Math.max(-3, Math.min(3, d))
  const lo = Math.floor(c)
  const hi = Math.min(3, lo + 1)
  const t = c - lo
  const p = SLOT_EVENT[lo + 3]
  const q = SLOT_EVENT[hi + 3]
  const m = (k) => p[k] + (q[k] - p[k]) * t
  return {
    transform: `translate(-50%, -50%) translateX(calc(var(--u) * ${m('x').toFixed(3)})) translateY(calc(var(--u) * ${m('y').toFixed(3)})) perspective(900px) rotateY(${m('ry').toFixed(2)}deg) rotate(${m('rz').toFixed(2)}deg) scale(${m('s').toFixed(3)})`,
    opacity: m('o').toFixed(3),
    zIndex: String(Math.round(100 - Math.abs(d) * 10)),
  }
}

// Poster event tersusun miring seperti halaman buku (maksimal 5 poster).
// Digerakkan kursor: arahkan kursor ke satu poster, barisan bergeser dan poster itu maju ke tengah
// menjadi lurus dan besar. Kursor di luar poster tidak menggeser apa pun. Di layar sentuh: ketuk poster.
// Kalau item punya field `poster` (URL gambar dari BE), gambar itu yang tampil.
// Kalau belum ada, tampil kotak berwarna sebagai tempat poster.
function EventStrip({ items }) {
  const tampil = items.slice(0, 5)
  const n = tampil.length
  const awal = Math.min(1, Math.max(0, n - 1))
  const stageRef = useRef(null)
  const kartuRef = useRef([])
  const keRef = useRef(() => {})

  useEffect(() => {
    const stage = stageRef.current
    if (!stage || n === 0) return undefined
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let target = awal
    let current = awal
    let vel = 0
    let raf = 0

    const lukis = () => {
      const selisih = target - current
      // Gerak dibuat halus: kecepatan (vel) melandai dan dibatasi (BATAS poster per frame).
      const BATAS = 0.018
      const ingin = Math.max(-BATAS, Math.min(BATAS, selisih * 0.02))
      if (reduce || (Math.abs(selisih) < 0.002 && Math.abs(vel) < 0.0005)) {
        current = target
        vel = 0
      } else {
        vel += (ingin - vel) * 0.08
        current += vel
      }
      kartuRef.current.forEach((el, i) => {
        if (!el) return
        const g = gayaEvent(i - current)
        el.style.transform = g.transform
        el.style.opacity = g.opacity
        el.style.zIndex = g.zIndex
      })
      raf = current === target ? 0 : requestAnimationFrame(lukis)
    }
    keRef.current = (nilai) => {
      target = Math.min(n - 1, Math.max(0, nilai))
      if (!raf) raf = requestAnimationFrame(lukis)
    }
    let ancor = null
    const onMove = (e) => {
      const kartu = e.target.closest ? e.target.closest('.landing-ev-card') : null
      if (!kartu) return
      const i = Number(kartu.dataset.i)
      if (Number.isNaN(i) || i === Math.round(target)) return
      // Setelah berpindah, kursor harus digerakkan sedikit dulu supaya tidak bergeser terus sendiri.
      if (ancor && Math.hypot(e.clientX - ancor.x, e.clientY - ancor.y) < 12) return
      keRef.current(i)
      ancor = { x: e.clientX, y: e.clientY }
    }
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') keRef.current(Math.round(target) - 1)
      if (e.key === 'ArrowRight') keRef.current(Math.round(target) + 1)
    }

    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('keydown', onKey)
    return () => {
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('keydown', onKey)
      cancelAnimationFrame(raf)
    }
  }, [n, awal])

  return <div className="landing-ev">
    <div ref={stageRef} className="landing-ev-stage" tabIndex={0} role="group" aria-roledescription="carousel" aria-label="Event terbaru">
      <span className="landing-ev-glow" aria-hidden="true" />
      {tampil.map((item, i) => <article
        key={item.id ?? item.judul}
        ref={(el) => { kartuRef.current[i] = el }}
        className={`landing-ev-card landing-ev-card--${i % 4}`}
        style={gayaEvent(i - awal)}
        aria-label={item.judul}
        data-i={i}
        onClick={() => keRef.current(i)}
      >
        {item.poster
          ? <img src={item.poster} alt={item.judul} draggable="false" />
          : <span className="landing-ev-icon"><Icon name="calendar" /></span>}
      </article>)}
    </div>
    <p className="landing-ev-hint">Arahkan kursor ke poster (atau ketuk) untuk melihat event lain</p>
  </div>
}

const JENIS_NAMA = {
  BEM: 'Badan Eksekutif Mahasiswa',
  HMJ: 'Himpunan Mahasiswa Jurusan',
  UKM: 'Unit Kegiatan Mahasiswa',
}

// Logo organisasi mengorbit di sekeliling pusat Ormavers.
// Lingkaran dalam dan luar berputar berlawanan arah, logo tetap tegak.
function OrbitOrganisasi({ items }) {
  const [aktif, setAktif] = useState(null)
  const [logoGagal, setLogoGagal] = useState({})
  const daftar = items.slice(0, 8)
  if (daftar.length === 0) return null
  const dalam = daftar.slice(0, Math.min(3, Math.ceil(daftar.length * 0.4)))
  const luar = daftar.slice(dalam.length)

  const lingkaran = (list, nama, radius) => <div className={`landing-orbit-spin landing-orbit-spin--${nama}`}>
    {list.map((item, i) => <div key={item.nama} className="landing-orbit-item" style={{ '--a': `${(360 / list.length) * i}deg`, '--r': radius }}>
      <div className="landing-orbit-up">
        <div className="landing-orbit-turn">
          <button
            type="button"
            className={`landing-orbit-logo landing-tone landing-tone--${item.warna || item.jenis.toLowerCase()}`}
            aria-label={`${item.nama}, ${item.kampus}`}
            onMouseEnter={() => setAktif(item)}
            onFocus={() => setAktif(item)}
            onBlur={() => setAktif(null)}
          >{item.logo && !logoGagal[item.nama]
            ? <img className="landing-orbit-img" src={assetUrl(item.logo)} alt="" onError={() => setLogoGagal((prev) => ({ ...prev, [item.nama]: true }))} />
            : item.jenis}</button>
        </div>
      </div>
    </div>)}
  </div>

  return <div className="landing-orbit-wrap" onMouseLeave={() => setAktif(null)}>
    <div className="landing-orbit">
      <span className="landing-orbit-ring landing-orbit-ring--1" aria-hidden="true" />
      <span className="landing-orbit-ring landing-orbit-ring--2" aria-hidden="true" />
      {lingkaran(dalam, '1', 'calc(var(--s) * .26)')}
      {luar.length > 0 && lingkaran(luar, '2', 'calc(var(--s) * .46)')}
      <div className="landing-orbit-hub">Ormavers</div>
    </div>
    <p className="landing-orbit-cap" aria-live="polite">
      {aktif ? <><strong>{aktif.nama}</strong> · {aktif.kampus}</> : 'Arahkan ke logo untuk melihat nama'}
    </p>
  </div>
}

const FITUR = [
  { ikon: 'building', judul: 'Direktori organisasi', isi: 'Kenali BEM, HMJ, dan UKM di PTMA Jawa Timur.' },
  { ikon: 'compass', judul: 'Jelajah event', isi: 'Lihat kegiatan dan open recruitment terbaru.' },
  { ikon: 'calendar', judul: 'Kelola event', isi: 'Buat dan atur kegiatan organisasimu.' },
  { ikon: 'briefcase', judul: 'Portofolio', isi: 'Tampilkan rekam jejak kegiatan organisasi.' },
  { ikon: 'message', judul: 'Chat', isi: 'Berkomunikasi langsung antar organisasi.' },
  { ikon: 'userplus', judul: 'Permintaan anggota', isi: 'Terima dan kelola permintaan bergabung.' },
]

const LANGKAH = [
  { ikon: 'users', judul: 'Daftar', teks: 'Organisasi atau anggota mendaftar lewat formulir sesuai perannya masing-masing.' },
  { ikon: 'shield', judul: 'Diverifikasi', teks: 'Akun diperiksa secara berjenjang sebelum bisa digunakan.' },
  { ikon: 'calendar', judul: 'Terhubung', teks: 'Setelah terverifikasi, akses direktori organisasi dan event PTMA Jawa Timur.' },
]

const TIM = [
  { nama: 'Ahmad Zizo Fakhri', peran: 'Team Leader', inisial: 'AZ' },
  { nama: 'Elvina Hasna Labibah', peran: 'System Analyst', inisial: 'EH' },
  { nama: 'Muhammad Kifad Pradanang', peran: 'Backend Developer', inisial: 'MK' },
  { nama: 'Andini Rachmawati', peran: 'Frontend Developer', inisial: 'AR' },
]

const NAV_LINKS = [
  { id: 'tentang', label: 'Tentang' },
  { id: 'event', label: 'Event' },
  { id: 'organisasi', label: 'Organisasi' },
  { id: 'fitur', label: 'Fitur' },
  { id: 'cara', label: 'Cara Kerja' },
]

const SECTION_IDS = ['tentang', 'event', 'organisasi', 'fitur', 'cara', 'tim']

// Hiasan latar yang melayang dan bergeser pelan mengikuti kursor.
function Decor({ variant = 'a' }) {
  return <div className={`landing-decor landing-decor--${variant}`} aria-hidden="true">
    <span className="landing-deco landing-deco--blob" style={{ '--k': 26 }} />
    <span className="landing-deco landing-deco--ring" style={{ '--k': 18 }} />
    <span className="landing-deco landing-deco--dots" style={{ '--k': -12 }} />
    <span className="landing-deco landing-deco--plus" style={{ '--k': -22 }} />
    <span className="landing-deco landing-deco--dot" style={{ '--k': 14 }} />
  </div>
}

function useDecorParallax() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const root = document.documentElement
    const onMove = (e) => {
      root.style.setProperty('--landing-mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3))
      root.style.setProperty('--landing-my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3))
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      root.style.removeProperty('--landing-mx')
      root.style.removeProperty('--landing-my')
    }
  }, [])
}

function LandingPage() {
  useDecorParallax()
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState('')
  const [orgAsli, setOrgAsli] = useState({ status: 'loading', items: [] })
  const [eventAsli, setEventAsli] = useState({ status: 'loading', items: [] })

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const update = (sync) => {
      let current = ''
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.35) current = id
      }
      setActive(current)
      if (sync) {
        const target = current ? `#${current}` : ''
        if (window.location.hash !== target) {
          window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + target)
        }
      }
    }
    const onScroll = () => update(true)
    update(false)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    let batal = false
    api.get('/public/events')
      .then((res) => {
        if (batal) return
        const daftar = responseData(res)?.data?.events
        const items = (Array.isArray(daftar) ? daftar : []).map((item) => ({
          id: item.id,
          judul: item.judul,
          poster: assetUrl(item.poster),
        }))
        setEventAsli(items.length > 0 ? { status: 'ok', items } : { status: 'kosong', items: [] })
      })
      .catch(() => { if (!batal) setEventAsli({ status: 'gagal', items: [] }) })
    return () => { batal = true }
  }, [])

  const eventPakaiContoh = eventAsli.status === 'gagal' || eventAsli.status === 'kosong'
  const eventTampil = eventAsli.status === 'ok' ? eventAsli.items : EVENT_CONTOH

  useEffect(() => {
    let batal = false
    api.get('/public/bem')
      .then((res) => {
        if (batal) return
        const daftar = responseData(res)?.data?.bem
        const unik = new Map()
        ;(Array.isArray(daftar) ? daftar : []).forEach((item) => {
          if (item?.nama_organisasi && !unik.has(item.nama_organisasi)) {
            const idUni = Number(item.id_universitas)
            unik.set(item.nama_organisasi, {
              nama: item.nama_organisasi,
              jenis: 'BEM',
              kampus: item.nama_universitas || 'Universitas',
              logo: item.logo || '',
              warna: Number.isFinite(idUni) ? `u${idUni % 6}` : null,
            })
          }
        })
        const items = [...unik.values()]
        setOrgAsli(items.length > 0 ? { status: 'ok', items } : { status: 'kosong', items: [] })
      })
      .catch(() => { if (!batal) setOrgAsli({ status: 'gagal', items: [] }) })
    return () => { batal = true }
  }, [])

  const orgPakaiContoh = orgAsli.status === 'gagal' || orgAsli.status === 'kosong'
  const orgTampil = orgAsli.status === 'ok' ? orgAsli.items : ORGANISASI_CONTOH

  const goHome = (event) => {
    event.preventDefault()
    window.scrollTo({ top: 0, behavior: 'smooth' })
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  }

  return <div className="landing">
    <header className={`landing-header ${scrolled ? 'landing-header--scrolled' : ''}`}>
      <Link to="/" className="landing-brand" aria-label="Ormavers"><img src={logo} alt="Ormavers" /></Link>
      <nav className="landing-nav" aria-label="Navigasi utama">
        <a href="/" className={active === '' ? 'is-active' : ''} onClick={goHome}>Beranda</a>
        {NAV_LINKS.map((item) => <a key={item.id} href={`#${item.id}`} className={active === item.id ? 'is-active' : ''}>{item.label}</a>)}
      </nav>
      <div className="landing-header-actions">
        <Link to="/login" className="landing-button landing-button--ghost">Masuk</Link>
        <DaftarMenu />
      </div>
    </header>

    <main>
      <section className="landing-hero">
        <span className="landing-watermark" aria-hidden="true">ORMAVERS</span>
        <span className="landing-blob landing-blob--one" aria-hidden="true" />
        <span className="landing-blob landing-blob--two" aria-hidden="true" />

        <div className="landing-hero-inner">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">Platform PTMA Jawa Timur</p>
            <h1>Satu wadah untuk <span>organisasi mahasiswa</span> PTMA Jawa Timur</h1>
            <p className="landing-lead">Ormavers menghubungkan BEM, HMJ, dan UKM agar saling mengenal, berbagi kegiatan, dan berkolaborasi.</p>
            <div className="landing-hero-actions">
              <Link to="/login" className="landing-button">Masuk <span aria-hidden="true">→</span></Link>
              <DaftarMenu variant="ghost" align="left" />
            </div>
          </div>

          <div className="landing-hero-visual" aria-hidden="true">
            <div className="landing-photo-wrap">
              <div className="landing-photo-frame"><FotoKampus /></div>
              <div className="landing-glass landing-float landing-float--chip-right"><span className="landing-dot" /> BEM terverifikasi</div>
              <div className="landing-glass landing-float landing-float--chip-left"><Icon name="calendar" /> Open Recruitment</div>
              <div className="landing-glass landing-float landing-float--status">
                <p className="landing-glass-title">Status Pendaftaran</p>
                <span className="landing-bar"><i /></span>
                <p className="landing-glass-small">Menunggu verifikasi</p>
              </div>
              <div className="landing-float landing-float--fox"><FoxMascot className="landing-fox" /></div>
            </div>
          </div>
        </div>
      </section>

      <section id="tentang" className="landing-section">
        <Decor variant="b" />
        <Reveal className="landing-center-head">
          <p className="landing-kicker">Tentang Ormavers</p>
          <h2>Satu tempat untuk <span>organisasi mahasiswa</span> PTMA Jawa Timur</h2>
        </Reveal>
        <Reveal delay={150}>
          <div className="landing-about">
            <p>Ormavers adalah platform web yang menghubungkan organisasi mahasiswa (BEM, HMJ, dan UKM) di Perguruan Tinggi Muhammadiyah dan Aisyiyah (PTMA) Jawa Timur.</p>
            <p>Lewat Ormavers, organisasi dapat menemukan organisasi lain, menjalin kolaborasi, mengelola dan membagikan event, menampilkan portofolio, serta berkomunikasi antar organisasi dalam satu tempat yang terverifikasi.</p>
          </div>
        </Reveal>
      </section>

      <section id="event" className="landing-section">
        <Decor variant="a" />
        <Reveal className="landing-events-head">
          <p className="landing-kicker">Event Terbaru</p>
          <h2>Beberapa <span>Event</span> Terbaru</h2>
          <p>Temukan kegiatan dan open recruitment dari organisasi mahasiswa PTMA Jawa Timur.</p>
          <div className="landing-events-meta">
            {eventPakaiContoh && <span className="landing-sample">Data contoh</span>}
            <Link to="/login" className="landing-head-link">Masuk untuk lihat semua <span aria-hidden="true">→</span></Link>
          </div>
        </Reveal>
        <Reveal delay={150}><EventStrip items={eventTampil} /></Reveal>
      </section>

      <section id="organisasi" className="landing-section">
        <Decor variant="b" />
        <div className="landing-org-intro">
          <Reveal>
            <p className="landing-kicker">Jaringan Organisasi</p>
            <p className="landing-org-lead">Satu jaringan untuk BEM, HMJ, dan UKM dari kampus PTMA Jawa Timur.</p>
            <ul className="landing-org-legend">
              {Object.entries(JENIS_NAMA).map(([kode, nama]) => <li key={kode}>
                <b className={`landing-tone landing-tone--${kode.toLowerCase()}`}>{kode}</b>{nama}
              </li>)}
            </ul>
            {orgPakaiContoh && <span className="landing-sample">Data contoh</span>}
          </Reveal>
          <Reveal delay={150}>{orgAsli.status === 'loading' ? <div className="landing-org-loading">Memuat organisasi...</div> : <OrbitOrganisasi items={orgTampil} />}</Reveal>
        </div>
        <Reveal>
          <div className="landing-org-cta">
            <Link to="/login" className="landing-button">Masuk untuk melihat semua organisasi <span aria-hidden="true">→</span></Link>
          </div>
        </Reveal>
      </section>

      <section id="fitur" className="landing-section">
        <Decor variant="a" />
        <Reveal className="landing-center-head">
          <p className="landing-kicker">Fitur Utama</p>
          <h2>Semua yang dibutuhkan <span>organisasi</span></h2>
          <p>Satu tempat untuk terhubung, berkegiatan, dan berkolaborasi, khusus untuk akun yang sudah terverifikasi.</p>
        </Reveal>
        <div className="landing-features">
          {FITUR.map((f, i) => <Reveal key={f.judul} delay={(i % 3) * 120}>
            <article className="landing-feature">
              <span className="landing-feature-icon"><Icon name={f.ikon} /></span>
              <h3>{f.judul}</h3>
              <p>{f.isi}</p>
            </article>
          </Reveal>)}
        </div>
      </section>

      <section id="cara" className="landing-section">
        <Decor variant="b" />
        <Reveal className="landing-center-head">
          <p className="landing-kicker">Cara Kerja</p>
          <h2>Tiga langkah untuk <span>terhubung</span></h2>
          <p>Mulai dari mendaftar sampai bisa melihat organisasi dan event lain.</p>
        </Reveal>
        <div className="landing-steps">
          {LANGKAH.map((l, i) => <Reveal key={l.judul} delay={i * 150}>
            <div className="landing-step">
              <span className="landing-step-num">{i + 1}</span>
              <span className="landing-step-icon"><Icon name={l.ikon} /></span>
              <h3>{l.judul}</h3>
              <p>{l.teks}</p>
            </div>
          </Reveal>)}
        </div>
      </section>

      <section id="tim" className="landing-section">
        <Decor variant="a" />
        <Reveal className="landing-center-head">
          <p className="landing-kicker">Tim Pengembang</p>
          <h2>Tim di balik <span>Ormavers</span></h2>
          <p>Kelompok RUBAH, mahasiswa yang membangun platform ini.</p>
        </Reveal>
        <div className="landing-team">
          {TIM.map((t, i) => <Reveal key={t.nama} delay={i * 120}>
            <div className="landing-member">
              <span className="landing-member-avatar" aria-hidden="true">{t.inisial}</span>
              <h3>{t.nama}</h3>
              <p>{t.peran}</p>
            </div>
          </Reveal>)}
        </div>
      </section>

      <section className="landing-cta-wrap">
        <Reveal>
          <div className="landing-cta">
            <span className="landing-cta-bg" aria-hidden="true" />
            <h2>Siap bergabung dengan jaringan PTMA Jawa Timur?</h2>
            <p>Masuk atau daftarkan organisasimu sekarang.</p>
            <div className="landing-cta-actions">
              <Link to="/login" className="landing-button">Masuk <span aria-hidden="true">→</span></Link>
              <DaftarMenu variant="ghost" align="left" />
            </div>
          </div>
        </Reveal>
      </section>
    </main>

  </div>
}

export default LandingPage
