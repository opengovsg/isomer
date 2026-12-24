import type { PropsWithChildren } from "react"
import { Box, Flex, Text } from "@chakra-ui/react"

import { useCreatePageWizard } from "./CreatePageWizardContext"

interface BrowserFrameProps {
  isInteractive: boolean
}

export const BrowserFrame = ({
  isInteractive,
  children,
}: PropsWithChildren<BrowserFrameProps>) => {
  const { formMethods, fullPermalink } = useCreatePageWizard()
  return (
    <Flex
      aria-hidden={!isInteractive}
      direction="column"
      h="100%"
      overflow="hidden"
      borderTopRadius="0.75rem"
      bg="white"
      shadow="lg"
    >
      <Flex
        align="center"
        gap="0.375rem"
        px="1rem"
        py="0.625rem"
        bg="slate.100"
      >
        {["red.300", "yellow.200", "green.300"].map((colour) => (
          <Box
            key={colour}
            boxSize="0.625rem"
            borderRadius="full"
            bg={colour}
          />
        ))}
        <Text
          flex={1}
          ml="0.75rem"
          px="0.75rem"
          py="0.125rem"
          borderRadius="full"
          bg="white"
          textStyle="caption-2"
          color="base.content.medium"
          noOfLines={1}
        >
          {fullPermalink}/{formMethods.getValues("permalink")}
        </Text>
      </Flex>
      <Box position="relative" flex={1} minH={0} overflow="hidden">
        {children}
        {/* Chrome keeps an iframe unscrollable after inert or pointer-events
            is lifted from around it, so cover it instead */}
        {!isInteractive && <Box position="absolute" inset={0} />}
      </Box>
    </Flex>
  )
}
