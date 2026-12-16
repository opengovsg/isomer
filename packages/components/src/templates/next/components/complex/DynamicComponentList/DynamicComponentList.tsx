import type { DynamicComponentListProps } from "~/interfaces"

import { DynamicComponentListClient } from "./DynamicComponentListClient"

// `site` holds the whole sitemap; keep it out of the client component's
// props, which are serialized into every page's RSC payload
export const DynamicComponentList = ({
  site: _site,
  ...clientProps
}: DynamicComponentListProps) => <DynamicComponentListClient {...clientProps} />
