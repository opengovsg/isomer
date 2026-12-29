import type { JobFunction, UserOrderByOption } from "~/schemas/user"

export const JOB_FUNCTION_OPTION_LABELS: Record<JobFunction, string> = {
  ItOfficer: "IT officer",
  CorpCommsOfficer: "Corp comms officer",
  ContentOwnerOrEditor: "Content owner or editor",
  Vendor: "Vendor",
}

const JOB_FUNCTION_TAG_LABELS: Record<JobFunction, string> = {
  ItOfficer: "IT officer",
  CorpCommsOfficer: "Corp comms officer",
  ContentOwnerOrEditor: "Content owner / editor",
  Vendor: "Vendor",
}

export const isKnownJobFunction = (value: string): value is JobFunction =>
  Object.hasOwn(JOB_FUNCTION_OPTION_LABELS, value)

// Codes outside the list are not blocked by the database, so show them as is
export const getJobFunctionTagLabel = (value: string) =>
  isKnownJobFunction(value) ? JOB_FUNCTION_TAG_LABELS[value] : value

export const MAIN_POC_DESCRIPTION = "People we contact first in an emergency"

export const USER_TABLE_SORT_OPTIONS: Record<UserOrderByOption, string> = {
  email: "Email",
  role: "Role",
}
