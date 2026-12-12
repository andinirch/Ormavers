import '../styles/footer.css'

function Footer({ variant = 'content' }) {
  return (
    <footer className={`platform-footer platform-footer--${variant}`}>
      <span className="platform-footer__copyright">
        © 2026 Ormavers — Platform Kolaborasi Ormawa Muhammadiyah Jawa Timur.
      </span>
      <span className="platform-footer__developer">
        Developed by : &quot;RPL TIM RUBAH&quot;
      </span>
    </footer>
  )
}

export default Footer
