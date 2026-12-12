/* eslint-disable react-hooks/set-state-in-effect -- object URL harus dibuat ulang di effect agar aman pada StrictMode */
import { useEffect, useState } from 'react'

/**
 * Membuat object URL dari sebuah File dan otomatis merevoke-nya saat file
 * berubah atau komponen unmount. URL dibuat di dalam effect agar tetap aman
 * pada React StrictMode (effect dapat dijalankan ulang saat development).
 */
export function useObjectUrl(file) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!file) {
      setUrl('')
      return undefined
    }

    const objectUrl = URL.createObjectURL(file)
    setUrl(objectUrl)

    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  return url
}

/**
 * Versi array dari useObjectUrl untuk preview beberapa file sekaligus.
 */
export function useObjectUrls(files) {
  const [urls, setUrls] = useState([])

  useEffect(() => {
    if (!Array.isArray(files) || files.length === 0) {
      setUrls([])
      return undefined
    }

    const objectUrls = files.map((file) => (file ? URL.createObjectURL(file) : ''))
    setUrls(objectUrls)

    return () => {
      objectUrls.forEach((url) => {
        if (url) URL.revokeObjectURL(url)
      })
    }
  }, [files])

  return urls
}
