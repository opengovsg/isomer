import { RuleTester } from "oxlint/plugins-dev"

import { useDisclosureRenamedRule } from "./use-disclosure-renamed.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "tsx" } },
})

tester.run("isomer/use-disclosure-renamed", useDisclosureRenamedRule, {
  valid: [
    `
      import { useDisclosure } from "@chakra-ui/react"
      const disclosure = useDisclosure()
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      const {
        isOpen: isDeleteModalOpen,
        onOpen: onDeleteModalOpen,
        onClose: onDeleteModalClose,
      } = useDisclosure()
    `,
    `
      import { useDisclosure } from "@opengovsg/design-system-react"
      const {
        isOpen: isModalOpen,
        onOpen: onModalOpen,
        onClose: onModalClose,
        onToggle: onModalToggle,
        isControlled: isModalControlled,
        getButtonProps: getModalButtonProps,
        getDisclosureProps: getModalDisclosureProps,
      } = useDisclosure({ defaultIsOpen: true })
    `,
    `
      import { useDisclosure as useD } from "@chakra-ui/react"
      const { isOpen: isDrawerOpen, onOpen: onDrawerOpen, onClose: onDrawerClose } = useD()
    `,
    `
      import * as Chakra from "@chakra-ui/react"
      const { isOpen: isMenuOpen, onOpen: onMenuOpen, onClose: onMenuClose } = Chakra.useDisclosure()
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      const modal = useDisclosure()
      const title = modal.isOpen ? "Open" : "Closed"
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      const disclosure = useDisclosure()
      const { isOpen: isPanelOpen, onOpen: onPanelOpen, onClose: onPanelClose } = disclosure
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      const { onToggle: onSidebarToggle } = useDisclosure()
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      let { isOpen: isLetOpen, onOpen: onLetOpen, onClose: onLetClose } = useDisclosure()
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      var { isOpen: isVarOpen } = useDisclosure()
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      const { ...rest } = useDisclosure()
      void rest.isOpen
    `,
    `
      function Example({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
        return null
      }
    `,
    `
      import { Popover } from "@chakra-ui/react"
      export const X = () => <Popover>{({ isOpen, onClose }) => <div />}</Popover>
    `,
    `
      import { useState } from "react"
      const [isOpen, setIsOpen] = useState(false)
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      function First() {
        const disclosure = useDisclosure()
        return disclosure.isOpen
      }
      function Second(disclosure: { isOpen: boolean }) {
        const { isOpen } = disclosure
        return isOpen
      }
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      function Outer() {
        const disclosure = useDisclosure()
        function inner(disclosure: { isOpen: boolean }) {
          const { isOpen } = disclosure
          return isOpen
        }
        return inner({ isOpen: disclosure.isOpen })
      }
    `,
    `
      function Component() {
        function useDisclosure() {
          return { isOpen: false }
        }
        const { isOpen } = useDisclosure()
        return isOpen
      }
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      const disclosure = useDisclosure() as UseDisclosureReturn
      const title = disclosure.isOpen ? "Open" : "Closed"
    `,
  ],
  invalid: [
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { isOpen, onOpen, onClose } = useDisclosure()
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "isOpen" } },
        { messageId: "renameOnDestructure", data: { name: "onOpen" } },
        { messageId: "renameOnDestructure", data: { name: "onClose" } },
      ],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { isOpen: isOpen } = useDisclosure()
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { isOpen: isModalOpen, onOpen, onClose } = useDisclosure()
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "onOpen" } },
        { messageId: "renameOnDestructure", data: { name: "onClose" } },
      ],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { onToggle } = useDisclosure()
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "onToggle" } },
      ],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { getButtonProps, getDisclosureProps } = useDisclosure()
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "getButtonProps" } },
        {
          messageId: "renameOnDestructure",
          data: { name: "getDisclosureProps" },
        },
      ],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { isControlled } = useDisclosure()
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "isControlled" } },
      ],
    },
    {
      code: `
        import { useDisclosure as useD } from "@chakra-ui/react"
        const { isOpen, onOpen, onClose } = useD()
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "isOpen" } },
        { messageId: "renameOnDestructure", data: { name: "onOpen" } },
        { messageId: "renameOnDestructure", data: { name: "onClose" } },
      ],
    },
    {
      code: `
        import * as Chakra from "@chakra-ui/react"
        const { isOpen } = Chakra.useDisclosure()
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const disclosure = useDisclosure()
        const { isOpen, onClose } = disclosure
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "isOpen" } },
        { messageId: "renameOnDestructure", data: { name: "onClose" } },
      ],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        let disclosure = useDisclosure()
        let { onOpen } = disclosure
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "onOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { isOpen, onOpen, ...handlers } = useDisclosure()
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "isOpen" } },
        { messageId: "renameOnDestructure", data: { name: "onOpen" } },
      ],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { "isOpen": isOpen } = useDisclosure()
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { isOpen = false } = useDisclosure()
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        function Outer() {
          const disclosure = useDisclosure()
          function inner() {
            const { isOpen } = disclosure
            return isOpen
          }
          return inner()
        }
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { isOpen } = useDisclosure() as UseDisclosureReturn
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { onOpen } = useDisclosure()!
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "onOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const { onClose } = useDisclosure() satisfies Record<string, unknown>
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "onClose" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const disclosure = useDisclosure() as UseDisclosureReturn
        const { isOpen } = disclosure
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
    {
      code: `
        const { isOpen } = useD()
        import { useDisclosure as useD } from "@chakra-ui/react"
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        function Helper() {
          const { isOpen } = disclosure
          return isOpen
        }
        const disclosure = useDisclosure()
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        let isOpen, onOpen
        ;({ isOpen, onOpen } = useDisclosure())
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "isOpen" } },
        { messageId: "renameOnDestructure", data: { name: "onOpen" } },
      ],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        let disclosure
        disclosure = useDisclosure()
        const { onToggle } = disclosure
      `,
      errors: [
        { messageId: "renameOnDestructure", data: { name: "onToggle" } },
      ],
    },
    {
      code: `
        import { useDisclosure } from "@chakra-ui/react"
        const disclosure = useDisclosure()
        let isOpen
        ;({ isOpen } = disclosure)
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
  ],
})
