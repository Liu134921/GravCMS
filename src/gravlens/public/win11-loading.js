;(() => {
  if (window.__win11LoadingInstalled) return
  window.__win11LoadingInstalled = true

  const SELECTOR =
    '[data-slot="skeleton"], [aria-busy="true"], .obsidian-editor-loading'
  const REGION_SELECTOR = [
    '[data-slot="card"]',
    '[data-slot="table-container"]',
    '[data-slot="dialog-content"]',
    '[data-slot="empty"]',
    '.obsidian-editor-wrap',
    'article',
    'section',
    'header',
    'form',
  ].join(',')
  const PAGE_SELECTOR = [
    'main',
    '[data-slot="sidebar"]',
    '.entry-editor-page',
    '.collection-page',
    '.media-page',
    '.editor-editor-page',
  ].join(',')
  const CONTENT_ROOT_SELECTOR = [
    'main .collection-page',
    'main .overview-page',
    'main .media-page',
    'main .entry-editor-page',
    'main .pc-config-editor',
    'main > div',
  ].join(',')

  const LOADED_MS = 680
  const activeHosts = new Set()
  const loadedTimers = new WeakMap()
  const hostCleanupTimers = new WeakMap()
  let scheduled = false
  let updating = false
  let globalLoader = null
  let loaderHideTimer = 0
  let revealPending = false
  let revealFrame = 0
  let revealTimeout = 0
  let lastRevealRoot = null
  let lastRevealAt = 0

  function isExcluded(el) {
    return Boolean(
      el.closest('button, a, [role="button"], input, textarea, select'),
    )
  }

  function skeletonHost(el) {
    const region = el.closest(REGION_SELECTOR)
    if (region) return region

    let parent = el.parentElement
    for (let depth = 0; parent && depth < 5; depth += 1) {
      if (parent.querySelectorAll('[data-slot="skeleton"]').length >= 2) {
        return parent
      }
      parent = parent.parentElement
    }

    const rect = el.getBoundingClientRect()
    if (rect.height >= 64 || el.matches('[aria-busy="true"]')) return el

    return el.closest(PAGE_SELECTOR) || el.parentElement || el
  }

  function findHost(el) {
    if (isExcluded(el)) return null
    if (el.matches('[data-slot="skeleton"]')) return skeletonHost(el)
    if (el.matches('[aria-busy="true"]')) return el
    if (el.matches('.obsidian-editor-loading')) {
      return el.closest('.obsidian-editor-wrap') || el
    }
    return el.closest(PAGE_SELECTOR) || el
  }

  function makeLoader() {
    const loader = document.createElement('span')
    loader.className = 'win11-loader'
    loader.setAttribute('role', 'progressbar')
    loader.setAttribute('aria-label', '加载中')
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('class', 'win11-loader-ring')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('aria-hidden', 'true')
    const track = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    track.setAttribute('class', 'win11-loader-track')
    track.setAttribute('cx', '12')
    track.setAttribute('cy', '12')
    track.setAttribute('r', '8.2')
    const arc = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    arc.setAttribute('class', 'win11-loader-arc')
    arc.setAttribute('cx', '12')
    arc.setAttribute('cy', '12')
    arc.setAttribute('r', '8.2')
    arc.setAttribute('pathLength', '100')
    svg.append(track, arc)
    loader.append(svg)
    return loader
  }

  function showGlobalLoader() {
    if (!document.body) return
    clearTimeout(loaderHideTimer)
    document.body.classList.add('win11-loading-active')
    if (!globalLoader || !globalLoader.isConnected) {
      globalLoader = makeLoader()
      document.body.append(globalLoader)
      return
    }
    globalLoader.classList.remove('win11-loader--leaving')
  }

  function hideGlobalLoader() {
    if (!globalLoader) return
    const loader = globalLoader
    loader.classList.add('win11-loader--leaving')
    clearTimeout(loaderHideTimer)
    loaderHideTimer = setTimeout(() => {
      if (activeHosts.size > 0) {
        loader.classList.remove('win11-loader--leaving')
        return
      }
      loader.remove()
      document.body.classList.remove('win11-loading-active')
      if (globalLoader === loader) globalLoader = null
    }, 320)
  }

  function clearLoaded(host) {
    const timer = loadedTimers.get(host)
    if (timer) clearTimeout(timer)
    loadedTimers.delete(host)
    host.classList.remove('win11-loaded')
  }

  function startLoaded(host) {
    clearLoaded(host)
    void host.offsetWidth
    host.classList.add('win11-loaded')
    const timer = setTimeout(() => {
      host.classList.remove('win11-loaded')
      loadedTimers.delete(host)
    }, LOADED_MS)
    loadedTimers.set(host, timer)
  }

  function findContentRoot() {
    return document.querySelector(CONTENT_ROOT_SELECTOR)
  }

  function applyContentReveal() {
    if (!revealPending) return
    const root = findContentRoot()
    if (!root) return
    revealPending = false
    clearTimeout(revealTimeout)
    if (root.classList.contains('win11-loaded')) return
    if (
      root === lastRevealRoot &&
      performance.now() - lastRevealAt < LOADED_MS
    ) {
      return
    }
    lastRevealRoot = root
    lastRevealAt = performance.now()
    startLoaded(root)
  }

  function scheduleContentReveal() {
    revealPending = true
    clearTimeout(revealTimeout)
    revealTimeout = setTimeout(() => {
      revealPending = false
    }, 1200)
    if (revealFrame) return
    revealFrame = requestAnimationFrame(() => {
      revealFrame = 0
      applyContentReveal()
    })
  }

  function markHostLoading(host) {
    const cleanup = hostCleanupTimers.get(host)
    if (cleanup) clearTimeout(cleanup)
    host.querySelectorAll(':scope > .win11-loader').forEach((node) => {
      node.remove()
    })
    host.classList.remove('win11-skeleton-host')
    host.classList.add('win11-loader-host')
    const hasSkeleton =
      host.matches('[data-slot="skeleton"]') ||
      Boolean(host.querySelector('[data-slot="skeleton"]'))
    host.classList.toggle('win11-skeleton-host', hasSkeleton)
    activeHosts.add(host)
  }

  function finishHost(host) {
    activeHosts.delete(host)
    host.classList.remove('win11-skeleton-host')
    const cleanup = hostCleanupTimers.get(host)
    if (cleanup) clearTimeout(cleanup)
    hostCleanupTimers.set(
      host,
      setTimeout(() => {
        hostCleanupTimers.delete(host)
        if (!activeHosts.has(host)) host.classList.remove('win11-loader-host')
      }, 260),
    )
  }

  function update() {
    scheduled = false
    if (updating) return
    updating = true
    try {
      const allHosts = new Set()
      document.querySelectorAll(SELECTOR).forEach((el) => {
        if (el.closest('.win11-loader')) return
        const host = findHost(el)
        if (host) allHosts.add(host)
      })

      const hostList = [...allHosts]
      const hosts = new Set(
        hostList.filter((host) => {
          const nested = hostList.filter(
            (other) => other !== host && host.contains(other),
          )
          if (!nested.length) return true
          // 内部已经有加载元素时，外层只在还有直属加载元素时保留
          return [...host.querySelectorAll(SELECTOR)].some((el) => {
            if (el.closest('.win11-loader')) return false
            const owner = hostList
              .filter((candidate) => candidate.contains(el))
              .sort((a, b) => (a.contains(b) ? 1 : -1))[0]
            return owner === host
          })
        }),
      )

      const hadLoading = activeHosts.size > 0
      ;[...activeHosts].forEach((host) => {
        if (hosts.has(host)) return
        finishHost(host)
      })

      hosts.forEach((host) => {
        if (!(host instanceof HTMLElement)) return
        markHostLoading(host)
      })

      if (hosts.size > 0) {
        showGlobalLoader()
      } else if (hadLoading) {
        hideGlobalLoader()
        scheduleContentReveal()
      }

      if (revealPending && !revealFrame) {
        revealFrame = requestAnimationFrame(() => {
          revealFrame = 0
          applyContentReveal()
        })
      }
    } finally {
      updating = false
    }
  }

  function schedule() {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(update)
  }

  const observer = new MutationObserver((mutations) => {
    if (updating) return
    for (const mutation of mutations) {
      if (mutation.type === 'childList' || mutation.type === 'attributes') {
        schedule()
        return
      }
    }
  })

  function start() {
    update()
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-busy', 'data-slot', 'class'],
    })
    window.addEventListener('pageshow', schedule)
  }

  if (document.body) start()
  else window.addEventListener('DOMContentLoaded', start, { once: true })
})()