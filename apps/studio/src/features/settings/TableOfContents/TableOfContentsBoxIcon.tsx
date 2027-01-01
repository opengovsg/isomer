import { chakra } from "@chakra-ui/react"

// Picture for the "Box" option: the original block above the page content.
export const TableOfContentsBoxIcon = chakra(
  (props: React.SVGProps<SVGSVGElement>) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="103"
      height="62"
      viewBox="0 0 103 62"
      fill="none"
      aria-hidden
      {...props}
    >
      <rect
        x="0.5"
        y="0.5"
        width="102"
        height="61"
        rx="3.5"
        fill="white"
        stroke="#E5E5E5"
      />
      <rect x="8" y="8" width="34" height="6" rx="2" fill="#EBEBEB" />
      <rect x="8" y="19" width="56" height="21" rx="2" fill="#CECECE" />
      <rect x="13" y="24" width="24" height="3" rx="1.5" fill="white" />
      <rect x="13" y="31" width="32" height="3" rx="1.5" fill="white" />
      <rect x="8" y="46" width="80" height="4" rx="2" fill="#EBEBEB" />
      <rect x="8" y="53" width="60" height="4" rx="2" fill="#EBEBEB" />
    </svg>
  ),
)
