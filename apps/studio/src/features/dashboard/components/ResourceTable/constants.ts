import type { ResourceStatusFilterOption } from "~/schemas/resource"

export const RESOURCE_TABLE_STATUS_FILTER_OPTIONS: Record<
  ResourceStatusFilterOption,
  string
> = {
  live: "Published",
  notLive: "Unpublished",
  scheduledToPublish: "Scheduled to publish",
  scheduledToUnpublish: "Scheduled to unpublish",
  hasDraft: "Draft",
}
