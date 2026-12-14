import type { BoxProps } from "@chakra-ui/react"
import { Box, chakra, Flex, Icon, Tooltip } from "@chakra-ui/react"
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
    edge === "top" ? { top: "-0.3125rem" } : { bottom: "-0.3125rem" }

  return (
    <Tooltip hasArrow label={label} placement="top">
      <chakra.button
        type="button"
        aria-label={label}
        position="absolute"
        left="0"
        right="0"
        h="0.625rem"
        zIndex={2}
        opacity={0}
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
        {...position}
      >
        <Box
          position="absolute"
          left="0"
          right="0"
          h="2px"
          bg="interaction.main.default"
          pointerEvents="none"
        />
        <Flex
          position="relative"
          boxSize="1.5rem"
          borderRadius="full"
          bg="interaction.main.default"
          border="2px solid"
          borderColor="white"
          align="center"
          justify="center"
          color="white"
          pointerEvents="none"
        >
          <Icon as={BiPlus} boxSize="1rem" />
        </Flex>
      </chakra.button>
    </Tooltip>
  )
}
