import type { ContactInformationProps } from "~/interfaces"
import { DATA_SOURCE_TYPE } from "~/interfaces/integration/dataSource"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"

import { DgsContactInformation } from "./DgsContactInformation"
import { NativeContactInformation } from "./NativeContactInformation"

export const ContactInformation = ({
  dataSource,
  ...rest
}: ContactInformationProps) => {
  const { url, site, ...uiRest } = rest as Omit<
    ContactInformationProps,
    "dataSource"
  >
  const uiProps = {
    ...uiRest,
    referenceLinkHref: getReferenceLinkHref(
      url,
      site.siteMapArray,
      site.assetsBaseUrl,
    ),
  }

  // For backward compatibility, where dataSource is not provided,
  if (!dataSource) {
    return <NativeContactInformation {...uiProps} />
  }

  const { type } = dataSource
  switch (type) {
    case DATA_SOURCE_TYPE.native:
      return <NativeContactInformation {...uiProps} />
    case DATA_SOURCE_TYPE.dgs:
      return <DgsContactInformation dataSource={dataSource} {...uiProps} />
    default:
      const _exhaustiveCheck: never = type
      return _exhaustiveCheck
  }
}
