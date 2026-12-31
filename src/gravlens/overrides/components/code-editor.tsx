import { useEffect, useRef, useState } from 'react'
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands'
import { linter, setDiagnostics } from '@codemirror/lint'
import {
  Compartment,
  EditorState,
  Transaction,
  type Extension,
} from '@codemirror/state'
import {
  EditorView,
  drawSelection,
  dropCursor,
  keymap,
  placeholder,
} from '@codemirror/view'

import { useLingui } from '@lingui/react'
import { localizeErrorMessage } from '#/i18n/errors'
import type { I18n } from '@lingui/core'

import { cn } from 'cn'
import {
  basicCodeEditorLanguage,
  loadCodeEditorLanguage,
} from './code-editor-language'
import { catppuccinCodeHighlight } from './codemirror-catppuccin'

import type { Diagnostic } from '@codemirror/lint'

type SourceDiagnostic = {
  from: number | null
  to: number | null
  severity: 'error' | 'warning'
  message: string
}
const noDiagnostics: readonly SourceDiagnostic[] = []

function lintDiagnostics(
  diagnostics: readonly SourceDiagnostic[],
  length: number,
  i18n: I18n,
): Diagnostic[] {
  return diagnostics.map((diagnostic) => {
    const from = Math.min(Math.max(diagnostic.from ?? 0, 0), length)
    const to = Math.min(
      Math.max(diagnostic.to ?? Math.min(from + 1, length), from),
      length,
    )
    return {
      from,
      to,
      severity: diagnostic.severity,
      message: localizeErrorMessage(i18n, diagnostic.message),
    }
  })
}

function editorAttributes({
  label,
  required,
  disabled,
  readOnly,
  id,
}: {
  label: string
  required: boolean
  disabled: boolean
  readOnly: boolean
  id?: string
}) {
  return EditorView.contentAttributes.of({
    'aria-label': label,
    'aria-required': String(required),
    'aria-disabled': String(disabled),
    'aria-readonly': String(readOnly || disabled),
    ...(id ? { id } : {}),
  })
}

export function CodeEditor({
  value,
  diagnostics = noDiagnostics,
  onChange,
  className,
  label,
  format = 'markdown',
  id,
  disabled = false,
  readOnly = false,
  required = false,
  autoFocus = false,
  extraExtension,
  placeholder: placeholderText,
}: {
  value: string
  diagnostics?: readonly SourceDiagnostic[]
  onChange: (value: string) => void
  className?: string
  label: string
  format?: string
  id?: string
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  autoFocus?: boolean
  extraExtension?: Extension
  placeholder?: string
}) {
  const { i18n } = useLingui()
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView>()
  const onChangeRef = useRef(onChange)
  const [view, setView] = useState<EditorView>()
  const editable = useRef(new Compartment())
  const language = useRef(new Compartment())
  const extra = useRef(new Compartment())
  const attributes = useRef(new Compartment())

  onChangeRef.current = onChange

  useEffect(() => {
    if (!hostRef.current) return
    const instance = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          drawSelection(),
          dropCursor(),
          EditorView.lineWrapping,
          placeholder(placeholderText ?? ''),
          catppuccinCodeHighlight,
          language.current.of(basicCodeEditorLanguage(format) ?? []),
          extra.current.of(extraExtension ? [extraExtension] : []),
          // Keep lint state across language/extension reconfiguration.
          linter(null),
          editable.current.of([
            EditorView.editable.of(!disabled && !readOnly),
            EditorState.readOnly.of(disabled || readOnly),
          ]),
          attributes.current.of(
            editorAttributes({ label, required, disabled, readOnly, id }),
          ),
          EditorView.updateListener.of((update) => {
            if (
              update.docChanged &&
              update.transactions.some(
                (transaction) => !transaction.annotation(Transaction.remote),
              )
            ) {
              onChangeRef.current(update.state.doc.toString())
            }
          }),
        ],
      }),
    })
    viewRef.current = instance
    setView(instance)
    return () => {
      viewRef.current = undefined
      instance.destroy()
    }
    // Mount once; live props sync through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!view) return
    if (autoFocus && !disabled) view.focus()
  }, [view, autoFocus, disabled])

  useEffect(() => {
    if (!view) return
    view.dispatch(
      setDiagnostics(
        view.state,
        lintDiagnostics(diagnostics, view.state.doc.length, i18n),
      ),
    )
  }, [view, diagnostics, value, format, i18n, i18n.locale])

  useEffect(() => {
    const instance = viewRef.current
    if (!instance) return
    instance.dispatch({
      effects: editable.current.reconfigure([
        EditorView.editable.of(!disabled && !readOnly),
        EditorState.readOnly.of(disabled || readOnly),
      ]),
    })
  }, [disabled, readOnly])

  useEffect(() => {
    const instance = viewRef.current
    if (!instance) return
    instance.dispatch({
      effects: extra.current.reconfigure(
        extraExtension ? [extraExtension] : [],
      ),
    })
  }, [extraExtension])

  useEffect(() => {
    const instance = viewRef.current
    if (!instance) return
    let cancelled = false
    instance.dispatch({
      effects: language.current.reconfigure(
        basicCodeEditorLanguage(format) ?? [],
      ),
    })
    void loadCodeEditorLanguage(format).then((extension) => {
      if (cancelled || viewRef.current !== instance) return
      instance.dispatch({
        effects: language.current.reconfigure(extension),
      })
    })
    return () => {
      cancelled = true
    }
  }, [format])

  useEffect(() => {
    const instance = viewRef.current
    if (!instance) return
    instance.dispatch({
      effects: attributes.current.reconfigure(
        editorAttributes({ label, required, disabled, readOnly, id }),
      ),
    })
  }, [label, required, disabled, readOnly, id])

  useEffect(() => {
    const instance = viewRef.current
    if (!instance) return
    const current = instance.state.doc.toString()
    if (value === current) return
    instance.dispatch({
      changes: { from: 0, to: current.length, insert: value },
      annotations: Transaction.remote.of(true),
    })
  }, [value])

  return (
    <div
      ref={hostRef}
      className={cn(
        'pagescms-code-editor min-h-32 overflow-hidden rounded-md border border-input bg-background text-sm transition-colors focus-within:border-ring [&_.cm-editor]:outline-none [&_.cm-scroller]:scrollbar',
        className,
        disabled &&
          'cursor-not-allowed bg-input/50 opacity-50 dark:bg-input/80',
      )}
    />
  )
}