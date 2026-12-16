import type { SupportedIconName } from "~/common/icon-names"
import type { HeroGradientQuickLinksProps } from "~/interfaces/complex/Hero/Hero"
import { BiRightArrowAlt } from "~/common/clientBoxicons"
import { SUPPORTED_ICONS_MAP } from "~/common/icons"
import { tv } from "~/lib/tv"
import { getHeadingTag } from "~/utils/getHeadingTag"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"
import { isExternalUrl } from "~/utils/isExternalUrl"
import { groupFocusVisibleHighlight } from "~/utils/tailwind"

import { Link } from "../../../../internal/Link"

const createStyles = tv({
  slots: {
    root: "group flex flex-col items-start gap-3 text-left outline-0",
    icon: "h-auto w-6 text-base-content-strong group-hover:text-brand-interaction",
    title: [
      groupFocusVisibleHighlight(),
      "prose-headline-lg-semibold text-base-content-strong",
    ],
    description: "prose-body-base text-base-content",
    buttonIcon:
      "mb-0.5 ml-1 inline text-[1.375rem] transition ease-in group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0",
  },
  variants: {
    isExternalLink: {
      true: {
        buttonIcon: "rotate-[-45deg]",
      },
    },
    hasLink: {
      true: {
        title: "group-hover:text-brand-interaction",
      },
    },
  },
})

const styles = createStyles()

const ItemIcon = ({ icon }: { icon: SupportedIconName }) => {
  const Icon = SUPPORTED_ICONS_MAP[icon]

  return <Icon aria-hidden className={styles.icon()} />
}

interface QuickLinksItemProps {
  item: HeroGradientQuickLinksProps["actions"]["items"][number]
  showIcon: HeroGradientQuickLinksProps["actions"]["showIcon"]
  site: HeroGradientQuickLinksProps["site"]
  headingLevel: HeroGradientQuickLinksProps["headingLevel"]
}

export const QuickLinksItem = ({
  item,
  showIcon,
  site,
  headingLevel,
}: QuickLinksItemProps) => {
  const { title, icon, description, buttonUrl } = item
  const trimmedTitle = title.trim()
  const hasLink = Boolean(buttonUrl)
  const isExternalLink = isExternalUrl(buttonUrl)
  const TitleTag = getHeadingTag(headingLevel)

  return (
    <Link
      href={getReferenceLinkHref(
        buttonUrl,
        site.siteMapArray,
        site.assetsBaseUrl,
      )}
      className={styles.root()}
      isExternal={isExternalLink}
    >
      {showIcon ? <ItemIcon icon={icon} /> : null}

      {trimmedTitle ? (
        <TitleTag className={styles.title({ hasLink })}>
          {trimmedTitle}
          {hasLink ? (
            <BiRightArrowAlt
              aria-hidden
              className={styles.buttonIcon({
                isExternalLink,
              })}
            />
          ) : null}
        </TitleTag>
      ) : null}

      {description ? (
        <p className={styles.description()}>{description}</p>
      ) : null}
    </Link>
  )
}
