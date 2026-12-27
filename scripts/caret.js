/* 给原生 input/textarea 画一个和正文编辑器一致的呼吸光标 */
(() => {
  if (window.__pcNativeCaretReady) return
  window.__pcNativeCaretReady = true
  const TEXT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel'])

  const style = document.createElement('style')
  style.textContent = `
    .pc-native-caret {
      position: fixed;
      z-index: 2147483647;
      left: 0;
      top: 0;
      width: 1.5px;
      border-radius: 1px;
      background: var(--foreground, currentColor);
      pointer-events: none;
      display: none;
      will-change: transform, opacity;
      animation: pagescms-caret-breathe 1.7s ease-in-out infinite;
    }
    .pc-native-caret.is-typing {
      animation: none;
      opacity: 1;
    }
    .pc-caret-hidden {
      caret-color: transparent !important;
    }
    @keyframes pagescms-caret-breathe {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.25; }
    }
    @media (prefers-reduced-motion: reduce) {
      .pc-native-caret { animation: none; opacity: 1; }
    }
  `
  document.head.appendChild(style)

  const caret = document.createElement('div')
  caret.className = 'pc-native-caret'
  caret.setAttribute('aria-hidden', 'true')
  document.documentElement.appendChild(caret)

  let mirror = null
  let active = null
  let raf = 0
  let typingTimer = 0

  function isTextControl(el) {
    if (!el || el.disabled || el.readOnly) return false
    if (el.tagName === 'TEXTAREA') return true
    if (el.tagName !== 'INPUT') return false
    const type = (el.getAttribute('type') || 'text').toLowerCase()
    return TEXT_TYPES.has(type)
  }

  function getMirror() {
    if (!mirror) {
      mirror = document.createElement('div')
      mirror.setAttribute('aria-hidden', 'true')
      mirror.style.cssText = [
        'position:fixed',
        'left:-9999px',
        'top:0',
        'visibility:hidden',
        'pointer-events:none',
        'box-sizing:border-box',
        'margin:0',
        'border:0',
        'background:transparent',
      ].join(';')
      document.body.appendChild(mirror)
    }
    return mirror
  }

  function hide() {
    caret.style.display = 'none'
    if (active) active.classList.remove('pc-caret-hidden')
  }

  function measure(el) {
    if (!isTextControl(el)) return hide()
    if (document.activeElement !== el) return hide()
    const start = el.selectionStart
    const end = el.selectionEnd
    if (start == null || end == null || start !== end) return hide()

    const cs = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return hide()
    const fontSize = parseFloat(cs.fontSize) || 16
    let lineHeight = parseFloat(cs.lineHeight)
    if (!Number.isFinite(lineHeight)) lineHeight = fontSize * 1.4

    const m = getMirror()
    m.style.width = `${rect.width}px`
    m.style.fontFamily = cs.fontFamily
    m.style.fontSize = cs.fontSize
    m.style.fontWeight = cs.fontWeight
    m.style.fontStyle = cs.fontStyle
    m.style.letterSpacing = cs.letterSpacing
    m.style.wordSpacing = cs.wordSpacing
    m.style.lineHeight = `${lineHeight}px`
    m.style.textTransform = cs.textTransform
    m.style.textIndent = cs.textIndent
    m.style.direction = cs.direction
    m.style.paddingTop = cs.paddingTop
    m.style.paddingRight = cs.paddingRight
    m.style.paddingBottom = cs.paddingBottom
    m.style.paddingLeft = cs.paddingLeft
    m.style.whiteSpace = el.tagName === 'INPUT' ? 'pre' : (cs.whiteSpace || 'pre-wrap')
    m.style.overflowWrap = cs.overflowWrap || 'break-word'
    m.style.wordBreak = cs.wordBreak || 'normal'
    m.style.tabSize = cs.tabSize || '4'
    m.textContent = el.value.slice(0, start)
    const marker = document.createElement('span')
    marker.style.cssText = `display:inline-block;width:0;height:${lineHeight}px;vertical-align:top;`
    marker.textContent = '\u200b'
    m.appendChild(marker)
    const mr = m.getBoundingClientRect()
    const kr = marker.getBoundingClientRect()
    const borderLeft = parseFloat(cs.borderLeftWidth) || 0
    const borderTop = parseFloat(cs.borderTopWidth) || 0
    const x = rect.left + borderLeft + (kr.left - mr.left) - el.scrollLeft
    const caretHeight = el.tagName === 'INPUT'
      ? Math.max(12, Math.min(lineHeight, rect.height - 8))
      : lineHeight
    const y = el.tagName === 'INPUT'
      ? rect.top + (rect.height - caretHeight) / 2
      : rect.top + borderTop + (kr.top - mr.top) - el.scrollTop

    if (x < rect.left - 1 || x > rect.right + 1 || y + caretHeight < rect.top - 1 || y > rect.bottom + 1) {
      caret.style.display = 'none'
      return
    }
    el.classList.add('pc-caret-hidden')
    caret.style.display = 'block'
    caret.style.height = `${caretHeight}px`
    caret.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`
  }

  function schedule() {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      if (active) measure(active)
      else hide()
    })
  }

  function restartBlink() {
    if (!active) return
    caret.classList.add('is-typing')
    clearTimeout(typingTimer)
    typingTimer = setTimeout(() => caret.classList.remove('is-typing'), 420)
  }

  document.addEventListener('focusin', (event) => {
    const el = event.target
    if (!isTextControl(el)) return
    if (active && active !== el) active.classList.remove('pc-caret-hidden')
    active = el
    el.classList.add('pc-caret-hidden')
    restartBlink()
    schedule()
  })

  document.addEventListener('focusout', (event) => {
    if (event.target !== active) return
    if (active) active.classList.remove('pc-caret-hidden')
    active = null
    hide()
  })

  document.addEventListener('input', (event) => {
    if (event.target !== active) return
    restartBlink()
    schedule()
  }, true)

  for (const name of ['keyup', 'mouseup', 'click', 'select', 'scroll']) {
    document.addEventListener(name, (event) => {
      if (name === 'scroll' && event.target !== active) return
      if (event.target === active || name === 'keyup' || name === 'mouseup') {
        if (active) schedule()
      }
    }, true)
  }
  document.addEventListener('selectionchange', () => {
    if (active) schedule()
  })
  window.addEventListener('resize', schedule)
  window.addEventListener('scroll', schedule, true)
})()
