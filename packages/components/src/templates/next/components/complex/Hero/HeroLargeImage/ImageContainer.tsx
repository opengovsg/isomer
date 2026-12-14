"use client"

import type { ImageClientProps } from "~/interfaces"
import { useEffect, useRef, useState } from "react"

import { ImageClient } from "../../../internal/ImageClient"
import { ScrollForMoreButton } from "./ScrollForMoreButton"

interface ImageContainerProps {
  imageSrc: ImageClientProps["src"]
  imageAlt: ImageClientProps["alt"]
  assetsBaseUrl: ImageClientProps["assetsBaseUrl"]
  objectPosition?: ImageClientProps["objectPosition"]
}

// Arbitrary threshold to prevent the button from showing too early
const SCROLL_THRESHOLD = 120

export const ImageContainer = ({
  imageSrc,
  imageAlt,
  assetsBaseUrl,
  objectPosition,
}: ImageContainerProps) => {
  const imageRef = useRef<HTMLImageElement>(null)
  const [isFixed, setIsFixed] = useState(false)
  const [shouldShowButton, setShouldShowButton] = useState(false)

  // Studio's preview renders the page into an iframe, so this code runs in
  // Studio's window. Use the window the image is actually drawn in.
  const getImageWindow = () =>
    imageRef.current?.ownerDocument.defaultView ?? window

  const handleScroll = () => {
    if (!imageRef.current) return

    const imageRect = imageRef.current.getBoundingClientRect()
    const viewportHeight = getImageWindow().innerHeight

    if (imageRect.top + SCROLL_THRESHOLD >= viewportHeight) {
      setShouldShowButton(false)
      return
    } else {
      setShouldShowButton(true)
    }

    const imageBottom = imageRect.bottom
    setIsFixed(imageBottom > viewportHeight + 1)
  }

  useEffect(() => {
    // to not render during static site generation on the server
    if (typeof window === "undefined") return

    const imageWindow = getImageWindow()
    imageWindow.addEventListener("scroll", handleScroll, { passive: true })
    imageWindow.addEventListener("resize", handleScroll)
    handleScroll()

    return () => {
      imageWindow.removeEventListener("scroll", handleScroll)
      imageWindow.removeEventListener("resize", handleScroll)
    }
  }, [])

  return (
    <div className="relative w-full">
      <ImageClient
        ref={imageRef}
        src={imageSrc}
        alt={imageAlt}
        width="100%"
        className="aspect-square max-h-[60rem] w-full object-cover object-center md:aspect-[2/1]"
        objectPosition={objectPosition}
        assetsBaseUrl={assetsBaseUrl}
        lazyLoading={false} // hero is always above the fold
      />
      {shouldShowButton && <ScrollForMoreButton isFixed={isFixed} />}
    </div>
  )
}
