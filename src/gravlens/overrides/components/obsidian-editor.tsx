import { useEffect, useRef } from 'react'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { syntaxTree } from '@codemirror/language'
import {
  Compartment,
  EditorState,
  Transaction,
  type Extension,
  type Range,
} from '@codemirror/state'
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  WidgetType,
  drawSelection,
  dropCursor,
  keymap,
  placeholder,
} from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import { catppuccinCodeHighlight } from './codemirror-catppuccin'
import { obsidianCodeLanguages } from './obsidian-code-languages'

type ObsidianEditorProps = {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  ariaLabel?: string
  editorId?: string
  resolveImage?: (source: string) => string
}

const headingClasses = [
  '',
  'cm-obs-h1',
  'cm-obs-h2',
  'cm-obs-h3',
  'cm-obs-h4',
  'cm-obs-h5',
  'cm-obs-h6',
]

const lineClass = (name: string) => Decoration.line({ class: name })
const markClass = (name: string) => Decoration.mark({ class: name })

function markRange(from: number, to: number, name: string) {
  return markClass(name).range(from, to)
}

function hideRange(from: number, to: number) {
  return Decoration.replace({}).range(from, to)
}

class BulletWidget extends WidgetType {
  eq() {
    return true
  }

  toDOM() {
    const bullet = document.createElement('span')
    bullet.className = 'cm-obs-bullet'
    bullet.setAttribute('aria-hidden', 'true')
    bullet.textContent = '•'
    return bullet
  }
}

class TaskWidget extends WidgetType {
  constructor(
    readonly checked: boolean,
    readonly changeFrom: number,
  ) {
    super()
  }

  eq(other: TaskWidget) {
    return (
      other.checked === this.checked && other.changeFrom === this.changeFrom
    )
  }

  toDOM(view: EditorView) {
    const wrap = document.createElement('span')
    wrap.className = 'cm-obs-task'
    const box = document.createElement('span')
    box.className = `cm-obs-checkbox${this.checked ? ' is-checked' : ''}`
    box.setAttribute('role', 'checkbox')
    box.setAttribute('aria-checked', String(this.checked))
    box.addEventListener('mousedown', (event) => {
      event.preventDefault()
      event.stopPropagation()
      view.dispatch({
        changes: {
          from: this.changeFrom,
          to: this.changeFrom + 1,
          insert: this.checked ? ' ' : 'x',
        },
      })
    })
    wrap.appendChild(box)
    return wrap
  }

  ignoreEvent(event: Event) {
    return event.type === 'mousedown'
  }
}

class ImageWidget extends WidgetType {
  constructor(
    readonly src: string,
    readonly alt: string,
    readonly title: string,
  ) {
    super()
  }

  eq(other: ImageWidget) {
    return (
      other.src === this.src &&
      other.alt === this.alt &&
      other.title === this.title
    )
  }

  toDOM() {
    const wrap = document.createElement('span')
    wrap.className = 'cm-obs-image'
    const img = document.createElement('img')
    img.src = this.src
    img.alt = this.alt
    img.loading = 'lazy'
    if (this.title) img.title = this.title
    img.addEventListener('error', () => {
      wrap.classList.add('is-error')
      wrap.textContent = `[图片：${this.alt || this.src}]`
    })
    wrap.appendChild(img)
    return wrap
  }
}

class RuleWidget extends WidgetType {
  eq() {
    return true
  }

  toDOM() {
    const rule = document.createElement('span')
    rule.className = 'cm-obs-hr'
    rule.setAttribute('aria-hidden', 'true')
    return rule
  }
}

function collectChildMarks(node: SyntaxNode, name: string) {
  const result: SyntaxNode[] = []
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.name === name) result.push(child)
  }
  return result
}

