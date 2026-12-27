import { useEffect, useRef } from 'react'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { Compartment, EditorState, Transaction } from '@codemirror/state'
import {
  EditorView,
  drawSelection,
  dropCursor,
  keymap,
  placeholder,
} from '@codemirror/view'

type FieldProps = {
  value?: string
  onChange?: (value: string) => void
  id?: string
  className?: string
  disabled?: boolean
  readOnly?: boolean
  autoFocus?: boolean
  placeholder?: string
  dir?: 'ltr' | 'rtl' | 'auto'
  required?: boolean
  maxLength?: number
  minLength?: number
  'aria-invalid'?: boolean | 'true' | 'false'
  'aria-describedby'?: string
}

const inputClasses = 'w-full min-w-0 text-base md:text-sm'
const textareaClasses = 'flex w-full text-base md:text-sm'

function CodeMirrorField({
  multiline = false,
  value = '',
  onChange,
  id,
  className,
  disabled,
  readOnly,
  autoFocus,
  placeholder: placeholderText,
  dir,
  required,
  maxLength,
  minLength,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: FieldProps & { multiline?: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView>()
  const onChangeRef = useRef(onChange)
  const editable = useRef(new Compartment())

  onChangeRef.current = onChange

  useEffect(() => {
    if (!hostRef.current) return
    const filter = EditorState.transactionFilter.of((tr) => {
      if (!tr.docChanged) return tr
      if (maxLength !== undefined && tr.newDoc.length > maxLength) return []
      if (!multiline && tr.newDoc.toString().includes('\n')) {
        const clean = tr.newDoc.toString().replace(/\r?\n/g, ' ')
        return {
          changes: {
            from: 0,
            to: tr.startState.doc.length,
            insert: clean.slice(0, maxLength ?? clean.length),
          },
          selection: { anchor: Math.min(clean.length, maxLength ?? clean.length) },
        }
      }
      return tr
    })

    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.lineWrapping,
          drawSelection(),
          dropCursor(),
          placeholderText ? placeholder(placeholderText) : [],
          filter,
          editable.current.of([
            EditorView.editable.of(!disabled && !readOnly),
            EditorState.readOnly.of(Boolean(disabled || readOnly)),
          ]),
          EditorView.contentAttributes.of({
            ...(id ? { id } : {}),
            ...(dir ? { dir } : {}),
            role: 'textbox',
            'aria-multiline': multiline ? 'true' : 'false',
            spellcheck: 'false',
            ...(ariaInvalid ? { 'aria-invalid': String(ariaInvalid) } : {}),
            ...(ariaDescribedBy ? { 'aria-describedby': ariaDescribedBy } : {}),
            ...(required ? { 'aria-required': 'true' } : {}),
          }),
          EditorView.updateListener.of((update) => {
            if (
              update.docChanged &&
              update.transactions.some(
                (transaction) => !transaction.annotation(Transaction.remote),
              )
            ) {
              onChangeRef.current?.(update.state.doc.toString())
            }
          }),
        ],
      }),
    })
    viewRef.current = view

    let label: HTMLLabelElement | null = null
    const onLabelClick = (event: Event) => {
      event.preventDefault()
      view.focus()
    }
    if (id) {
      label = document.querySelector<HTMLLabelElement>(`label[for="${id}"]`)
      label?.addEventListener('click', onLabelClick)
    }
    if (autoFocus) requestAnimationFrame(() => view.focus())

    return () => {
      label?.removeEventListener('click', onLabelClick)
      view.destroy()
      viewRef.current = undefined
    }
    // Mount once; external prop changes sync in effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: editable.current.reconfigure([
        EditorView.editable.of(!disabled && !readOnly),
        EditorState.readOnly.of(Boolean(disabled || readOnly)),
      ]),
    })
  }, [disabled, readOnly])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (value === current) return
    view.dispatch({
      changes: { from: 0, to: current.length, insert: value },
      annotations: Transaction.remote.of(true),
    })
  }, [value])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    if (minLength === undefined) return
    view.contentDOM.setAttribute('aria-minlength', String(minLength))
  }, [minLength])

  return (
    <div
      className={`cm-field-wrap ${multiline ? 'cm-field-multiline' : 'cm-field-single'} ${
        multiline ? textareaClasses : inputClasses
      } ${className ?? ''}`}
      data-slot={multiline ? 'textarea' : 'input'}
      data-disabled={disabled ? 'true' : undefined}
      aria-invalid={ariaInvalid || undefined}
      ref={hostRef}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) viewRef.current?.focus()
      }}
    />
  )
}

export function CodeMirrorInput(props: FieldProps) {
  return <CodeMirrorField {...props} />
}

export function CodeMirrorTextarea(props: FieldProps) {
  return <CodeMirrorField {...props} multiline />
}

export default CodeMirrorField
