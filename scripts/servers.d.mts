import type { ChildProcess, StdioOptions } from 'node:child_process'

export type Server = ChildProcess & { exited: Promise<{ code: number | null; signal: string | null }> }
/** A setting given as undefined is taken out of what the server inherits. */
type Env = Record<string, string | undefined>
type Options = { port: number; env?: Env; stdio?: StdioOptions }

export const ROOT: string
export const IS_WINDOWS: boolean
export const SETTINGS_FILE: string
export const SUPABASE_SETTINGS: readonly string[]
export const LOCAL_MODE_ENV: Readonly<Env>
export function missingSetting(file?: string): string | null
export function startBackend(options: Options & { dbPath?: string; settingsFile?: string }): Server
export function startFrontend(options: Options & { apiPort: number }): Server
export function stopProcess(child: Server | undefined, options?: { timeoutMs?: number }): Promise<void>
export function stopPid(pid: number | undefined, options?: { timeoutMs?: number }): Promise<void>
export function isPortFree(port: number): Promise<boolean>
export function waitForUrl(url: string, options?: { timeoutMs?: number; intervalMs?: number; stopIf?: () => boolean }): Promise<boolean>
export function startServers(options: {
  apiPort: number
  webPort: number
  dbPath?: string
  env?: Env
  stdio?: StdioOptions
  settingsFile?: string
}): { backend: Server; frontend: Server; stop: () => Promise<unknown> }
