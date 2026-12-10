import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_VERSION } from '@/config/version'

describe('APP_VERSION', () => {
  it('matches package.json version', () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf-8')) as {
      version: string
    }

    expect(APP_VERSION).toBe(pkg.version)
  })
})
