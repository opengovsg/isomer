import { chakra } from "@chakra-ui/react"
import { useId } from "react"

// Picture for the "Bar" option: a row of links across the top of the page.
export const TableOfContentsBarIcon = chakra(
  (props: React.SVGProps<SVGSVGElement>) => {
    // Unique per copy, so two pictures on one screen never share a clip id.
    const clipId = useId().split(":").join("")

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="103"
        height="62"
        viewBox="0 0 103 62"
        fill="none"
        aria-hidden
        {...props}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="0.5" y="0.5" width="102" height="61" rx="3.5" />
          </clipPath>
        </defs>
        <rect
          x="0.5"
          y="0.5"
          width="102"
          height="61"
          rx="3.5"
          fill="white"
          stroke="#E5E5E5"
        />
        <rect
          x="1"
          y="1"
          width="101"
          height="14"
          fill="#CECECE"
          clipPath={`url(#${clipId})`}
        />
        <rect x="8" y="6.5" width="14" height="3" rx="1.5" fill="white" />
        <rect x="26" y="6.5" width="14" height="3" rx="1.5" fill="white" />
        <rect x="44" y="6.5" width="14" height="3" rx="1.5" fill="white" />
        <rect x="62" y="6.5" width="14" height="3" rx="1.5" fill="white" />
        <rect x="8" y="22" width="34" height="6" rx="2" fill="#EBEBEB" />
        <rect x="8" y="34" width="80" height="4" rx="2" fill="#EBEBEB" />
        <rect x="8" y="41" width="72" height="4" rx="2" fill="#EBEBEB" />
        <rect x="8" y="48" width="60" height="4" rx="2" fill="#EBEBEB" />
      </svg>
    )
  },
)
