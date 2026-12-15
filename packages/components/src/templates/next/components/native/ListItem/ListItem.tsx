import type { ListItemProps } from "~/interfaces"

import { OrderedList } from "../OrderedList"
import { Paragraph } from "../Paragraph"
import { UnorderedList } from "../UnorderedList"

export const ListItem = ({ content, level, site }: ListItemProps) => {
  return (
    // Only the first paragraph sits beside the marker; later ones are unnumbered paragraphs.
    <li className="my-3 pl-2 [&_>_p:first-of-type]:inline [&_>_p:not(:first-of-type)]:mt-3">
      {content.map((item, index) => {
        if (item.type === "paragraph") {
          return <Paragraph key={index} {...item} site={site} />
        } else if (item.type === "orderedList") {
          return (
            <OrderedList
              key={index}
              {...item}
              level={!!level ? level + 1 : 1}
              site={site}
            />
          )
        } else if (item.type === "unorderedList") {
          return (
            <UnorderedList
              key={index}
              {...item}
              level={!!level ? level + 1 : 1}
              site={site}
            />
          )
        } else {
          const _: never = item
          return <></>
        }
      })}
    </li>
  )
}
