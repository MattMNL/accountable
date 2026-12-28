export type Turn = {
  /** Lets a turn that's waiting to be alone go first. */
  giveWay: () => Promise<void>
  release: () => Promise<void>
}

export const LONGEST_WAIT_MS: number
export function takeTurn(kind: 'shared' | 'alone', options?: { gate?: number; places?: number; timeoutMs?: number }): Promise<Turn>
export function takeSlot(options?: {
  first?: number
  count?: number
  size?: number
  isUsable?: (port: number) => Promise<boolean>
}): Promise<number>
