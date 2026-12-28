import { atom } from "jotai"
import { RoleType } from "~prisma/generated/generatedEnums"

import type {
  AddUserModalState,
  ExportAccessLogsModalState,
  RemoveUserModalState,
  UpdateUserModalState,
} from "./types"

export const DEFAULT_UPDATE_USER_MODAL_STATE = {
  siteId: 0,
  userId: "",
  email: "",
  role: RoleType.Editor,
  isMainPoc: false,
}

export const updateUserModalAtom = atom<UpdateUserModalState>(
  DEFAULT_UPDATE_USER_MODAL_STATE,
)

export const DEFAULT_ADD_USER_MODAL_STATE = {
  siteId: 0,
  hasWhitelistError: false,
}

export const addUserModalAtom = atom<AddUserModalState>(
  DEFAULT_ADD_USER_MODAL_STATE,
)

export const DEFAULT_UPDATE_PROFILE_MODAL_STATE = false

export const updateProfileModalOpenAtom = atom<boolean>(
  DEFAULT_UPDATE_PROFILE_MODAL_STATE,
)

export const DEFAULT_REMOVE_USER_MODAL_STATE = {
  siteId: 0,
  userId: "",
  isMainPoc: false,
}

export const removeUserModalAtom = atom<RemoveUserModalState>(
  DEFAULT_REMOVE_USER_MODAL_STATE,
)

export const DEFAULT_EXPORT_ACCESS_LOGS_MODAL_STATE = {
  siteId: 0,
  isOpen: false,
} as const

export const exportAccessLogsModalAtom = atom<ExportAccessLogsModalState>(
  DEFAULT_EXPORT_ACCESS_LOGS_MODAL_STATE,
)
