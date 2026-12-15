import { Link, Text } from "@chakra-ui/react"
import NextLink from "next/link"
import { NewFeatureBadge } from "~/features/editing-experience/components/shared/NewFeatureBadge"

interface SettingsItemProps {
  label: string
  href: string
  isActive?: boolean
  // Shows the "New" badge beside the label, as on new block options.
  isNew?: boolean
}

const SettingsItemLabel = ({
  label,
  isNew,
}: Pick<SettingsItemProps, "label" | "isNew">) =>
  // The badge stays on the line with the label's last word, so a label that
  // wraps never leaves the badge alone on a line or pushed to the far edge.
  isNew ? (
    <>
      {label.slice(0, label.lastIndexOf(" ") + 1)}
      <Text as="span" whiteSpace="nowrap">
        {label.slice(label.lastIndexOf(" ") + 1)}
        <NewFeatureBadge ml="0.5rem" verticalAlign="middle" />
      </Text>
    </>
  ) : (
    <>{label}</>
  )

export const SettingsItem = ({
  isActive,
  label,
  href,
  isNew,
}: SettingsItemProps) => {
  if (isActive) {
    return (
      <Text
        textStyle="subhead-2"
        aria-current="page"
        textColor="interaction.main.default"
        px="0.5rem"
        py="0.25rem"
        w="100%"
      >
        <SettingsItemLabel label={label} isNew={isNew} />
      </Text>
    )
  }

  return (
    <Link
      as={NextLink}
      variant="inline"
      href={href}
      textDecoration="none"
      px="0.5rem"
      py="0.25rem"
      w="100%"
      _hover={{
        bgColor: "interaction.muted.main.hover",
      }}
    >
      <Text textStyle="subhead-2" textColor={"base.content.default"}>
        <SettingsItemLabel label={label} isNew={isNew} />
      </Text>
    </Link>
  )
}
