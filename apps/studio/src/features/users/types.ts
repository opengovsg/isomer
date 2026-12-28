import type { RoleType } from "~prisma/generated/generatedEnums"

export interface UpdateUserModalState {
  siteId: number
  userId: string
  email: string
  role: (typeof RoleType)[keyof typeof RoleType]
  isMainPoc: boolean
}

export interface AddUserModalState {
  siteId: number
  hasWhitelistError: boolean
}
export interface RemoveUserModalState {
  siteId: number
  userId: string
  isMainPoc: boolean
}

export type ExportAccessLogsModalState = UnopenedModalState | OpenedModalState

interface UnopenedModalState {
  siteId: 0
  isOpen?: false
}

interface OpenedModalState {
  isOpen: true
  siteId: number
}
