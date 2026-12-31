import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import type { Extension } from '@codemirror/state'
import { obsidianCodeLanguages } from './obsidian-code-languages'

const markdownExtension = () =>
  markdown({
    base: markdownLanguage,
    codeLanguages: obsidianCodeLanguages,
  })

/**
 * Markdown is needed by both the live-preview editor and the raw source
 * editor, so it stays in the initial chunk. Other syntaxes load on demand.
 */
export function basicCodeEditorLanguage(format: string): Extension | null {
  switch (format.toLowerCase()) {
    case 'markdown':
    case 'md':
    case 'mdx':
      return markdownExtension()
    default:
      return null
  }
}

export async function loadCodeEditorLanguage(
  format: string,
): Promise<Extension> {
  switch (format.toLowerCase()) {
    case 'yaml':
    case 'yml':
      return (await import('@codemirror/lang-yaml')).yaml()
    case 'json':
      return (await import('@codemirror/lang-json')).json()
    case 'javascript':
    case 'js':
    case 'jsx':
      return (await import('@codemirror/lang-javascript')).javascript({
        jsx: true,
      })
    case 'typescript':
    case 'ts':
    case 'tsx':
      return (await import('@codemirror/lang-javascript')).javascript({
        jsx: true,
        typescript: true,
      })
    case 'html':
    case 'htm':
      return (await import('@codemirror/lang-html')).html()
    default:
      return markdownExtension()
  }
}