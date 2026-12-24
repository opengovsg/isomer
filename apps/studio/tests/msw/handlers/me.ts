import { TRPCError } from "@trpc/server"
import { type User } from "~prisma/generated/prisma/client"

import {
  MOCK_STORY_DATE,
  MOCK_TEST_PHONE,
  MOCK_TEST_USER_NAME,
  MOCK_TEST_UUID,
} from "../constants"
import { trpcMsw } from "../mockTrpc"

export const defaultUser: User = {
  id: "cljcnahpn0000xlwynuea40lv",
  email: "test@example.com",
  name: MOCK_TEST_USER_NAME,
  phone: MOCK_TEST_PHONE,
  singpassUuid: MOCK_TEST_UUID,
  jobFunctions: [],
  designation: null,
  detailsConfirmedAt: null,
  createdAt: MOCK_STORY_DATE,
  updatedAt: MOCK_STORY_DATE,
  deletedAt: null,
  lastLoginAt: null,
}

const defaultMeGetQuery = () => {
  return trpcMsw.me.get.query(() => {
    return defaultUser
  })
}

const notOnboardedMeGetQuery = () => {
  return trpcMsw.me.get.query(() => {
    return {
      ...defaultUser,
      name: "",
      phone: "",
    }
  })
}

const withContactDetails = {
  ...defaultUser,
  jobFunctions: ["CorpCommsOfficer" as const],
  designation: "Senior Manager (Digital Comms)",
}

const withContactDetailsMeGetQuery = () => {
  return trpcMsw.me.get.query(() => {
    return { ...withContactDetails, detailsConfirmedAt: new Date() }
  })
}

const contactDetailsConfirmationDueMeGetQuery = () => {
  return trpcMsw.me.get.query(() => {
    return {
      ...withContactDetails,
      detailsConfirmedAt: new Date("2020-01-01T00:00:00Z"),
    }
  })
}

const unauthorizedMeGetQuery = () => {
  return trpcMsw.me.get.query(() => {
    throw new TRPCError({ code: "UNAUTHORIZED" })
  })
}

export const meHandlers = {
  me: defaultMeGetQuery,
  notOnboarded: notOnboardedMeGetQuery,
  withContactDetails: withContactDetailsMeGetQuery,
  contactDetailsConfirmationDue: contactDetailsConfirmationDueMeGetQuery,
  unauthorized: unauthorizedMeGetQuery,
}
