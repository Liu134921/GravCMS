import { useEffect, useState } from 'react'

export function usePageScrolled() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let last = window.scrollY > 0
    if (last) setScrolled(true)
    const update = () => {
      const next = window.scrollY > 0
      // scroll 事件每帧都会触发，只在状态真的翻转时才进 React。
      if (next === last) return
      last = next
      setScrolled(next)
    }
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  return scrolled
}