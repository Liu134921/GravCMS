/* 兜底：新插入或从隐藏状态显示出来的块级界面做一次轻微入场 */
(() => {
  if (window.__pcEnterReady) return
  window.__pcEnterReady = true
  const TAGS = new Set(['DIV', 'LI', 'P', 'SECTION', 'ARTICLE', 'FORM', 'TR', 'BUTTON', 'UL', 'OL'])
  const EXCLUDE = [
    '[data-radix-popper-content-wrapper]',
    '[role="dialog"]',
    '[role="menu"]',
    '[role="listbox"]',
    '[role="tooltip"]',
    '[data-slot="dialog-content"]',
    '[data-slot="alert-dialog-content"]',
    '[data-slot="sheet-content"]',
    '[data-slot="sidebar"][role="dialog"]',
    '[data-slot="dropdown-menu-content"]',
    '[data-slot="dropdown-menu-sub-content"]',
    '[data-slot="popover-content"]',
    '[data-slot="select-content"]',
    '[data-slot="combobox-content"]',
    '[data-slot="tooltip-content"]',
    '[data-sonner-toaster]',
    '.cm-editor',
    '.cm-field-wrap',
    '[contenteditable="true"]',
  ].join(',')

  function consider(el) {
    if (!(el instanceof Element)) return
    if (el.classList.contains('pc-enter')) return
    if (!TAGS.has(el.tagName)) return
    if (el.closest(EXCLUDE)) return
    // 浮层会自己用 transform 定位；不要给它叠加入场位移动画，否则会先在原点出现再跳到锚点
    if (el.parentElement === document.body) {
      const position = getComputedStyle(el).position
      if (position === 'fixed' || position === 'absolute') return
    }
    if (el.classList.contains('cm-scroller') || el.classList.contains('cm-content')) return
    if (el.hidden || el.closest('[hidden]')) return
    const rect = el.getBoundingClientRect()
    if (rect.width < 24 || rect.height < 12) return
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return
    if (cs.animationName && cs.animationName !== 'none') return
    el.classList.add('pc-enter')
    el.addEventListener('animationend', () => el.classList.remove('pc-enter'), { once: true })
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'childList') {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1) consider(node)
        }
        continue
      }
      const el = record.target
      if (!(el instanceof Element)) continue
      if (el.hidden || el.closest('[hidden]')) continue
      if (el.getAttribute('data-state') === 'closed') continue
      if (el.getAttribute('data-open') === 'false') continue
      consider(el)
    }
  })
  const start = () => observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['hidden', 'data-state', 'data-open'],
  })
  if (document.body) start()
  else document.addEventListener('DOMContentLoaded', start, { once: true })
})()
