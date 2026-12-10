// Guards the committed output of `npm run gen:pokemon-data` (public/raw-pokemon-data.json + public/data/),
// so a hand edit or a partial regeneration cannot drift silently.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { EXPECTED_DEX_SIZE, EXPECTED_FORM_COUNT, GAME_GROUPS, TOTAL_SPECIES } from '../config.js'

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../public')
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(publicDir, file), 'utf8'))

const catalog = readJson('raw-pokemon-data.json')
const moves = readJson('data/moves.json')
const evolutions = readJson('data/evolutions.json')
const details = Object.fromEntries(Object.keys(GAME_GROUPS).map((g) => [g, readJson(`data/details/${g}.json`)]))
const catalogById = new Map(catalog.map((e) => [e.id, e]))

describe('generated catalog', () => {
  it('holds every species once plus the collectible regional forms', () => {
    expect(catalog.filter((e) => !e.isRegionalVariant)).toHaveLength(TOTAL_SPECIES)
    expect(catalog.filter((e) => e.isRegionalVariant)).toHaveLength(EXPECTED_FORM_COUNT)
    expect(catalogById.size).toBe(catalog.length)
  })

  it('uses the pre-normalized PokemonEntry shape', () => {
    for (const entry of catalog) {
      expect(Object.keys(entry).sort()).toEqual(
        ['dexMap', 'displayName', 'id', 'isRegionalVariant', 'originRegion', 'slug', 'speciesId', 'types'].sort()
      )
      expect(entry.types.length).toBeGreaterThan(0)
      expect(entry.dexMap.national).toBe(entry.speciesId)
      if (!entry.isRegionalVariant) expect(entry.id).toBe(entry.speciesId)
      else expect(catalogById.get(entry.speciesId)?.isRegionalVariant).toBe(false)
    }
  })

  it('fills every dex number of every game dex', () => {
    for (const [dex, expected] of Object.entries(EXPECTED_DEX_SIZE)) {
      const numbers = new Set(catalog.filter((e) => e.dexMap[dex] !== undefined).map((e) => e.dexMap[dex]))
      expect(numbers.size, dex).toBe(expected)
    }
  })

  it('lists a species in Legends: Arceus only if it exists there, not just its Hisuian form', () => {
    const inHisui = (id) => catalogById.get(id).dexMap.hisui !== undefined
    expect(inHisui(58)).toBe(false) // Growlithe: only Hisuian Growlithe exists in PLA
    expect(inHisui(10229)).toBe(true)
    expect(inHisui(215)).toBe(true) // Sneasel: both forms exist in PLA
    expect(inHisui(10235)).toBe(true)
  })
})

describe('generated detail files', () => {
  it('has one details row per catalog entry in each game group', () => {
    for (const [group, { dexes }] of Object.entries(GAME_GROUPS)) {
      const expectedIds = catalog.filter((e) => dexes.some((d) => e.dexMap[d] !== undefined)).map((e) => String(e.id))
      expect(Object.keys(details[group]).sort(), group).toEqual(expectedIds.sort())
    }
  })

  it('gives every regional form its own level-up moves, and every move resolves', () => {
    for (const [group, rows] of Object.entries(details)) {
      for (const [id, { moves: learnset, entries }] of Object.entries(rows)) {
        if (catalogById.get(Number(id)).isRegionalVariant) expect(learnset.length, `${group} ${id}`).toBeGreaterThan(0)
        for (const [level, moveId] of learnset) {
          expect(Number.isInteger(level)).toBe(true)
          expect(moves[moveId], `${group} ${id} move ${moveId}`).toBeDefined()
        }
        for (const entry of entries) {
          expect(entry.version).toBeTruthy()
          expect(entry.text).not.toMatch(/[\n\f­]/)
        }
      }
    }
  })

  it('only references catalog Pokémon in evolution chains', () => {
    const visit = (node, rootId) => {
      expect(catalogById.has(node.id)).toBe(true)
      expect(evolutions.byPokemon[node.id]).toBe(rootId)
      for (const step of node.steps) {
        expect(step.condition).toBeTruthy()
        visit(step.to, rootId)
      }
    }
    for (const [rootId, chain] of Object.entries(evolutions.chains)) {
      expect(chain.id).toBe(Number(rootId))
      visit(chain, Number(rootId))
    }
  })
})
