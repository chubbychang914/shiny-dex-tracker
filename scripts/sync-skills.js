import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const repoRoot = path.resolve(__dirname, '..')

const sourceDir = path.join(repoRoot, '.agents', 'skills')
const targetParentDir = path.join(repoRoot, '.claude')
const targetDir = path.join(targetParentDir, 'skills')

if (!fs.existsSync(sourceDir)) {
  console.log('[sync-skills] No .agents/skills directory found; skipping.')
  process.exit(0)
}

fs.mkdirSync(targetParentDir, { recursive: true })
fs.rmSync(targetDir, { recursive: true, force: true })
fs.cpSync(sourceDir, targetDir, { recursive: true })

const syncedSkills = fs
  .readdirSync(targetDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()

console.log(`[sync-skills] Synced ${syncedSkills.length} skill(s) to .claude/skills: ${syncedSkills.join(', ')}`)
