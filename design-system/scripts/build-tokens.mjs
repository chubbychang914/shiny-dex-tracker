// Builds every generated token file from design-system/tokens.json and checks colour contrast.
//
//   node design-system/scripts/build-tokens.mjs           write the files
//   node design-system/scripts/build-tokens.mjs --check   fail if any file is stale or a contrast pair fails
//
// Outputs:
//   design-system/tokens.css                 compiled tokens (same layout the design-system page writes)
//   src/styles/tokens.scss                   the app's copy: tokens + motion
//
// The first theme in tokens.json is also the :root fallback when data-theme is missing.
// Each theme's colorScheme (light | dark) sets the native color-scheme for that mode in the app file.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const path = (p) => resolve(ROOT, p)
const CHECK = process.argv.includes('--check')

const tokens = JSON.parse(readFileSync(path('design-system/tokens.json'), 'utf8'))
const themes = tokens.color.themes.map((t) => t.id)
const colorSchemeOf = (theme) => tokens.color.themes.find((t) => t.id === theme)?.colorScheme ?? 'normal'
const [firstTheme] = themes
const colors = tokens.color.tokens
const byName = new Map(colors.map((t) => [t.name, t]))
// Game groups that own a colour: every `game-<group>` fill token (README: Colour, game colours)
const games = colors.map((t) => /^game-([a-z]+)$/.exec(t.name)?.[1]).filter(Boolean)

// ******************************
// VALUES
// ******************************
const rawValue = (value, theme) => (typeof value === 'string' ? value : (value[theme] ?? value[firstTheme]))
const toCss = (value) => value.replace(/^\{(.+)\}$/, 'var(--$1)')
const cssValue = (value, theme) => toCss(rawValue(value, theme))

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

const APP_HEADER = `// ******************************
// DESIGN TOKENS — GENERATED from design-system/tokens.json. Do not edit by hand:
// change tokens.json, then run \`npm run ds:tokens\`.
// Mode: data-theme="${themes.join('|')}" on <html>; ${firstTheme} is the fallback when it is missing.
// Game screens: data-game="${games.join('|')}" on <html> swaps the accent family for that game's colour.
// Imported once in main.ts; components read them through the SCSS aliases in variable.scss.
// ******************************
`

// A game's screens remap the accent family, so every $Accent* use follows the game.
// \`ball-trim\` is not remapped: a Poké Ball stays red.
const GAME_ACCENTS = games
  .map(
    (game) => `
html[data-game='${game}'],
[data-game-scope='${game}'] {
  --accent: var(--game-${game});
  --accent-pressed: var(--game-${game}-pressed);
  --on-accent: var(--on-game-${game});
  --accent-ink: var(--game-${game}-ink);
  --accent-soft: var(--game-${game}-soft);
}
`
  )
  .join('')

const APP_MOTION = `
:root {
  --ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
  --ease-bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
  --ease-spring: cubic-bezier(0.22, 1.28, 0.36, 1);
  --dur-fast: 150ms;
  --dur-base: 220ms;
  --dur-sheet: 260ms;
  color-scheme: ${colorSchemeOf(firstTheme)};
}
${themes
  // html[…] outranks Element Plus's own \`:root { color-scheme: light }\`, which loads after the tokens
  .map((theme) => `\nhtml[data-theme='${theme}'] {\n  color-scheme: ${colorSchemeOf(theme)};\n}\n`)
  .join('')}
@media (prefers-reduced-motion: reduce) {
  :root {
    --dur-fast: 0ms;
    --dur-base: 0ms;
    --dur-sheet: 0ms;
    --ease-bounce: var(--ease-out);
    --ease-spring: var(--ease-out);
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
  ['seam', 'ball-band', 3],
  ...games.flatMap((game) => [
    [`on-game-${game}`, `game-${game}`, 4.5],
    [`on-game-${game}`, `game-${game}-pressed`, 4.5],
    [`game-${game}-ink`, 'surface-0', 4.5],
    [`game-${game}-ink`, 'surface-1', 4.5],
    [`game-${game}-ink`, 'surface-2', 4.5]
  ])
]

const resolveHex = (name, theme) => {
  const token = byName.get(name)
  if (!token) throw new Error(`Contrast check: unknown token "${name}"`)
  const v = rawValue(token.value, theme)
  const alias = /^\{(.+)\}$/.exec(v)
  return alias ? resolveHex(alias[1], theme) : v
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
for (const theme of themes) {
  for (const [fg, bg, min] of PAIRS) {
    const ratio = contrast(resolveHex(fg, theme), resolveHex(bg, theme))
    if (ratio < min) failures.push(`${theme}: ${fg} on ${bg} = ${ratio.toFixed(2)} (needs ${min})`)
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

const outputs = [
  ['design-system/tokens.css', tokensCss + GAME_ACCENTS + buildTypeClasses()],
  [
    'src/styles/tokens.scss',
    await format(
      APP_HEADER + tokensCss.replace(/^\/\*.*\*\/\n/, '') + GAME_ACCENTS + APP_MOTION,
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

console.log(`[ds:tokens] ${themes.length} modes: ${themes.join(', ')}`)
if (failures.length) console.error(`[ds:tokens] Contrast failures:\n  ${failures.join('\n  ')}`)
if (stale.length) console.error(`[ds:tokens] Out of date (run npm run ds:tokens):\n  ${stale.join('\n  ')}`)
if (!CHECK && !failures.length) console.log('[ds:tokens] Files written; contrast OK.')
if (failures.length || stale.length) process.exit(1)
