import { useEffect, useRef, useState } from 'react'
import FormField from './FormField.jsx'
import AdminIcon from '../admin/AdminIcon.jsx'
import '../../styles/form-select.css'

const SEARCH_THRESHOLD = 8

function SelectInput({
  id,
  label,
  name,
  value,
  onChange,
  options = [],
  required,
  hint,
  error,
  placeholder,
  disabled,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef(null)

  const selected = options.find((option) => String(option.value) === String(value))
  const hasValue = value !== '' && value !== null && value !== undefined && Boolean(selected)
  const displayLabel = hasValue ? selected.label : (placeholder ?? '')
  const searchable = options.length > SEARCH_THRESHOLD
  const filtered = options.filter((option) =>
    String(option.label ?? '').toLowerCase().includes(search.toLowerCase()),
  )

  const close = () => {
    setIsOpen(false)
    setSearch('')
  }

  useEffect(() => {
    if (!isOpen) return undefined
    const handleMouseDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) close()
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const choose = (nextValue) => {
    onChange({ target: { name, value: nextValue } })
    close()
  }

  return (
    <FormField id={id} label={label} required={required} hint={hint} error={error}>
      <div className="fs-dropdown" ref={containerRef}>
        <button
          id={id}
          type="button"
          className={`fs-trigger${!hasValue ? ' is-placeholder' : ''}${isOpen ? ' is-open' : ''}`}
          onClick={() => !disabled && setIsOpen((open) => !open)}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        >
          <span>{displayLabel}</span>
          <AdminIcon name="chevron-down" size={16} />
        </button>

        {isOpen && (
          <div className="fs-panel">
            {searchable && (
              <div className="fs-search">
                <AdminIcon name="search" size={14} />
                <input
                  type="text"
                  placeholder="Cari..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  autoFocus
                />
              </div>
            )}
            <ul className="fs-list" role="listbox">
              {placeholder !== undefined && !search && (
                <li
                  role="option"
                  aria-selected={!hasValue}
                  className={`fs-item${!hasValue ? ' is-selected' : ''}`}
                  onClick={() => choose('')}
                >
                  {placeholder}
                </li>
              )}
              {filtered.map((option) => {
                const isSelected = hasValue && String(option.value) === String(value)
                return (
                  <li
                    key={option.value}
                    role="option"
                    aria-selected={isSelected}
                    className={`fs-item${isSelected ? ' is-selected' : ''}`}
                    onClick={() => choose(option.value)}
                  >
                    {option.label}
                  </li>
                )
              })}
              {filtered.length === 0 && <li className="fs-item fs-empty">Tidak ditemukan</li>}
            </ul>
          </div>
        )}
      </div>
    </FormField>
  )
}

export default SelectInput
