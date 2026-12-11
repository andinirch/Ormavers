import { NavLink } from 'react-router-dom'
import OrmaLogo from './OrmaLogo.jsx'
import AdminIcon from './admin/AdminIcon.jsx'
import LogoutButton from './LogoutButton.jsx'

function Sidebar({ groups, open = false, onClose, logoTo = '/', ariaLabel = 'Navigasi', showBrand = true, variant = '', userCard = null }) {
  return (
    <>
      <aside className={`app-sidebar sidebar admin-sidebar${variant ? ` app-sidebar--${variant}` : ''}${open ? ' is-open' : ''}`}>
        {userCard || (showBrand && <OrmaLogo to={logoTo} onClick={onClose} variant="sidebar" className="app-sidebar__brand" />)}
        <nav className="app-sidebar__nav sidebar__nav" aria-label={ariaLabel}>
          {groups.map((group, groupIndex) => (
            <div className="app-sidebar__group sidebar__group" key={group.label || groupIndex}>
              {group.items.map((item) => item.disabled ? (
                <span key={item.label} className="app-sidebar__link sidebar__item is-disabled" title="Segera hadir" aria-disabled="true">
                  <AdminIcon name={item.icon} />
                  <span>{item.label}</span>
                </span>
              ) : (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  className={({ isActive }) => {
                    const active = item.isActive ? item.isActive(isActive) : isActive
                    return `app-sidebar__link sidebar__item${active ? ' is-active active sidebar__item--active' : ''}`
                  }}
                >
                  <AdminIcon name={item.icon} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar__footer">
          <LogoutButton />
        </div>
      </aside>
      {open && <button className="app-sidebar__overlay" type="button" aria-label="Tutup menu" onClick={onClose} />}
    </>
  )
}

export default Sidebar
