import type { BoxProps } from "@chakra-ui/react"
import { Box, chakra, Flex, Icon } from "@chakra-ui/react"
import { TouchableTooltip } from "@opengovsg/design-system-react"
import { BiPlus } from "react-icons/bi"

interface BlockInsertControlProps {
  label: string
  edge: "top" | "bottom"
  onInsert: () => void
}

export const BlockInsertControl = ({
  label,
  edge,
  onInsert,
}: BlockInsertControlProps) => {
  const position: BoxProps =
    edge === "top" ? { top: "-0.875rem" } : { bottom: "-0.875rem" }

  return (
    <Box
      position="absolute"
      left="0"
      right="0"
      h="1.75rem"
      zIndex={2}
      {...position}
    >
      <TouchableTooltip
        label={label}
        wrapperStyles={{ width: "100%", height: "100%", display: "flex" }}
      >
        <chakra.button
          type="button"
          aria-label={label}
          opacity={0}
          w="100%"
          h="100%"
          display="flex"
          alignItems="center"
          justifyContent="center"
          cursor="pointer"
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            onInsert()
          }}
          onPointerDown={(event) => {
            event.stopPropagation()
          }}
          _hover={{ opacity: 1 }}
          _focusVisible={{ opacity: 1 }}
          sx={{
            "@media (pointer: coarse)": {
              opacity: 0.45,
            },
          }}
        >
          <Box
            position="absolute"
            left="0"
            right="0"
            h="2px"
            bg="interaction.main.default"
          />
          <Flex
            position="relative"
            boxSize="1.25rem"
            borderRadius="full"
            bg="white"
            border="2px solid"
            borderColor="interaction.main.default"
            align="center"
            justify="center"
            color="interaction.main.default"
          >
            <Icon as={BiPlus} boxSize="0.875rem" />
          </Flex>
        </chakra.button>
      </TouchableTooltip>
    </Box>
  )
}
