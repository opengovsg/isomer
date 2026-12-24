import type { TableOfContentsDisplay } from "@opengovsg/isomer-components"
import { Box, FormControl, Text, VStack } from "@chakra-ui/react"
import { FormLabel, Radio } from "@opengovsg/design-system-react"
import { TABLE_OF_CONTENTS_DISPLAY_OPTIONS } from "@opengovsg/isomer-components"
import { NewFeatureBadge } from "~/features/editing-experience/components/shared/NewFeatureBadge"

import { TableOfContentsBarIcon } from "./TableOfContentsBarIcon"
import { TableOfContentsBoxIcon } from "./TableOfContentsBoxIcon"

interface TableOfContentsDisplayFieldProps {
  value: TableOfContentsDisplay
  onChange: (value: TableOfContentsDisplay) => void
}

// Picture options laid out like the hero banner's Image position.
export const TableOfContentsDisplayField = ({
  value,
  onChange,
}: TableOfContentsDisplayFieldProps) => {
  return (
    <VStack align="stretch" gap="1rem" w="full">
      <FormControl isRequired gap="0.5rem">
        <FormLabel description="Short headings of a few words show as a row. Long or many headings show as a menu.">
          Show as
        </FormLabel>
        <Radio.RadioGroup
          display="flex"
          flexDir="row"
          gap={2}
          value={value}
          onChange={(nextValue) => {
            onChange(nextValue as TableOfContentsDisplay)
          }}
        >
          <Radio
            value={TABLE_OF_CONTENTS_DISPLAY_OPTIONS.Box}
            allowDeselect={false}
            size="sm"
          >
            Box
            <Box mt="0.625rem">
              <TableOfContentsBoxIcon />
            </Box>
          </Radio>
          <Radio
            value={TABLE_OF_CONTENTS_DISPLAY_OPTIONS.Bar}
            allowDeselect={false}
            size="sm"
          >
            Bar
            {/* Inline so it sits on the caption's line, as on new block options. */}
            <NewFeatureBadge ml="0.5rem" verticalAlign="middle" />
            <Box mt="0.625rem">
              <TableOfContentsBarIcon />
            </Box>
          </Radio>
        </Radio.RadioGroup>
      </FormControl>
      <Text textStyle="body-2" color="base.content.medium">
        Applies to every page with a table of contents. Only admins can change
        this.
      </Text>
    </VStack>
  )
}