function buildDecorations(
  view: EditorView,
  resolveImage: (source: string) => string,
): DecorationSet {
  const { state } = view
  const doc = state.doc
  const ranges: Range<Decoration>[] = []
  const activeLines = new Set<number>()
  for (const range of state.selection.ranges) {
    const start = doc.lineAt(range.from).number
    const end = doc.lineAt(range.to).number
    for (let lineNumber = start; lineNumber <= end; lineNumber += 1) {
      activeLines.add(lineNumber)
    }
  }

  const visibleFrom = view.viewport.from
  const visibleTo = view.viewport.to
  const firstLine = doc.lineAt(visibleFrom).number
  const lastLine = doc.lineAt(visibleTo).number
  const tree = syntaxTree(state)
  const prefixEnds = new Map<number, number>()
  const inlineLines = new Set<number>()

  for (let lineNumber = firstLine; lineNumber <= lastLine; lineNumber += 1) {
    const line = doc.line(lineNumber)
    const active = activeLines.has(lineNumber)
    const text = line.text

    let node: SyntaxNode | null = tree.resolveInner(line.from, 1)
    let inCode = false
    for (let current = node; current; current = current.parent) {
      if (current.name === 'FencedCode' || current.name === 'CodeBlock') {
        inCode = true
        break
      }
    }
    if (inCode) {
      ranges.push(lineClass('cm-obs-code-line').range(line.from))
      continue
    }

    // Horizontal rule: render a thin divider unless the line is being edited.
    const ruleMatch = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.exec(text)
    if (ruleMatch) {
      if (!active) {
        ranges.push(
          Decoration.replace({ widget: new RuleWidget() }).range(
            line.from,
            line.to,
          ),
        )
      } else {
        ranges.push(markRange(line.from, line.to, 'cm-obs-mark'))
      }
      continue
    }

    // Headings.
    const headingMatch = /^( {0,3}#{1,6})(\s+)(.*)$/.exec(text)
    if (headingMatch) {
      const level = headingMatch[1].trim().length
      ranges.push(
        lineClass(
          `cm-obs-heading-line ${headingClasses[Math.min(level, 6)]}`,
        ).range(line.from),
      )
      const prefixTo = line.from + headingMatch[1].length + headingMatch[2].length
      prefixEnds.set(lineNumber, prefixTo)
      if (active) {
        ranges.push(markRange(line.from, prefixTo, 'cm-obs-mark'))
      } else {
        ranges.push(hideRange(line.from, prefixTo))
      }
    }

    // Blockquotes.
    const quoteMatch = /^(\s*(?:>\s?)+)/.exec(text)
    if (quoteMatch && !headingMatch) {
      ranges.push(lineClass('cm-obs-quote-line').range(line.from))
      const prefixTo = line.from + quoteMatch[1].length
      prefixEnds.set(lineNumber, Math.max(prefixEnds.get(lineNumber) ?? 0, prefixTo))
      if (active) {
        ranges.push(markRange(line.from, prefixTo, 'cm-obs-mark'))
      } else {
        ranges.push(hideRange(line.from, prefixTo))
      }
    }

    // Lists, bullets and task lists.
    const listMatch = /^(\s*)([-+*]|\d+[.)])(\s+)(\[[ xX]\]\s+)?/.exec(text)
    if (listMatch) {
      const indent = listMatch[1].length
      const marker = listMatch[2]
      const markerStart = line.from + indent
      const markerEnd =
        line.from +
        indent +
        marker.length +
        listMatch[3].length +
        (listMatch[4]?.length ?? 0)
      const task = listMatch[4]
      const isBullet = /^[-+*]$/.test(marker)
      const prefixTo = markerEnd
      prefixEnds.set(
        lineNumber,
        Math.max(prefixEnds.get(lineNumber) ?? 0, prefixTo),
      )

      if (task && !active) {
        const taskStart =
          markerStart + marker.length + listMatch[3].length
        const checked = /\[[xX]\]/.test(task)
        ranges.push(
          Decoration.replace({
            widget: new TaskWidget(checked, taskStart + 1),
          }).range(markerStart, markerEnd),
        )
      } else if (isBullet && !active) {
        ranges.push(
          Decoration.replace({ widget: new BulletWidget() }).range(
            markerStart,
            markerEnd,
          ),
        )
      } else if (task) {
        ranges.push(markRange(markerStart, prefixTo, 'cm-obs-mark'))
      } else {
        ranges.push(
          markRange(
            markerStart,
            markerStart + marker.length,
            'cm-obs-list-mark',
          ),
        )
      }
    }

    inlineLines.add(lineNumber)
  }

  const isNodeActive = (from: number, to: number) =>
    state.selection.ranges.some(
      (range) => range.from <= to && range.to >= from,
    )

  const overlapsHiddenPrefix = (from: number, to: number) => {
    if (doc.lineAt(from).number !== doc.lineAt(to).number) return false
    const lineNumber = doc.lineAt(from).number
    const prefixEnd = prefixEnds.get(lineNumber)
    return prefixEnd !== undefined && from < prefixEnd
  }

  const processInline = (node: SyntaxNode) => {
    if (node.to < visibleFrom || node.from > visibleTo) return
    const startLine = doc.lineAt(node.from).number
    const endLine = doc.lineAt(node.to).number
    const singleLine = startLine === endLine
    if (!singleLine || !inlineLines.has(startLine)) {
      for (let child = node.firstChild; child; child = child.nextSibling) {
        processInline(child)
      }
      return
    }
    if (overlapsHiddenPrefix(node.from, node.to)) {
      // 列表、引用和标题的容器节点会覆盖隐藏前缀，不能整块跳过：
      // 前缀之后的加粗、链接、行内代码仍要继续处理。
      for (let child = node.firstChild; child; child = child.nextSibling) {
        processInline(child)
      }
      return
    }

    const active = isNodeActive(node.from, node.to)
    const name = node.name

    if (name === 'FencedCode' || name === 'CodeBlock') return

    if (name === 'StrongEmphasis') {
      const marks = collectChildMarks(node, 'EmphasisMark')
      if (marks.length >= 2) {
        const first = marks[0]
        const last = marks[marks.length - 1]
        if (active) {
          ranges.push(markRange(first.from, first.to, 'cm-obs-mark'))
          ranges.push(markRange(last.from, last.to, 'cm-obs-mark'))
        } else {
          ranges.push(hideRange(first.from, first.to))
          ranges.push(hideRange(last.from, last.to))
        }
        if (last.from > first.to) {
          ranges.push(markRange(first.to, last.from, 'cm-obs-strong'))
        }
        return
      }
    }

    if (name === 'Emphasis') {
      const marks = collectChildMarks(node, 'EmphasisMark')
      if (marks.length >= 2) {
        const first = marks[0]
        const last = marks[marks.length - 1]
        if (active) {
          ranges.push(markRange(first.from, first.to, 'cm-obs-mark'))
          ranges.push(markRange(last.from, last.to, 'cm-obs-mark'))
        } else {
          ranges.push(hideRange(first.from, first.to))
          ranges.push(hideRange(last.from, last.to))
        }
        if (last.from > first.to) {
          ranges.push(markRange(first.to, last.from, 'cm-obs-em'))
        }
        return
      }
    }

    if (name === 'Strikethrough') {
      const marks = collectChildMarks(node, 'StrikethroughMark')
      if (marks.length >= 2) {
        const first = marks[0]
        const last = marks[marks.length - 1]
        if (active) {
          ranges.push(markRange(first.from, first.to, 'cm-obs-mark'))
          ranges.push(markRange(last.from, last.to, 'cm-obs-mark'))
        } else {
          ranges.push(hideRange(first.from, first.to))
          ranges.push(hideRange(last.from, last.to))
        }
        if (last.from > first.to) {
          ranges.push(markRange(first.to, last.from, 'cm-obs-strike'))
        }
        return
      }
    }

    if (name === 'InlineCode') {
      const marks = collectChildMarks(node, 'CodeMark')
      if (marks.length >= 2) {
        const first = marks[0]
        const last = marks[marks.length - 1]
        if (active) {
          ranges.push(markRange(first.from, first.to, 'cm-obs-mark'))
          ranges.push(markRange(last.from, last.to, 'cm-obs-mark'))
        } else {
          ranges.push(hideRange(first.from, first.to))
          ranges.push(hideRange(last.from, last.to))
        }
        if (last.from > first.to) {
          ranges.push(
            markRange(first.to, last.from, 'cm-obs-inline-code'),
          )
        }
        return
      }
    }

    if (name === 'Link') {
      const text = doc.sliceString(node.from, node.to)
      const match = /^\[([\s\S]*)\]\(([\s\S]*)\)$/.exec(text)
      if (match) {
        const labelFrom = node.from + 1
        const labelTo = labelFrom + match[1].length
        const closeFrom = labelTo
        if (active) {
          ranges.push(markRange(node.from, labelFrom, 'cm-obs-mark'))
          ranges.push(markRange(closeFrom, node.to, 'cm-obs-mark'))
          if (labelTo > labelFrom) {
            ranges.push(markRange(labelFrom, labelTo, 'cm-obs-link'))
          }
        } else {
          ranges.push(hideRange(node.from, labelFrom))
          ranges.push(hideRange(closeFrom, node.to))
          if (labelTo > labelFrom) {
            ranges.push(markRange(labelFrom, labelTo, 'cm-obs-link'))
          }
        }
        return
      }
    }

    if (name === 'Image') {
      const text = doc.sliceString(node.from, node.to)
      const match =
        /^!\[([\s\S]*?)\]\(([^)\s]+)(?:\s+["']([^"']*)["'])?\)$/.exec(
          text,
        )
      if (match) {
        if (active) {
          ranges.push(markRange(node.from, node.to, 'cm-obs-image-source'))
        } else {
          ranges.push(
            Decoration.replace({
              widget: new ImageWidget(
                resolveImage(match[2]),
                match[1],
                match[3] ?? '',
              ),
            }).range(node.from, node.to),
          )
        }
        return
      }
    }

    for (let child = node.firstChild; child; child = child.nextSibling) {
      processInline(child)
    }
  }

  processInline(tree.topNode)

  return Decoration.set(ranges, true)
}

