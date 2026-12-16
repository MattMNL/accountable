import type { ChildProcess, StdioOptions } from 'node:child_process'

export type Server = ChildProcess & { exited: Promise<{ code: number | null; signal: string | null }> }
type Options = { port: number; env?: Record<string, string>; stdio?: StdioOptions }

export const ROOT: string
export const IS_WINDOWS: boolean
export function startBackend(options: Options & { dbPath?: string }): Server
export function startFrontend(options: Options & { apiPort: number }): Server
export function stopProcess(child: Server | undefined, options?: { timeoutMs?: number }): Promise<void>
export function stopPid(pid: number | undefined, options?: { timeoutMs?: number }): Promise<void>
export function isPortFree(port: number): Promise<boolean>
export function waitForUrl(
  url: string,
  options?: { timeoutMs?: number; intervalMs?: number; stopIf?: () => boolean },
): Promise<boolean>
export function startServers(options: {
  apiPort: number
  webPort: number
  dbPath?: string
  env?: Record<string, string>
  stdio?: StdioOptions
}): { backend: Server; frontend: Server; stop: () => Promise<unknown> }
