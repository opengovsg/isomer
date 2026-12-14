import { expect } from "@playwright/test"

import {
  getFooterContentJson,
  getLiveRedirectCount,
  getNavbarContentJson,
  getRedirectDestination,
  getSiteAskgovId,
  getSiteConfigSiteName,
  getSiteFaviconUrl,
  getSiteGtmId,
  getSiteLogoUrl,
  getSiteName,
  getSiteNotificationTitle,
  getSiteNotificationType,
  getSiteThemeBrandColour,
  getSiteVicaId,
  hasSitePublishAuditLog,
  isRedirectLive,
} from "./site.db"

type NotificationType = Awaited<ReturnType<typeof getSiteNotificationType>>

export const expectSiteName = (siteId: number, name: string) =>
  expect.poll(() => getSiteName(siteId)).toBe(name)

export const expectSiteConfigSiteName = (siteId: number, name: string) =>
  expect.poll(() => getSiteConfigSiteName(siteId)).toBe(name)

export const expectSiteThemeBrandColour = (siteId: number, colour: string) =>
  expect.poll(() => getSiteThemeBrandColour(siteId)).toBe(colour)

/** `null` asserts the GTM id is unset. */
export const expectSiteGtmId = (siteId: number, gtmId: string | null) =>
  expect.poll(() => getSiteGtmId(siteId)).toBe(gtmId)

/** `null` asserts AskGov is unset. */
export const expectSiteAskgovId = (siteId: number, agency: string | null) =>
  expect.poll(() => getSiteAskgovId(siteId)).toBe(agency)

/** `null` asserts VICA is unset. */
export const expectSiteVicaId = (siteId: number, appId: string | null) =>
  expect.poll(() => getSiteVicaId(siteId)).toBe(appId)

/** A logo has been uploaded (any non-empty URL). */
export const expectSiteLogoSet = (siteId: number) =>
  expect.poll(() => getSiteLogoUrl(siteId)).toMatch(/.+/)

/** The logo was removed, which stores an empty URL. */
export const expectSiteLogoRemoved = (siteId: number) =>
  expect.poll(() => getSiteLogoUrl(siteId)).toBe("")

/** A favicon has been uploaded (any non-empty URL). */
export const expectSiteFaviconSet = (siteId: number) =>
  expect.poll(() => getSiteFaviconUrl(siteId)).toMatch(/.+/)

/** `null` asserts there is no notification title. */
export const expectSiteNotificationTitle = (
  siteId: number,
  title: string | null,
) => expect.poll(() => getSiteNotificationTitle(siteId)).toBe(title)

export const expectSiteNotificationType = (
  siteId: number,
  type: NonNullable<NotificationType>,
) => expect.poll(() => getSiteNotificationType(siteId)).toBe(type)

export const expectNavbarContains = (siteId: number, text: string) =>
  expect
    .poll(async () => (await getNavbarContentJson(siteId)).includes(text))
    .toBe(true)

export const expectNavbarLacks = (siteId: number, text: string) =>
  expect
    .poll(async () => (await getNavbarContentJson(siteId)).includes(text))
    .toBe(false)

export const expectFooterContains = (siteId: number, text: string) =>
  expect
    .poll(async () => (await getFooterContentJson(siteId)).includes(text))
    .toBe(true)

/** `null` asserts there is no live redirect from `source`. */
export const expectRedirectDestination = (
  siteId: number,
  source: string,
  destination: string | null,
) => expect.poll(() => getRedirectDestination(siteId, source)).toBe(destination)

export const expectLiveRedirectCount = (siteId: number, count: number) =>
  expect.poll(() => getLiveRedirectCount(siteId)).toBe(count)

export const expectRedirectDeleted = (siteId: number, source: string) =>
  expect.poll(() => isRedirectLive(siteId, source)).toBe(false)

export const expectSitePublishAuditLog = (siteId: number) =>
  expect.poll(() => hasSitePublishAuditLog(siteId)).toBe(true)
