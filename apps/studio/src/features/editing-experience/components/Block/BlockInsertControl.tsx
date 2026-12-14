import type { BoxProps } from "@chakra-ui/react"
import { Box, chakra, Icon, Tooltip } from "@chakra-ui/react"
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
  // Center a 1.5rem control on the gap. The previous 0.625rem strip left the
  // visible plus hanging outside the button, so clicks on the circle hit the
  // neighboring card.
  const position: BoxProps =
    edge === "top" ? { top: "-0.75rem" } : { bottom: "-0.75rem" }

  const insert = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    onInsert()
  }

  return (
    <Box
      position="absolute"
      left="0"
      right="0"
      h="1.5rem"
      zIndex={2}
      pointerEvents="none"
      display="flex"
      alignItems="center"
      justifyContent="center"
      opacity={0}
      _hover={{ opacity: 1 }}
      _focusWithin={{ opacity: 1 }}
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
        top="50%"
        transform="translateY(-50%)"
        h="2px"
        bg="interaction.main.default"
        pointerEvents="none"
      />
      <Box
        position="absolute"
        left="0"
        right="0"
        top="50%"
        transform="translateY(-50%)"
        h="0.625rem"
        cursor="pointer"
        pointerEvents="auto"
        onClick={insert}
        onPointerDown={(event) => {
          event.stopPropagation()
        }}
      />
      <Tooltip hasArrow label={label} placement="top">
        <chakra.button
          type="button"
          aria-label={label}
          position="relative"
          boxSize="1.5rem"
          borderRadius="full"
          bg="interaction.main.default"
          border="2px solid"
          borderColor="white"
          display="flex"
          alignItems="center"
          justifyContent="center"
          color="white"
          cursor="pointer"
          pointerEvents="auto"
          onClick={insert}
          onPointerDown={(event) => {
            event.stopPropagation()
          }}
        >
          <Icon as={BiPlus} boxSize="1rem" />
        </chakra.button>
      </Tooltip>
    </Box>
  )
}
