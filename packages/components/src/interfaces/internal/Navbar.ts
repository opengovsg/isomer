import type { Static } from "@sinclair/typebox"
import type { IsomerPageLayoutType, IsomerSiteProps } from "~/types"
import type { OmitFromUnion } from "~/types/helpers"
import { Type } from "@sinclair/typebox"
import { LINK_HREF_PATTERN } from "~/utils/validation"

import type { ImageClientProps } from "./Image"
import type { LocalSearchProps } from "./LocalSearchInputBox"
import type { NavbarSearchSGInputBoxProps } from "./SearchSGInputBox"
import { IsomerString } from "../primitives/IsomerString"

const NavbarItemSchema = Type.Object({
  name: IsomerString({
    title: "Menu item label",
    maxLength: 80,
  }),
  description: Type.Optional(
    IsomerString({
      title: "Add an optional description",
      maxLength: 270,
    }),
  ),
  url: Type.String({
    title: "Link destination",
    description:
      "You can link an index page, collection, page, or an external link.",
    format: "link",
    pattern: LINK_HREF_PATTERN,
  }),
  items: Type.Optional(
    Type.Array(
      Type.Object({
        name: IsomerString({
          title: "Name of the sub-item",
          maxLength: 80,
        }),
        description: Type.Optional(
          IsomerString({
            title: "Description of the sub-item",
            maxLength: 270,
          }),
        ),
        url: Type.String({
          title: "URL destination of the sub-item",
          format: "link",
          pattern: LINK_HREF_PATTERN,
        }),
      }),
      {
        title: "Sub-items of the navbar item",
        format: "hidden",
        readOnly: true,
      },
    ),
  ),
})

export const NavbarItemsSchema = Type.Object({
  items: Type.Array(NavbarItemSchema, {
    title: "Navbar items",
    description: "List of items to be displayed in the navbar",
    format: "navbar",
    minItems: 1,
    maxItems: 8,
    errorMessage: {
      maxItems: "You can only have up to 8 first-level links.",
    },
  }),
})

export const NavbarAddonsSchema = Type.Object({
  callToAction: Type.Optional(
    Type.Object(
      {
        label: IsomerString({
          title: "Button text",
          maxLength: 25,
        }),
        url: Type.String({
          title: "Button destination",
          description: "You can link a folder, page, or external link.",
          format: "link",
          pattern: LINK_HREF_PATTERN,
        }),
        isPinnedOnMobile: Type.Optional(
          Type.Boolean({
            title: "Pin Call-to-Action on mobile",
            description:
              "Button will appear next to your site logo. Search will move into the menu.",
            default: false,
          }),
        ),
      },
      {
        title: "Primary Call-to-Action",
        description:
          "You can highlight a key Call-to-Action using a prominent button.",
        format: "boxedGroup",
      },
    ),
  ),
  utility: Type.Optional(
    Type.Object(
      {
        label: Type.Optional(
          IsomerString({
            title: "Label for links",
            maxLength: 50,
          }),
        ),
        items: Type.Array(
          Type.Object({
            name: IsomerString({
              title: "Name of the utility link",
              maxLength: 50,
            }),
            url: Type.String({
              title: "URL destination of the utility link",
              format: "link",
              pattern: LINK_HREF_PATTERN,
            }),
          }),
          {
            minItems: 1,
            maxItems: 4,
          },
        ),
      },
      {
        title: "Utility links",
        description:
          "Make frequent actions (like login) easily accessible using utility links.",
        format: "boxedGroup",
      },
    ),
  ),
})

export const NavbarSchema = Type.Composite(
  [NavbarItemsSchema, NavbarAddonsSchema],
  {
    title: "Navbar Schema",
    description:
      "Schema for the navbar component, including items and variants",
  },
)

export type NavbarSchemaType = Static<typeof NavbarSchema>

type BaseNavbarProps = NavbarSchemaType & {
  layout: IsomerPageLayoutType
  search?: LocalSearchProps | NavbarSearchSGInputBoxProps
}

export type NavbarProps = BaseNavbarProps & {
  logoUrl: string
  logoAlt: string
  site: IsomerSiteProps
}

export type NavbarClientProps = OmitFromUnion<BaseNavbarProps, "type"> & {
  imageClientProps: ImageClientProps
}
