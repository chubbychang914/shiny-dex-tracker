// Builds every generated token file from design-system/tokens.json and checks colour contrast.
//
//   node design-system/scripts/build-tokens.mjs           write the files
//   node design-system/scripts/build-tokens.mjs --check   fail if any file is stale or a contrast pair fails
//
// Outputs:
//   design-system/tokens.css                 compiled tokens (same layout the design-system page writes)
//   design-system/components/bundle.css      only the block between the @ball-map markers
//   src/styles/tokens.scss                   the app's copy: tokens + ball map + motion
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const path = (p) => resolve(ROOT, p)
const CHECK = process.argv.includes('--check')

const tokens = JSON.parse(readFileSync(path('design-system/tokens.json'), 'utf8'))
const themes = tokens.color.themes.map((t) => t.id)
const [firstTheme] = themes
const colors = tokens.color.tokens
const byName = new Map(colors.map((t) => [t.name, t]))

// ******************************
// VALUES
// ******************************
const rawValue = (value, theme) => (typeof value === 'string' ? value : (value[theme] ?? value[firstTheme]))
const toCss = (value) => value.replace(/^\{(.+)\}$/, 'var(--$1)')
const cssValue = (value, theme) => toCss(rawValue(value, theme))

// Balls: every `<id>-accent` token. The ball map remaps the semantic accent tokens to them.
const BALL_SLOTS = [
  ['accent', 'accent'],
  ['accent-pressed', 'accent-pressed'],
  ['on-accent', 'on-accent'],
  ['accent-ink', 'accent-ink'],
  ['accent-soft', 'accent-soft'],
  ['ball-trim', 'trim']
]
const balls = colors
  .map((t) => /^(.+)-accent$/.exec(t.name)?.[1])
  .filter((id) => id && BALL_SLOTS.every(([, slot]) => byName.has(`${id}-${slot}`)))

