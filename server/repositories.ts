import { readdir, stat } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { RepositoryInventory } from '../src/domain/types.ts'

export async function listRepositories(): Promise<RepositoryInventory> {
  const root = process.env.ORGANON_BE_CODE_ROOT ?? fileURLToPath(new URL('../../', import.meta.url))
  if (!isAbsolute(root)) throw new Error('The Organon code folder must be an absolute path.')
  const entries = await readdir(root, { withFileTypes: true })
  const checkouts = await Promise.all(entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.')).map(async ({ name }) => {
    const path = join(root, name)
    try {
      const marker = await stat(join(path, '.git'))
      return marker.isDirectory() || marker.isFile() ? { name, path } : null
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }))
  const repositories = checkouts.filter((repo) => repo !== null)
  repositories.sort((a, b) => a.name.localeCompare(b.name))
  return { root, repositories }
}
