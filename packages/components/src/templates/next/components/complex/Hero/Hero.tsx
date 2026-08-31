import type { HeroProps } from "~/interfaces/complex/Hero/Hero"
import { HERO_STYLE } from "~/interfaces/complex/Hero/constants"

import { type ContentBlockIndexProps } from "../../../render/contentBlockIndex"
import { HeroBlock } from "./HeroBlock"
import { HeroCarousel } from "./HeroCarousel"
import { HeroFloating } from "./HeroFloating"
import { HeroGradient } from "./HeroGradient"
import { HeroLargeImage } from "./HeroLargeImage"
import { HeroSearchbar } from "./HeroSearchbar"

type HeroRenderProps = HeroProps & ContentBlockIndexProps

export const Hero = (props: HeroRenderProps) => {
  const { variant } = props
  switch (variant) {
    case HERO_STYLE.gradient.key:
      return <HeroGradient {...props} />
    case HERO_STYLE.block.key:
      return <HeroBlock {...props} />
    case HERO_STYLE.largeImage.key:
      return <HeroLargeImage {...props} />
    case HERO_STYLE.floating.key:
      return <HeroFloating {...props} />
    case HERO_STYLE.searchbar.key:
      return <HeroSearchbar {...props} />
    case HERO_STYLE.carousel.key:
      return <HeroCarousel {...props} />
    default:
      const _exhaustiveCheck: never = variant
      return null
  }
}
