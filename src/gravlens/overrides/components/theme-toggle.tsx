import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import type { MouseEvent } from 'react'

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> }
}

function readTheme(): string | null {
  try {
    return window.localStorage.getItem('theme')
  } catch {
    return null
  }
}

function isDark() {
  return document.documentElement.classList.contains('dark')
}

export function ThemeToggle() {
  const [dark, setDark] = useState(isDark)

  useEffect(() => {
    const root = document.documentElement
    const sync = () => setDark(root.classList.contains('dark'))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onMediaChange = () => {
      const theme = readTheme()
      if (!theme || theme === 'system') {
        root.classList.toggle('dark', media.matches)
        sync()
      }
    }
    media.addEventListener('change', onMediaChange)
    return () => {
      observer.disconnect()
      media.removeEventListener('change', onMediaChange)
    }
  }, [])

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const next = !dark
    const apply = () => {
      document.documentElement.classList.toggle('dark', next)
      try {
        window.localStorage.setItem('theme', next ? 'dark' : 'light')
      } catch {
        // Keep the visual change for this page when storage is unavailable.
      }
      flushSync(() => setDark(next))
    }

    if (reduce) {
      apply()
      return
    }

    const rect = event.currentTarget.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const doc = document as ViewTransitionDocument
    if (!doc.startViewTransition) {
      // 旧版 Chromium 没有 View Transition：用圆形遮罩层做同样的扩散揭示
      const root = document.documentElement
      const wasDark = root.classList.contains('dark')
      root.classList.toggle('dark', next)
      const nextBg =
        getComputedStyle(root).getPropertyValue('--background').trim() ||
        getComputedStyle(document.body).backgroundColor
      root.classList.toggle('dark', wasDark)
      const size = Math.max(window.innerWidth, window.innerHeight) * 2.3
      const layer = document.createElement('div')
      layer.className = 'pagescms-theme-reveal'
      layer.style.width = `${size}px`
      layer.style.height = `${size}px`
      layer.style.left = `${x - size / 2}px`
      layer.style.top = `${y - size / 2}px`
      layer.style.background = nextBg
      document.body.appendChild(layer)
      void layer.offsetWidth
      let done = false
      const finish = () => {
        if (done) return
        done = true
        apply()
        layer.remove()
      }
      layer.addEventListener('transitionend', finish)
      window.setTimeout(finish, 480)
      layer.style.transform = 'scale(1)'
      return
    }

    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    )
    const root = document.documentElement
    root.style.setProperty('--pagescms-theme-x', `${x}px`)
    root.style.setProperty('--pagescms-theme-y', `${y}px`)
    root.style.setProperty('--pagescms-theme-radius', `${radius}px`)
    doc.startViewTransition(apply)
  }

  return (
    <button
      aria-checked={dark}
      aria-label={dark ? '切换到浅色模式' : '切换到暗色模式'}
      className="pagescms-theme-toggle"
      onClick={toggle}
      role="switch"
      title="切换明暗主题"
      type="button"
    >
      <span aria-hidden="true" className="pagescms-theme-toggle-track">
        <svg
          className="pagescms-theme-toggle-icon pagescms-theme-toggle-icon-sun"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.8"
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
        <svg
          className="pagescms-theme-toggle-icon pagescms-theme-toggle-icon-moon"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
          viewBox="0 0 24 24"
        >
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 0 0 11 11Z" />
        </svg>
        <span className="pagescms-theme-toggle-thumb" />
      </span>
    </button>
  )
}