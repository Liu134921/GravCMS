import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const color = (name: string) => `var(--ctp-${name})`

// Catppuccin Latte (light) and Mocha (dark) resolve through --ctp-* variables,
// so the highlight style follows the active CMS theme without rebuilding.
const catppuccinHighlightStyle = HighlightStyle.define([
  {
    tag: [
      t.keyword,
      t.controlKeyword,
      t.definitionKeyword,
      t.moduleKeyword,
      t.operatorKeyword,
      t.modifier,
    ],
    color: color('mauve'),
  },
  {
    tag: [t.comment, t.lineComment, t.blockComment, t.docComment],
    color: color('overlay1'),
    fontStyle: 'italic',
  },
  {
    tag: [t.string, t.special(t.string), t.docString, t.regexp, t.character],
    color: color('green'),
  },
  {
    tag: [t.escape, t.attributeValue],
    color: color('teal'),
  },
  {
    tag: [
      t.number,
      t.integer,
      t.float,
      t.bool,
      t.null,
      t.atom,
      t.constant(t.variableName),
      t.unit,
    ],
    color: color('peach'),
  },
  {
    tag: [
      t.function(t.variableName),
      t.function(t.propertyName),
      t.definition(t.function(t.variableName)),
      t.macroName,
    ],
    color: color('blue'),
  },
  {
    tag: [t.className, t.typeName, t.namespace, t.standard(t.typeName)],
    color: color('yellow'),
  },
  {
    tag: [t.propertyName, t.definition(t.propertyName)],
    color: color('blue'),
  },
  {
    tag: [t.attributeName],
    color: color('yellow'),
  },
  {
    tag: [
      t.operator,
      t.compareOperator,
      t.logicOperator,
      t.arithmeticOperator,
      t.bitwiseOperator,
      t.updateOperator,
      t.definitionOperator,
      t.derefOperator,
      t.controlOperator,
    ],
    color: color('sky'),
  },
  {
    tag: [
      t.punctuation,
      t.separator,
      t.bracket,
      t.squareBracket,
      t.paren,
      t.brace,
      t.angleBracket,
    ],
    color: color('overlay1'),
  },
  {
    tag: [t.tagName, t.standard(t.tagName)],
    color: color('mauve'),
  },
  {
    tag: [t.meta, t.annotation, t.processingInstruction, t.documentMeta],
    color: color('yellow'),
  },
  {
    tag: [t.heading, t.heading1, t.heading2, t.heading3, t.heading4, t.heading5, t.heading6],
    color: color('blue'),
    fontWeight: '700',
  },
  {
    tag: [t.link, t.url],
    color: color('sky'),
    textDecoration: 'underline',
  },
  {
    tag: t.strong,
    fontWeight: '700',
  },
  {
    tag: t.emphasis,
    fontStyle: 'italic',
  },
  {
    tag: t.strikethrough,
    textDecoration: 'line-through',
  },
  {
    tag: t.quote,
    color: color('subtext1'),
    fontStyle: 'italic',
  },
  {
    tag: t.monospace,
    color: color('text'),
  },
  {
    tag: [t.invalid, t.deleted],
    color: color('red'),
  },
  {
    tag: t.inserted,
    color: color('green'),
  },
  {
    tag: t.changed,
    color: color('yellow'),
  },
])

export const catppuccinCodeHighlight = syntaxHighlighting(
  catppuccinHighlightStyle,
)