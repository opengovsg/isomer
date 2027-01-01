import { HStack, Text } from "@chakra-ui/react"
import { Menu } from "@opengovsg/design-system-react"

interface SortMenuProps<Option extends string> {
  options: Record<Option, string>
  value: Option
  onChange: (option: Option) => void
}

export const SortMenu = <Option extends string>({
  options,
  value,
  onChange,
}: SortMenuProps<Option>): JSX.Element => (
  <HStack>
    <Text textStyle="caption-1" color="base.content.default">
      Sort by:
    </Text>
    <Menu size="sm" variant="clear">
      {({ isOpen }) => (
        <>
          <Menu.Button
            variant="clear"
            size="sm"
            p="0"
            minH="auto"
            colorScheme="sub"
            fontSize="0.75rem"
            isOpen={isOpen}
          >
            {options[value]}
          </Menu.Button>
          <Menu.List pt="0.75rem" pb="0.5rem">
            {(Object.entries(options) as [Option, string][]).map(
              ([option, label]) => (
                <Menu.Item key={option} onClick={() => onChange(option)}>
                  {label}
                </Menu.Item>
              ),
            )}
          </Menu.List>
        </>
      )}
    </Menu>
  </HStack>
)
