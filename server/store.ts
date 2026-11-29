import { open, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import type { OrganonState } from '../src/domain/types.ts'
import { initialState } from './seed.ts'

const stateHome = process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state')
export const stateFile = process.env.ORGANON_BE_STATE_FILE || join(stateHome, 'organon-be', 'records.json')
const lockFile = `${stateFile}.lock`

async function readFileState(): Promise<OrganonState> {
  try { return JSON.parse(await readFile(stateFile, 'utf8')) as OrganonState }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    const state = initialState()
    await saveState(state)
    return state
  }
}

async function acquireLock() {
  await mkdir(dirname(stateFile), { recursive: true })
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try { return await open(lockFile, 'wx', 0o600) }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
  }
  throw new Error(`Timed out waiting for the Organon-be state lock: ${lockFile}`)
}

async function saveState(state: OrganonState) {
  await mkdir(dirname(stateFile), { recursive: true })
  const temporary = `${stateFile}.${process.pid}.${Date.now()}.tmp`
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 })
  await rename(temporary, stateFile)
}

export async function getState() { return readFileState() }

export async function updateState<T>(update: (state: OrganonState) => T | Promise<T>): Promise<T> {
  const lock = await acquireLock()
  try {
    const state = await readFileState()
    const result = await update(state)
    await saveState(state)
    return result
  } finally {
    await lock.close()
    await unlink(lockFile).catch(() => undefined)
  }
}