// ******************************
// CSS
// ******************************
const buildTokensCss = () => {
  const themed = [...colors, ...(tokens.shadow?.tokens ?? [])]
  let css = `/* ${tokens.name} — generated from tokens.json */\n`
  css += `:root, [data-theme="${firstTheme}"] {\n`
  for (const t of themed) css += `  --${t.name}: ${cssValue(t.value, firstTheme)};\n`
  css += '}\n'
  for (const theme of themes.slice(1)) {
    css += `[data-theme="${theme}"] {\n`
    for (const t of themed) {
      if (typeof t.value === 'string') continue
      const v = rawValue(t.value, theme)
      // aliases are re-declared so they resolve against this theme's values
      if (v !== rawValue(t.value, firstTheme) || /^\{/.test(v)) css += `  --${t.name}: ${toCss(v)};\n`
    }
    css += '}\n'
  }
  css += ':root {\n'
  for (const [family, list] of Object.entries(tokens)) {
    if (['color', 'shadow', 'type'].includes(family) || !Array.isArray(list?.tokens)) continue
    for (const t of list.tokens) css += `  --${t.name}: ${t.value};\n`
  }
  for (const [key, stack] of Object.entries(tokens.type.families)) css += `  --font-${key}: ${stack};\n`
  css += '}\n'
  return css
}

const buildTypeClasses = () => {
  let css = ''
  for (const group of tokens.type.groups) {
    for (const s of group.styles) {
      const family = s.family ?? group.family
      css += `.${s.name} { font-family: var(--font-${family}); font-size: ${s.fontSize}; line-height: ${s.lineHeight}; font-weight: ${s.fontWeight};`
      if (s.letterSpacing) css += ` letter-spacing: ${s.letterSpacing};`
      css += ' }\n'
    }
  }
  return css
}

const buildBallMap = () => {
  let css = '/* @ball-map:start — generated from tokens.json ball tokens */\n'
  for (const id of balls) {
    css += `:root[data-ball='${id}'], [data-ball='${id}'] {\n`
    for (const [semantic, slot] of BALL_SLOTS) css += `  --${semantic}: var(--${id}-${slot});\n`
    css += '}\n'
  }
  return css + '/* @ball-map:end */\n'
}

const APP_HEADER = `// ******************************
// DESIGN TOKENS — GENERATED from design-system/tokens.json. Do not edit by hand:
// change tokens.json, then run \`npm run ds:tokens\`.
// Mode: data-theme="dark|light" on <html>. Ball: data-ball="<ball id>" on <html> (or any element).
// Imported once in main.ts; components read them through the SCSS aliases in variable.scss.
// ******************************
`

const APP_MOTION = `
:root {
  --ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
  --dur-fast: 150ms;
  --dur-base: 220ms;
  --dur-sheet: 260ms;
  color-scheme: dark;
}

[data-theme='light'] {
  color-scheme: light;
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --dur-fast: 0ms;
    --dur-base: 0ms;
    --dur-sheet: 0ms;
  }
}
`

// ******************************
// CONTRAST (README: Colour, Focus and accessibility)
// ******************************
const PAIRS = [
  ['ink', 'surface-0', 4.5],
  ['ink', 'surface-1', 4.5],
  ['ink', 'surface-2', 4.5],
  ['ink-muted', 'surface-0', 4.5],
  ['ink-muted', 'surface-1', 4.5],
  ['ink-muted', 'surface-2', 4.5],
  ['accent-ink', 'surface-0', 4.5],
  ['accent-ink', 'surface-1', 4.5],
  ['accent-ink', 'surface-2', 4.5],
  ['on-accent', 'accent', 4.5],
  ['on-accent', 'accent-pressed', 4.5],
  ['shiny-ink', 'surface-1', 4.5],
  ['shiny-ink', 'surface-2', 4.5],
  ['on-shiny', 'shiny', 4.5],
  ['success', 'surface-1', 4.5],
  ['danger', 'surface-1', 4.5],
  ['danger', 'surface-2', 4.5],
  ['on-danger', 'danger-fill', 4.5],
  ['on-band', 'ball-band', 4.5],
  ['border-strong', 'surface-1', 3],
  ['border-strong', 'surface-2', 3],
  ['focus', 'surface-1', 3],
  ['seam', 'ball-band', 3]
]

const resolveHex = (name, theme, ball) => {
  const slot = BALL_SLOTS.find(([semantic]) => semantic === name)
  const token = byName.get(slot ? `${ball}-${slot[1]}` : name)
  if (!token) throw new Error(`Contrast check: unknown token "${name}"`)
  const v = rawValue(token.value, theme)
  const alias = /^\{(.+)\}$/.exec(v)
  return alias ? resolveHex(alias[1], theme, ball) : v
}

const luminance = (hex) => {
  const n = hex.replace('#', '')
  const full = n.length === 3 ? [...n].map((c) => c + c).join('') : n.slice(0, 6)
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const failures = []
for (const ball of balls) {
  for (const theme of themes) {
    for (const [fg, bg, min] of PAIRS) {
      const ratio = contrast(resolveHex(fg, theme, ball), resolveHex(bg, theme, ball))
      if (ratio < min) failures.push(`${ball}/${theme}: ${fg} on ${bg} = ${ratio.toFixed(2)} (needs ${min})`)
    }
  }
}

// ******************************
// WRITE / CHECK
// ******************************
const format = async (source, filepath) => {
  const config = (await prettier.resolveConfig(filepath)) ?? {}
  return prettier.format(source, { ...config, filepath })
}

const tokensCss = buildTokensCss()
const ballMap = buildBallMap()

const bundlePath = path('design-system/components/bundle.css')
const bundle = readFileSync(bundlePath, 'utf8')
if (!bundle.includes('@ball-map:start')) throw new Error('bundle.css is missing its @ball-map markers')

const outputs = [
  ['design-system/tokens.css', tokensCss + buildTypeClasses()],
  ['design-system/components/bundle.css', bundle.replace(/\/\* @ball-map:start[\s\S]*?@ball-map:end \*\/\n/, ballMap)],
  [
    'src/styles/tokens.scss',
    await format(
      APP_HEADER +
        tokensCss.replace(/^\/\*.*\*\/\n/, '') +
        '\n// Ball map: remaps the semantic accent tokens to the selected ball.\n' +
        ballMap.split('\n').slice(1, -2).join('\n') +
        '\n' +
        APP_MOTION,
      path('src/styles/tokens.scss')
    )
  ]
]

const stale = []
for (const [file, content] of outputs) {
  const current = readFileSync(path(file), 'utf8')
  if (current === content) continue
  if (CHECK) stale.push(file)
  else writeFileSync(path(file), content)
}

console.log(`[ds:tokens] ${balls.length} balls × ${themes.length} modes: ${balls.join(', ')} / ${themes.join(', ')}`)
if (failures.length) console.error(`[ds:tokens] Contrast failures:\n  ${failures.join('\n  ')}`)
if (stale.length) console.error(`[ds:tokens] Out of date (run npm run ds:tokens):\n  ${stale.join('\n  ')}`)
if (!CHECK && !failures.length) console.log('[ds:tokens] Files written; contrast OK.')
if (failures.length || stale.length) process.exit(1)
