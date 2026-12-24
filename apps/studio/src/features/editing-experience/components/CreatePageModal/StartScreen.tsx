import type { PropsWithChildren } from "react"
import {
  Box,
  chakra,
  Flex,
  ModalBody,
  ModalHeader,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react"
import { Badge, Button } from "@opengovsg/design-system-react"

import type { PageSource } from "./CreatePageWizardContext"
import { useCreatePageWizard } from "./CreatePageWizardContext"

const move = (transform: string, delay = 0) => ({
  transition: `transform 400ms cubic-bezier(0.34, 1.56, 0.64, 1) ${delay}ms, opacity 300ms ease ${delay}ms`,
  _groupHover: { transform, opacity: 1 },
  _groupFocusVisible: { transform, opacity: 1 },
  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
})

const Line = ({ w, strong }: { w: string; strong?: boolean }) => (
  <Box
    h={strong ? "0.5rem" : "0.25rem"}
    w={w}
    borderRadius="full"
    bg={strong ? "slate.300" : "slate.100"}
  />
)

const Sheet = ({ children }: PropsWithChildren) => (
  <Stack
    spacing="0.5rem"
    w="7rem"
    h="9rem"
    p="0.875rem"
    bg="white"
    borderRadius="0.375rem"
    shadow="md"
  >
    {children}
  </Stack>
)

const ScratchPicture = () => (
  <Box sx={move("translateY(-0.375rem)")}>
    <Sheet>
      <Line w="70%" strong />
      <Flex
        mt="0.5rem"
        flex={1}
        align="center"
        justify="center"
        border="1.5px dashed"
        borderColor="interaction.main-subtle.hover"
        borderRadius="0.25rem"
        color="interaction.main.default"
        fontSize="1.5rem"
        lineHeight={1}
      >
        +
      </Flex>
    </Sheet>
  </Box>
)

const DocumentPicture = () => (
  <Flex align="center" gap="1.25rem">
    <Box transform="rotate(-4deg)" sx={move("rotate(-8deg) translateX(-4px)")}>
      <Sheet>
        <Line w="80%" strong />
        <Line w="100%" />
        <Line w="92%" />
        <Line w="60%" />
        <Line w="50%" strong />
        <Line w="100%" />
        <Line w="75%" />
      </Sheet>
    </Box>
    <Stack spacing="0.5rem" w="8.5rem">
      <Box
        h="2.25rem"
        borderRadius="0.375rem"
        bg="interaction.main.default"
        shadow="sm"
        sx={move("translateX(0.5rem)")}
      />
      <SimpleGrid
        columns={3}
        spacing="0.375rem"
        sx={move("translateX(0.5rem)", 60)}
      >
        {["blue", "green", "yellow"].map((key) => (
          <Box
            key={key}
            h="2.5rem"
            borderRadius="0.375rem"
            bg={
              key === "blue"
                ? "interaction.main-subtle.hover"
                : key === "green"
                  ? "green.200"
                  : "yellow.100"
            }
          />
        ))}
      </SimpleGrid>
      <Stack
        spacing="0.375rem"
        p="0.625rem"
        bg="white"
        borderRadius="0.375rem"
        shadow="sm"
        sx={move("translateX(0.5rem)", 120)}
      >
        <Line w="100%" />
        <Line w="70%" />
      </Stack>
    </Stack>
  </Flex>
)

interface StartCardProps {
  source: PageSource
  title: string
  description: string
  isNew?: boolean
}

const StartCard = ({
  source,
  title,
  description,
  isNew,
  children,
}: PropsWithChildren<StartCardProps>) => {
  const { handleStart } = useCreatePageWizard()
  return (
    <chakra.button
      type="button"
      data-group
      textAlign="left"
      display="flex"
      flexDir="column"
      overflow="hidden"
      bg="white"
      border="1px solid"
      borderColor="base.divider.medium"
      borderRadius="0.75rem"
      transitionProperty="common"
      transitionDuration="normal"
      _hover={{ borderColor: "interaction.main.default", shadow: "md" }}
      _focusVisible={{ boxShadow: "outline" }}
      onClick={() => handleStart(source)}
    >
      <Flex
        aria-hidden
        w="100%"
        h="15rem"
        align="center"
        justify="center"
        bg="interaction.main-subtle.default"
      >
        {children}
      </Flex>
      <Stack p="1.5rem" spacing="0.5rem">
        <Flex align="center" gap="0.5rem">
          <Text as="span" textStyle="h5" color="base.content.strong">
            {title}
          </Text>
          {isNew && (
            <Badge size="xs" variant="subtle">
              New
            </Badge>
          )}
        </Flex>
        <Text as="span" textStyle="body-2" color="base.content.default">
          {description}
        </Text>
      </Stack>
    </chakra.button>
  )
}

export const CreatePageStartScreen = () => {
  const { onClose } = useCreatePageWizard()
  return (
    <>
      <ModalHeader
        color="base.content.strong"
        borderBottom="1px solid"
        borderColor="base.divider.medium"
        py="0.75rem"
      >
        <Flex align="center" justify="space-between">
          <Text>Create a new page</Text>
          <Button variant="clear" onClick={onClose}>
            Cancel
          </Button>
        </Flex>
      </ModalHeader>
      <ModalBody bg="base.canvas.alt" overflow="auto">
        <Stack maxW="56rem" mx="auto" py="10vh" spacing="2rem">
          <Text as="h2" textStyle="h4" color="base.content.strong">
            How do you want to start?
          </Text>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing="1.5rem">
            <StartCard
              source="scratch"
              title="Start from scratch"
              description="Choose a layout, then add blocks one at a time."
            >
              <ScratchPicture />
            </StartCard>
            <StartCard
              source="document"
              title="Start from a document"
              description="Upload a Word document or PDF. We'll turn it into a page and keep your wording."
              isNew
            >
              <DocumentPicture />
            </StartCard>
          </SimpleGrid>
        </Stack>
      </ModalBody>
    </>
  )
}
