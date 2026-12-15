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
      import { useDisclosure } from "@chakra-ui/react"
      const { isOpen: isModalOpen } = useDisclosure({ defaultIsOpen: true })
    `,
    `
      import { useDisclosure } from "@chakra-ui/react"
      const { onToggle } = useDisclosure()
    `,
    `
      function Example({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
        return null
      }
    `,
    `
      import { Popover } from "@chakra-ui/react"
      <Popover>{({ isOpen, onClose }) => <div />}</Popover>
    `,
    `
      import { useState } from "react"
      const [isOpen, setIsOpen] = useState(false)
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
        const {
          isOpen,
          onOpen,
          onClose,
        } = useDisclosure()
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
        const { isOpen } = useDisclosure()
      `,
      errors: [{ messageId: "renameOnDestructure", data: { name: "isOpen" } }],
    },
  ],
})