function livePreviewExtension(
  resolveImageRef: { current: (source: string) => string },
): Extension {
  const plugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = buildDecorations(view, resolveImageRef.current)
      }

      update(update: {
        docChanged: boolean
        selectionSet: boolean
        viewportChanged: boolean
        view: EditorView
      }) {
        if (
          update.docChanged ||
          update.selectionSet ||
          update.viewportChanged
        ) {
          this.decorations = buildDecorations(
            update.view,
            resolveImageRef.current,
          )
        }
      }
    },
    {
      decorations: (value) => value.decorations,
    },
  )

  return [
    plugin,
    EditorView.atomicRanges.of((view) => view.plugin(plugin)?.decorations ?? Decoration.none),
  ]
}

export function ObsidianEditor({
  value,
  onChange,
  disabled = false,
  ariaLabel,
  editorId,
  resolveImage,
}: ObsidianEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView>()
  const onChangeRef = useRef(onChange)
  const resolveImageRef = useRef(
    resolveImage ?? ((source: string) => source),
  )
  const editable = useRef(new Compartment())

  onChangeRef.current = onChange
  resolveImageRef.current = resolveImage ?? ((source: string) => source)

  useEffect(() => {
    if (!hostRef.current) return
    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          catppuccinCodeHighlight,
          markdown({
            base: markdownLanguage,
            codeLanguages: obsidianCodeLanguages,
            addKeymap: true,
            completeHTMLTags: false,
            pasteURLAsLink: true,
          }),
          EditorView.lineWrapping,
          drawSelection(),
          dropCursor(),
          placeholder('开始写作…'),
          editable.current.of([
            EditorView.editable.of(!disabled),
            EditorState.readOnly.of(disabled),
          ]),
          EditorView.contentAttributes.of({
            'aria-label': ariaLabel ?? 'Markdown editor',
            ...(editorId ? { id: editorId } : {}),
            spellcheck: 'false',
          }),
          EditorView.updateListener.of((update) => {
            if (
              update.docChanged &&
              update.transactions.some(
                (transaction) =>
                  !transaction.annotation(Transaction.remote),
              )
            ) {
              onChangeRef.current(update.state.doc.toString())
            }
          }),
          livePreviewExtension(resolveImageRef),
        ],
      }),
    })
    viewRef.current = view
    return () => {
      view.destroy()
      viewRef.current = undefined
    }
    // Mount once; value, disabled and callbacks are synced in effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: editable.current.reconfigure([
        EditorView.editable.of(!disabled),
        EditorState.readOnly.of(disabled),
      ]),
    })
  }, [disabled])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (value === current) return
    view.dispatch({
      changes: { from: 0, to: current.length, insert: value },
      annotations: Transaction.userEvent.of('external'),
    })
  }, [value])

  return (
    <div
      className="obsidian-editor-wrap"
      data-disabled={disabled ? 'true' : undefined}
      ref={hostRef}
    />
  )
}

export default ObsidianEditor