import type {
  ControlElement,
  LayoutProps,
  RankedTester,
  VerticalLayout,
} from "@jsonforms/core"
import type { InfoCardsProps } from "@opengovsg/isomer-components"
import {
  Box,
  FormControl,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
  useDisclosure,
} from "@chakra-ui/react"
import { composePaths, rankWith, update } from "@jsonforms/core"
import {
  JsonFormsDispatch,
  useJsonForms,
  withJsonFormsLayoutProps,
} from "@jsonforms/react"
import {
  Button,
  FormLabel,
  ModalCloseButton,
  Radio,
} from "@opengovsg/design-system-react"
import {
  INFOCARDS_CAROUSEL_MAX_CARDS,
  INFOCARDS_DISPLAY,
  INFOCARDS_LAYOUT_FORMAT,
} from "@opengovsg/isomer-components"
import { IconInfoCardsCarousel, IconInfoCardsWrap } from "~/components/icons"
import { JSON_FORMS_RANKING } from "~/constants/formBuilder"
import { NewFeatureBadge } from "~/features/editing-experience/components/shared/NewFeatureBadge"

const DISPLAY_SCOPE = "#/properties/display"
const MAX_COLUMNS_SCOPE = "#/properties/maxColumns"

export const jsonFormsInfoCardsLayoutTester: RankedTester = rankWith(
  JSON_FORMS_RANKING.InfoCardsLayoutRenderer,
  (uischema, schema) =>
    uischema.type === "VerticalLayout" &&
    schema.format === INFOCARDS_LAYOUT_FORMAT,
)

function JsonFormsInfoCardsLayout({
  uischema,
  schema,
  path,
  data,
  enabled,
  renderers,
  cells,
}: LayoutProps) {
  const { dispatch } = useJsonForms()
  const { elements } = uischema as VerticalLayout
  const { display, cards } = data as Pick<InfoCardsProps, "display" | "cards">
  const {
    isOpen: isTooManyCardsModalOpen,
    onOpen: onTooManyCardsModalOpen,
    onClose: onTooManyCardsModalClose,
  } = useDisclosure()
  const cardsToRemove = (cards?.length ?? 0) - INFOCARDS_CAROUSEL_MAX_CARDS
  const cardsPath = composePaths(path, "cards")
  const visibleElements = elements.filter((element) => {
    const scope = (element as ControlElement).scope
    if (scope === DISPLAY_SCOPE) return false
    if (display === INFOCARDS_DISPLAY.carousel && scope === MAX_COLUMNS_SCOPE) {
      return false
    }
    return true
  })
  const selectedDisplay = display ?? INFOCARDS_DISPLAY.wrap

  return (
    <Box w="100%" display="flex" flexDirection="column" gap="1.25rem">
      <FormControl isRequired isDisabled={enabled === false} gap="0.5rem">
        <FormLabel description="Applies when there are more cards than fit on one line.">
          Cards layout
        </FormLabel>
        <Radio.RadioGroup
          display="flex"
          flexDir="row"
          alignItems="flex-start"
          gap={2}
          value={selectedDisplay}
          isDisabled={enabled === false}
          onChange={(value) => {
            const exceedsCarouselLimit =
              value === INFOCARDS_DISPLAY.carousel && cardsToRemove > 0
            if (exceedsCarouselLimit) {
              onTooManyCardsModalOpen()
              return
            }
            dispatch?.(update(composePaths(path, "display"), () => value))
          }}
        >
          <Box flex="1 1 auto" minW="max-content">
            <Radio
              value={INFOCARDS_DISPLAY.wrap}
              allowDeselect={false}
              size="sm"
              alignItems="flex-start"
            >
              <Box
                as="span"
                display="inline"
                lineHeight="1.25rem"
                whiteSpace="nowrap"
              >
                Wrap to the next line
              </Box>
              <Box mt="0.625rem">
                <IconInfoCardsWrap />
              </Box>
            </Radio>
          </Box>
          <Box flex="1 1 auto" minW="max-content">
            <Radio
              value={INFOCARDS_DISPLAY.carousel}
              allowDeselect={false}
              size="sm"
              alignItems="flex-start"
            >
              <Box
                as="span"
                display="inline-flex"
                alignItems="center"
                lineHeight="1.25rem"
                whiteSpace="nowrap"
              >
                Show as a carousel
                <NewFeatureBadge ml="0.25rem" />
              </Box>
              <Box mt="0.625rem">
                <IconInfoCardsCarousel />
              </Box>
            </Radio>
          </Box>
        </Radio.RadioGroup>
      </FormControl>
      {visibleElements.map((element, index) => (
        <JsonFormsDispatch
          key={`${path}-${index}`}
          uischema={element}
          schema={schema}
          path={path}
          enabled={enabled}
          renderers={renderers}
          cells={cells}
        />
      ))}
      {/* Returning focus to the radio on close scrolls it back into view,
          cancelling the "Go to cards" scroll */}
      <Modal
        isOpen={isTooManyCardsModalOpen}
        onClose={onTooManyCardsModalClose}
        returnFocusOnClose={false}
      >
        <ModalOverlay />
        <ModalContent>
          <ModalHeader mr="3.5rem">Too many cards for a carousel</ModalHeader>
          <ModalCloseButton size="lg" />
          <ModalBody>
            <Text textStyle="body-1">
              A carousel can have up to {INFOCARDS_CAROUSEL_MAX_CARDS} cards.
              Remove {cardsToRemove} {cardsToRemove === 1 ? "card" : "cards"} to
              use it.
            </Text>
          </ModalBody>
          <ModalFooter>
            <Button
              onClick={() => {
                onTooManyCardsModalClose()
                const cardsElement = document.querySelector<HTMLElement>(
                  `[data-path="${cardsPath}"]`,
                )
                if (!cardsElement) return
                cardsElement.tabIndex = -1
                cardsElement.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                })
                cardsElement.focus({ preventScroll: true })
              }}
            >
              Go to cards
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  )
}

export default withJsonFormsLayoutProps(JsonFormsInfoCardsLayout)
