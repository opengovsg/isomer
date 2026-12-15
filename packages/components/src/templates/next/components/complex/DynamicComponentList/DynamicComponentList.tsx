import type { DynamicComponentListProps } from "~/interfaces"

import { type ContentBlockIndexProps } from "../../../render/contentBlockIndex"
import { DynamicComponentListClient } from "./DynamicComponentListClient"

// `site` holds the whole sitemap; keep it out of the client component's
// props, which are serialized into every page's RSC payload
export const DynamicComponentList = ({
  site: _site,
  ...clientProps
}: DynamicComponentListProps & ContentBlockIndexProps) => (
  <DynamicComponentListClient {...clientProps} />
)
