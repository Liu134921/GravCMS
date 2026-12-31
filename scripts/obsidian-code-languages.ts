import {
  LanguageDescription,
  LanguageSupport,
  StreamLanguage,
} from '@codemirror/language'

// Obsidian 预览里的代码块只按需加载语言解析器：页面初始加载不包含这些 chunk，
// 只有正文出现对应语言的围栏代码块时才下载。
export const obsidianCodeLanguages: LanguageDescription[] = [
  LanguageDescription.of({
    name: 'JavaScript',
    alias: ['javascript', 'js', 'jsx', 'mjs', 'cjs', 'node'],
    load: () =>
      import('@codemirror/lang-javascript').then((module) =>
        module.javascript({ jsx: true }),
      ),
  }),
  LanguageDescription.of({
    name: 'TypeScript',
    alias: ['typescript', 'ts', 'tsx'],
    load: () =>
      import('@codemirror/lang-javascript').then((module) =>
        module.javascript({ jsx: true, typescript: true }),
      ),
  }),
  LanguageDescription.of({
    name: 'JSON',
    alias: ['json', 'jsonc', 'json5'],
    load: () =>
      import('@codemirror/lang-json').then((module) => module.json()),
  }),
  LanguageDescription.of({
    name: 'YAML',
    alias: ['yaml', 'yml'],
    load: () =>
      import('@codemirror/lang-yaml').then((module) => module.yaml()),
  }),
  LanguageDescription.of({
    name: 'HTML',
    alias: ['html', 'htm'],
    load: () =>
      import('@codemirror/lang-html').then((module) => module.html()),
  }),
  LanguageDescription.of({
    name: 'CSS',
    alias: ['css'],
    load: () =>
      import('@codemirror/lang-css').then((module) => module.css()),
  }),
  LanguageDescription.of({
    name: 'Python',
    alias: ['python', 'py'],
    load: () =>
      import('@codemirror/lang-python').then((module) => module.python()),
  }),
  LanguageDescription.of({
    name: 'Shell',
    alias: ['bash', 'sh', 'shell', 'zsh', 'console'],
    load: () =>
      import('@codemirror/legacy-modes/mode/shell').then(
        (module) =>
          new LanguageSupport(StreamLanguage.define(module.shell)),
      ),
  }),
  LanguageDescription.of({
    name: 'SQL',
    alias: ['sql', 'mysql', 'postgres', 'postgresql'],
    load: () =>
      import('@codemirror/lang-sql').then((module) => module.sql()),
  }),
  LanguageDescription.of({
    name: 'Java',
    alias: ['java'],
    load: () =>
      import('@codemirror/lang-java').then((module) => module.java()),
  }),
  LanguageDescription.of({
    name: 'C++',
    alias: ['cpp', 'c++', 'cc', 'cxx', 'c'],
    load: () =>
      import('@codemirror/lang-cpp').then((module) => module.cpp()),
  }),
  LanguageDescription.of({
    name: 'Go',
    alias: ['go', 'golang'],
    load: () =>
      import('@codemirror/lang-go').then((module) => module.go()),
  }),
  LanguageDescription.of({
    name: 'Rust',
    alias: ['rust', 'rs'],
    load: () =>
      import('@codemirror/lang-rust').then((module) => module.rust()),
  }),
  LanguageDescription.of({
    name: 'PHP',
    alias: ['php'],
    load: () =>
      import('@codemirror/lang-php').then((module) => module.php()),
  }),
  LanguageDescription.of({
    name: 'Markdown',
    alias: ['markdown', 'md'],
    load: () =>
      import('@codemirror/lang-markdown').then((module) => module.markdown()),
  }),
  LanguageDescription.of({
    name: 'XML',
    alias: ['xml', 'svg'],
    load: () =>
      import('@codemirror/lang-xml').then((module) => module.xml()),
  }),
]
