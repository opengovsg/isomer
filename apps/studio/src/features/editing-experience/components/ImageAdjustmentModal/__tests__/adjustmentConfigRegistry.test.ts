import type {
  IsomerComponent,
  IsomerPageLayoutType,
  IsomerSiteProps,
} from "@opengovsg/isomer-components"
import { renderComponent } from "@opengovsg/isomer-components"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import type {
  AdjustmentConfig,
  AdjustmentPreviewContext,
  AdjustmentRenderContext,
} from "../AdjustmentConfig"
import {
  INTENTIONALLY_NOT_ADJUSTABLE,
  resolveAdjustmentConfig as resolveAdjustmentConfigTyped,
} from "../adjustmentConfigRegistry"

// Fixtures are partial blocks, so cast once here.
const resolveAdjustmentConfig = (args: {
  block: unknown
  fieldName: string
  context?: AdjustmentRenderContext
}) =>
  resolveAdjustmentConfigTyped({
    ...args,
    block: args.block as IsomerComponent | undefined,
  })

// Mirrors AdjustmentPreview's PREVIEW_SITE_STUB.
const SITE_STUB = {
  assetsBaseUrl: "",
  siteMapArray: [],
} as unknown as IsomerSiteProps

const renderBlockHtml = (
  component: unknown,
  layout: IsomerPageLayoutType,
): string =>
  renderToStaticMarkup(
    renderComponent({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      component: component as any,
      layout,
      site: SITE_STUB,
      permalink: "",
      headingLevel: 1,
    }),
  )

// Runs a config's preview builder the way AdjustmentPreview does. The edited
// image is always "/edited.png".
const buildPreview = (
  config: AdjustmentConfig | undefined,
  ctx: Partial<Omit<AdjustmentPreviewContext, "block">> & {
    block: unknown
    fieldHost: Record<string, unknown>
  },
) =>
  config?.buildPreview?.({
    itemIndex: undefined,
    imageFieldName: config.imageField,
    adjustedSrc: "/edited.png",
    adjustment: undefined,
    objectFit: "cover",
    ...ctx,
    block: ctx.block as IsomerComponent,
  })

// The preview's static HTML, wrapper included.
const previewHtml = (
  built: ReturnType<typeof buildPreview>,
  layout: IsomerPageLayoutType = "content",
): string => {
  if (!built) return ""
  const node = renderComponent({
    component: built.component,
    layout,
    site: SITE_STUB,
    permalink: "",
    headingLevel: 1,
  })
  return renderToStaticMarkup(built.wrapPreview?.(node) ?? node)
}

describe("resolveAdjustmentConfig", () => {
  it("returns undefined for components not yet wired", () => {
    // Arrange / Act / Assert
    expect(
      resolveAdjustmentConfig({ block: { type: "prose" }, fieldName: "image" }),
    ).toBeUndefined()
    expect(
      resolveAdjustmentConfig({ block: null, fieldName: "image" }),
    ).toBeUndefined()
  })

  it("returns undefined for an unregistered field name on an otherwise-registered block", () => {
    // Arrange / Act / Assert
    expect(
      resolveAdjustmentConfig({
        block: { type: "hero", variant: "floating" },
        fieldName: "someOtherField",
      }),
    ).toBeUndefined()
    expect(
      resolveAdjustmentConfig({
        block: { type: "infocards", variant: "cardsWithImages" },
        fieldName: "someOtherField",
      }),
    ).toBeUndefined()
  })

  // Tier D components have image fields but must never offer Adjust. No
  // config means JsonFormsImageControl hides the entry point.
  describe("Tier D (preserve-only) blocks resolve no config", () => {
    const tierDBlocks = [
      ...INTENTIONALLY_NOT_ADJUSTABLE.map((type) => ({ type })),
    ]
    for (const block of tierDBlocks) {
      it(`returns undefined for "${block.type}"`, () => {
        // Arrange / Act / Assert
        expect(
          resolveAdjustmentConfig({ block, fieldName: "src" }),
        ).toBeUndefined()
      })
    }
  })

  // Native Image block: the one block that offers a free-form crop with no
  // focal point — it renders at its own cropped aspect ratio, so nothing
  // cover-fits and an anchor would have nothing to anchor. Lock in custom/no-focal
  // and that it previews the real component (not the framed approximation).
  describe("image", () => {
    const config = resolveAdjustmentConfig({
      block: { type: "image" },
      fieldName: "src",
    })

    it("resolves a custom-crop, no-focal config", () => {
      // Arrange / Act / Assert
      expect(config).toBeDefined()
      expect(config?.cropMode).toBe("custom")
      expect(config?.focalEnabled).toBe(false)
      expect(config?.lockedRatios).toBeUndefined()
      expect(config?.skipRealComponentPreview).toBeFalsy()
      expect(config?.previewStates.length).toBeGreaterThan(0)
    })
  })

  // ImageGallery: array-nested, always letterboxed (object-contain). Crop
  // is offered but there's no focal (nothing cover-fits), and the preview uses
  // the framed approximation with a contain fit (the real component renders the
  // whole gallery, not the single image being edited).
  describe("imagegallery", () => {
    const config = resolveAdjustmentConfig({
      block: { type: "imagegallery" },
      fieldName: "src",
    })

    it("resolves a custom-crop, no-focal, contain-preview config", () => {
      // Arrange / Act / Assert
      expect(config).toBeDefined()
      expect(config?.cropMode).toBe("custom")
      expect(config?.focalEnabled).toBe(false)
      expect(config?.lockedRatios).toBeUndefined()
      // Array-nested: preview the single image framed, not the whole gallery.
      expect(config?.skipRealComponentPreview).toBe(true)
      // Always letterboxed → the preview must contain, never cover.
      expect(config?.previewObjectFitFor?.({})).toBe("contain")
    })
  })

  describe("hero:floating", () => {
    const config = resolveAdjustmentConfig({
      block: { type: "hero", variant: "floating" },
      fieldName: "backgroundUrl",
    })

    // The floating text card overlaps the image by a different amount at each
    // breakpoint (-1.5rem below md, -10rem at md, -17.85rem at lg), so the
    // preview must exercise all three regimes — a single desktop state would
    // hide how much the card covers the subject on mobile/tablet.
    it("previews all three responsive breakpoint regimes", () => {
      // Arrange / Act / Assert
      expect(config).toBeDefined()
      expect(config?.previewStates.map((s) => s.viewportWidth)).toEqual([
        375, 768, 1280,
      ])
    })
  })

  describe("timeline (entry image, conditional Fit/Fill like InfoCards)", () => {
    const config = resolveAdjustmentConfig({
      block: { type: "timeline" },
      fieldName: "imageSrc",
    })

    it("resolves a crop+focal config that owns the entry's imageFit", () => {
      expect(config?.componentType).toBe("timeline")
      expect(config?.cropMode).toBe("custom")
      expect(config?.focalEnabled).toBe(true)
      expect(config?.ownsImageFitField).toBe(true)
    })

    it("uses the framed 3:2 preview, since the block renders every entry", () => {
      expect(config?.skipRealComponentPreview).toBe(true)
      expect(config?.previewStates.map((state) => state.aspectRatio)).toEqual([
        { width: 3, height: 2 },
        { width: 3, height: 2 },
        { width: 3, height: 2 },
      ])
    })

    it("resolves nothing for the entry's other fields", () => {
      expect(
        resolveAdjustmentConfig({
          block: { type: "timeline" },
          fieldName: "imageCaption",
        }),
      ).toBeUndefined()
    })
  })

  describe("infocards (Tier C — conditional Fit/Fill)", () => {
    const withImages = resolveAdjustmentConfig({
      block: { type: "infocards", variant: "cardsWithImages" },
      fieldName: "imageUrl",
    })
    const fullImage = resolveAdjustmentConfig({
      block: { type: "infocards", variant: "cardsWithFullImages" },
      fieldName: "imageUrl",
    })

    it("resolves a crop+focal config for both image variants", () => {
      // Arrange / Act / Assert
      for (const config of [withImages, fullImage]) {
        expect(config).toBeDefined()
        expect(config?.cropMode).toBe("custom")
        expect(config?.focalEnabled).toBe(true)
        // Array-nested field: both variants render the real edited card, not a
        // hand-built approximation — every other wired component gets a real preview too.
        expect(config?.skipRealComponentPreview).toBeFalsy()
        expect(config?.buildPreview).toBeTypeOf("function")
      }
    })

    it("does not resolve for the no-image variant", () => {
      // Arrange / Act / Assert
      expect(
        resolveAdjustmentConfig({
          block: { type: "infocards", variant: "cardsWithoutImages" },
          fieldName: "imageUrl",
        }),
      ).toBeUndefined()
    })

    it("previews only the edited card, keeping maxColumns/variant and dropping section chrome", () => {
      // Arrange
      const originalCard = { imageUrl: "/old.png" }
      const block = {
        type: "infocards",
        variant: "cardsWithImages",
        title: "Section title",
        subtitle: "Section subtitle",
        label: "See all",
        url: "/some-link",
        maxColumns: "3",
        cards: [originalCard, { imageUrl: "/other.png" }],
      }

      // Act
      const preview = buildPreview(withImages, {
        block,
        fieldHost: originalCard,
      })!.component as Record<string, unknown>

      // Assert
      expect(preview.cards).toEqual([
        { imageUrl: "/edited.png", imageFit: "cover" },
      ])
      expect(preview.title).toBe("")
      expect(preview.subtitle).toBeUndefined()
      expect(preview.label).toBeUndefined()
      expect(preview.url).toBeUndefined()
      // Non-chrome fields (needed by the real renderer) pass through untouched.
      expect(preview.maxColumns).toBe("3")
      expect(preview.variant).toBe("cardsWithImages")
    })

    it("renders only the card being edited (not the first card) for real", () => {
      // Arrange
      const cardA = { imageUrl: "/a.png", imageAlt: "a", title: "Card A" }
      const cardB = { imageUrl: "/b.png", imageAlt: "b", title: "Card B" }
      const cardC = { imageUrl: "/c.png", imageAlt: "c", title: "Card C" }
      const block = {
        type: "infocards",
        variant: "cardsWithImages",
        maxColumns: "3",
        layout: "content",
        cards: [cardA, cardB, cardC],
      }

      // Act
      const html = previewHtml(
        buildPreview(withImages, { block, fieldHost: cardB }),
      )

      // Assert
      expect(html.match(/<img/g)).toHaveLength(1)
      expect(html).toContain("/edited.png")
      expect(html).toContain("Card B")
      expect(html).not.toContain("Card A")
      expect(html).not.toContain("Card C")
    })

    it("the full-image variant renders the real title + gradient overlay for real", () => {
      // Arrange
      const card = { imageUrl: "/a.png", imageAlt: "a", title: "Real title" }
      const block = {
        type: "infocards",
        variant: "cardsWithFullImages",
        maxColumns: "3",
        layout: "content",
        cards: [card],
      }

      // Act
      const html = previewHtml(
        buildPreview(fullImage, { block, fieldHost: card }),
      )

      // Assert
      expect(html).toContain("Real title")
      expect(html).toContain("bg-gradient-to-t")
    })

    it("puts the lone card in a one-column grid and follows the Fit/Fill choice", () => {
      // Arrange
      const card = { imageUrl: "/a.png", imageAlt: "a", title: "Card" }
      const block = {
        type: "infocards",
        variant: "cardsWithImages",
        maxColumns: "3",
        layout: "content",
        cards: [card, card],
      }

      // Act
      const html = previewHtml(
        buildPreview(withImages, {
          block,
          fieldHost: card,
          objectFit: "contain",
        }),
      )

      // The wrapper targets the grid by its class, so both must be present.
      // Assert
      expect(html).toContain("[&amp;_.auto-rows-max]:!grid-cols-1")
      expect(html).toMatch(/class="[^"]*\bauto-rows-max\b/)
      expect(html).toContain("object-contain")
    })

    it("forces carousel blocks into a single-column wrap grid without maxColumns", () => {
      // Arrange
      const card = { imageUrl: "/a.png", imageAlt: "a", title: "Card" }
      const block = {
        type: "infocards",
        variant: "cardsWithImages",
        display: "carousel",
        maxColumns: "2",
        cards: [card, { imageUrl: "/b.png", imageAlt: "b", title: "Card 2" }],
      }
      const built = buildPreview(withImages, { block, fieldHost: card })

      // Act
      const preview = built!.component as Record<string, unknown>

      // Assert
      expect(preview.display).toBe("wrap")
      expect(preview.maxColumns).toBeUndefined()

      // Arrange / Act
      const html = previewHtml(built, "homepage")

      // Assert
      expect(html).toMatch(/class="[^"]*\bauto-rows-max\b/)
      expect(html).not.toContain('aria-roledescription="carousel"')
    })

    it("previews exactly Mobile/Tablet/Desktop", () => {
      // Arrange / Act / Assert
      expect(withImages?.previewStates.map((s) => s.label)).toEqual([
        "Mobile",
        "Tablet",
        "Desktop",
      ])
    })
  })

  // Blockquote is a circle on most pages and a square on the homepage. The
  // preview renders at the page's own layout, so one config serves both: the
  // page layout must not change what resolves.
  describe("blockquote", () => {
    it("resolves the same fixed 1:1 config for every page layout", () => {
      // Arrange
      const configFor = (pageLayout?: "content" | "homepage") =>
        resolveAdjustmentConfig({
          block: { type: "blockquote" },
          fieldName: "imageSrc",
          context: { pageLayout },
        })

      // Act
      const configs = [configFor("content"), configFor("homepage"), configFor()]

      // Assert
      expect(configs[0]?.lockedRatios).toEqual([{ width: 1, height: 1 }])
      expect(configs[1]).toBe(configs[0])
      expect(configs[2]).toBe(configs[0])
    })

    it("shows the image in the preview when the alt text is empty, and keeps a real alt", () => {
      // Arrange
      const config = resolveAdjustmentConfig({
        block: { type: "blockquote" },
        fieldName: "imageSrc",
      })
      const block = {
        type: "blockquote",
        quote: "A quote",
        source: "A source",
        imageSrc: "/a.png",
      }
      const withAlt = { ...block, imageAlt: "The minister" }

      const html = previewHtml(
        buildPreview(config, { block, fieldHost: block }),
      )

      // Act
      const htmlWithAlt = previewHtml(
        buildPreview(config, { block: withAlt, fieldHost: withAlt }),
      )

      // Assert
      expect(html).toContain("<img")
      expect(html).toContain("/edited.png")
      expect(htmlWithAlt).toContain('alt="The minister"')
    })
  })

  // Regression. Without maxRenderedHeightPx, computeLowResWarning checks
  // width only. A wide, short custom crop like 1300x300 then passes and blurs
  // in a tall cover frame. Fixed-ratio components are exempt because their
  // crop's width and height cannot diverge.
  describe("custom-crop cover-fit components configure a height threshold", () => {
    const cases: {
      label: string
      block: unknown
      fieldName: string
      expectedHeight: number
    }[] = [
      {
        label: "hero:gradient",
        block: { type: "hero", variant: "gradient" },
        fieldName: "backgroundUrl",
        expectedHeight: 1080,
      },
      {
        label: "hero:block",
        block: { type: "hero", variant: "block" },
        fieldName: "backgroundUrl",
        expectedHeight: 860,
      },
      {
        label: "hero:largeImage",
        block: { type: "hero", variant: "largeImage" },
        fieldName: "backgroundUrl",
        expectedHeight: 960,
      },
      {
        label: "infopic",
        block: { type: "infopic" },
        fieldName: "imageSrc",
        expectedHeight: 860,
      },
      {
        label: "infopic:full",
        block: { type: "infopic", variant: "full" },
        fieldName: "imageSrc",
        expectedHeight: 860,
      },
      {
        label: "infocards:cardsWithImages",
        block: { type: "infocards", variant: "cardsWithImages" },
        fieldName: "imageUrl",
        expectedHeight: 533,
      },
      {
        label: "infocards:cardsWithFullImages",
        block: { type: "infocards", variant: "cardsWithFullImages" },
        fieldName: "imageUrl",
        expectedHeight: 1200,
      },
      {
        label: "timeline",
        block: { type: "timeline" },
        fieldName: "imageSrc",
        expectedHeight: 480,
      },
    ]

    for (const { label, block, fieldName, expectedHeight } of cases) {
      it(`${label} sets maxRenderedHeightPx (${expectedHeight})`, () => {
        // Arrange / Act
        const config = resolveAdjustmentConfig({ block, fieldName })

        // Assert
        expect(config?.cropMode).toBe("custom")
        expect(config?.maxRenderedHeightPx).toBe(expectedHeight)
      })
    }
  })

  // Full and Block Infopic frames differ, so each variant gets its own config.
  // `variant` is optional, so a block without one must still resolve to Block.
  describe("infopic resolves a config per variant", () => {
    const cases: { label: string; block: unknown; expected: string }[] = [
      {
        label: "full",
        block: { type: "infopic", variant: "full" },
        expected: "infopic:full",
      },
      {
        label: "block",
        block: { type: "infopic", variant: "block" },
        expected: "infopic",
      },
      { label: "no variant", block: { type: "infopic" }, expected: "infopic" },
    ]
    for (const { label, block, expected } of cases) {
      it(`${label} resolves "${expected}"`, () => {
        // Arrange / Act
        const config = resolveAdjustmentConfig({ block, fieldName: "imageSrc" })

        // Assert
        expect(config?.componentType).toBe(expected)
      })
    }
  })

  // A focal point only does something when the frame changes shape across
  // breakpoints. A fixed crop or a contain frame gives it nothing to anchor.
  describe("focal point is offered only for breakpoint-reshaping (responsive cover) frames", () => {
    it("responsive cover-fit components have focal enabled", () => {
      // Arrange / Act / Assert
      const responsiveBlocks = [
        {
          block: { type: "hero", variant: "gradient" },
          fieldName: "backgroundUrl",
        }, // 16:10 -> 2:1 -> 5:2
        {
          block: { type: "hero", variant: "block" },
          fieldName: "backgroundUrl",
        }, // stacked band -> side-by-side
        {
          block: { type: "hero", variant: "largeImage" },
          fieldName: "backgroundUrl",
        }, // square -> 2:1
        {
          block: { type: "hero", variant: "carousel" },
          fieldName: "backgroundUrl",
        }, // full-bleed band, 16:10 -> 5:2
        { block: { type: "infopic" }, fieldName: "imageSrc" }, // 5:4 -> 2:1 -> 3:1
        {
          block: { type: "infopic", variant: "full" },
          fieldName: "imageSrc",
        }, // 1:1 -> 2:1 -> 3:1
      ]
      for (const { block, fieldName } of responsiveBlocks) {
        const config = resolveAdjustmentConfig({ block, fieldName })
        expect(config?.focalEnabled).toBe(true)
      }
    })

    it("hero carousel guidance, warning size and preview shapes follow the carousel layout", () => {
      // Arrange / Act / Assert
      const resolve = (carousel?: { layout: string }) =>
        resolveAdjustmentConfig({
          block: { type: "hero", variant: "carousel", carousel },
          fieldName: "backgroundUrl",
        })
      const heroBlock = resolveAdjustmentConfig({
        block: { type: "hero", variant: "block" },
        fieldName: "backgroundUrl",
      })
      const heroGradient = resolveAdjustmentConfig({
        block: { type: "hero", variant: "gradient" },
        fieldName: "backgroundUrl",
      })
      for (const [carousel, expected] of [
        [{ layout: "block" }, heroBlock],
        [{ layout: "gradient" }, heroGradient],
        [undefined, heroGradient],
      ] as const) {
        const config = resolve(carousel)
        expect(config?.preUploadCopy).toBe(expected?.preUploadCopy)
        expect(config?.preUploadLinks).toEqual(expected?.preUploadLinks)
        expect(config?.maxRenderedWidthPx).toBe(expected?.maxRenderedWidthPx)
        expect(config?.maxRenderedHeightPx).toBe(expected?.maxRenderedHeightPx)
        expect(config?.previewStates).toEqual(expected?.previewStates)
      }
    })

    it("hero carousel preview shows the edited slide and keeps its siblings", () => {
      // Arrange
      const first = { title: "First", backgroundUrl: "/first.png" }
      const second = { title: "Second", backgroundUrl: "/second.png" }
      const third = { title: "Third", backgroundUrl: "/third.png" }
      const block = {
        type: "hero",
        variant: "carousel",
        carousel: { layout: "gradient" },
        slides: [first, second, third],
      }

      // Act
      const config = resolveAdjustmentConfig({
        block,
        fieldName: "backgroundUrl",
      })

      // Assert
      expect(config?.skipRealComponentPreview).toBeFalsy()

      // Arrange / Act
      const built = buildPreview(config, {
        block,
        fieldHost: second,
        itemIndex: 1,
      })

      // Assert
      expect(built?.component).toMatchObject({
        slides: [
          first,
          { title: "Second", backgroundUrl: "/edited.png" },
          third,
        ],
      })
      // The carousel announces its current slide. Without the wrapper it
      // would start on slide 1.
      expect(previewHtml(built, "homepage")).toContain("Slide 2 of 3: Second")
      // No index means the framed-image fallback.
      expect(buildPreview(config, { block, fieldHost: second })).toBeUndefined()
    })

    it("fixed-crop (baked-once, same shape every breakpoint) components have focal disabled", () => {
      // Arrange / Act / Assert
      const fixedBlocks = [
        { block: { type: "contentpic" }, fieldName: "imageSrc" }, // aspect-[5/6] always
        { block: { type: "blockquote" }, fieldName: "imageSrc" }, // 1:1 always (circle/square mask only)
        {
          block: { type: "hero", variant: "floating" },
          fieldName: "backgroundUrl",
        }, // aspect-[3/2] always
      ]
      for (const { block, fieldName } of fixedBlocks) {
        const config = resolveAdjustmentConfig({ block, fieldName })
        expect(config?.cropMode).toBe("fixed")
        expect(config?.focalEnabled).toBe(false)
      }
    })

    it("free-form or letterboxed (object-contain) components have focal disabled even though cropMode is custom", () => {
      // Native Image block: free-form crop, renders at its own cropped
      // aspect with no frame to cover-fit into.
      // Arrange / Act
      const image = resolveAdjustmentConfig({
        block: { type: "image" },
        fieldName: "src",
      })

      // Assert
      expect(image?.cropMode).toBe("custom")
      expect(image?.focalEnabled).toBe(false)

      // ImageGallery: frame height/ratio does vary by breakpoint, but it's
      // always object-contain (letterboxed) -- the whole image is shown
      // regardless of frame shape, so there's still nothing to anchor.
      // Arrange / Act
      const gallery = resolveAdjustmentConfig({
        block: { type: "imagegallery" },
        fieldName: "src",
      })

      // Assert
      expect(gallery?.cropMode).toBe("custom")
      expect(gallery?.focalEnabled).toBe(false)
    })

    it("InfoCards (Tier C) ties focal to imageFit, not just the responsive frame", () => {
      // The InfoCards frame genuinely reshapes across breakpoints/columns
      // (common.ts cardImageContainer), so focalEnabled is true -- the modal
      // hides it once its fit control is "contain" (ownsImageFitField), since
      // a letterboxed image has nothing for focal to anchor either.
      // Arrange / Act / Assert
      for (const variant of ["cardsWithImages", "cardsWithFullImages"]) {
        const config = resolveAdjustmentConfig({
          block: { type: "infocards", variant },
          fieldName: "imageUrl",
        })
        expect(config?.focalEnabled).toBe(true)
        expect(config?.ownsImageFitField).toBe(true)
      }
    })
  })

  describe("collection item thumbnail (page-level, context-resolved)", () => {
    // The page thumbnail has no block, so only the isCollectionThumbnail
    // context flag resolves it.
    it("resolves when isCollectionThumbnail is set, regardless of block shape", () => {
      // Arrange / Act
      const config = resolveAdjustmentConfig({
        block: { layout: "article" },
        fieldName: "src",
        context: { isCollectionThumbnail: true },
      })

      // Assert
      expect(config).toBeDefined()
      expect(config?.cropMode).toBe("custom")
      expect(config?.focalEnabled).toBe(true)
      expect(config?.ownsImageFitField).toBe(true)
      expect(config?.skipRealComponentPreview).toBe(true)
    })

    it("does not resolve for a similar-looking page without the collection-item signal", () => {
      // Content, index and database pages have the same `image` field for
      // their own thumbnail. Without the flag they must not resolve.
      // Arrange / Act / Assert
      expect(
        resolveAdjustmentConfig({
          block: { layout: "content" },
          fieldName: "src",
        }),
      ).toBeUndefined()
      expect(
        resolveAdjustmentConfig({
          block: { layout: "content" },
          fieldName: "src",
          context: { isCollectionThumbnail: false },
        }),
      ).toBeUndefined()
    })

    // The homepage CollectionBlock also shows this image, but its frame
    // depends on the live item count. The preview only shows the collection's
    // own listing.
    const aspectRatiosFor = (config: AdjustmentConfig) =>
      config.previewStates.map((s) => s.aspectRatio)

    it("models the 1-column (CollectionCard) layout as a fixed 5:4 frame at every breakpoint", () => {
      // Arrange / Act
      const config = resolveAdjustmentConfig({
        block: {},
        fieldName: "src",
        context: {
          isCollectionThumbnail: true,
          collectionVariant: "collection",
        },
      })

      // Assert
      expect(aspectRatiosFor(config!)).toEqual([
        { width: 5, height: 4 },
        { width: 5, height: 4 },
        { width: 5, height: 4 },
      ])
    })

    it("models the 2-column (BlogCard) layout as a fixed 2:1 frame at every breakpoint", () => {
      // Arrange / Act
      const config = resolveAdjustmentConfig({
        block: {},
        fieldName: "src",
        context: { isCollectionThumbnail: true, collectionVariant: "blog" },
      })

      // Assert
      expect(aspectRatiosFor(config!)).toEqual([
        { width: 2, height: 1 },
        { width: 2, height: 1 },
        { width: 2, height: 1 },
      ])
    })

    it("uses layout-specific upload copy and blur thresholds", () => {
      // Arrange / Act / Assert
      const resolve = (collectionVariant: "collection" | "blog") =>
        resolveAdjustmentConfig({
          block: {},
          fieldName: "src",
          context: { isCollectionThumbnail: true, collectionVariant },
        })!
      const guideUrl =
        "https://support.isomer.gov.sg/en/articles/18459803-managing-collection-thumbnails"

      for (const [variant, copy, width] of [
        ["collection", "Recommended 400 × 320 px.", 400],
        ["blog", "Recommended 640 × 320 px.", 640],
      ] as const) {
        const config = resolve(variant)
        expect(config.preUploadCopy).toBe(copy)
        expect(config.maxRenderedWidthPx).toBe(width)
        expect(config.maxRenderedHeightPx).toBe(320)
        expect(config.preUploadLinks).toEqual({
          guideLabel: "thumbnail",
          guideUrl,
        })
      }
    })

    // Guessing a frame here could show a shape that doesn't match the real
    // card once the parent's actual layout resolves.
    it("shows no frame and skips the recommended-size copy while the variant is unresolved", () => {
      // Arrange / Act / Assert
      const pending = resolveAdjustmentConfig({
        block: {},
        fieldName: "src",
        context: { isCollectionThumbnail: true },
      })!
      const failed = resolveAdjustmentConfig({
        block: {},
        fieldName: "src",
        context: {
          isCollectionThumbnail: true,
          collectionVariant: "pending",
        },
      })!

      for (const config of [pending, failed]) {
        expect(config.previewStates).toEqual([])
        expect(config.preUploadCopy).toBeUndefined()
        expect(config.maxRenderedWidthPx).toBeUndefined()
        expect(config.skipRealComponentPreview).toBe(true)
        expect(config.cropMode).toBe("custom")
        expect(config.focalEnabled).toBe(true)
      }
    })
  })

  // Same for the frame shape. The bake applies the locked ratio to the saved
  // image, so if the frame drifts, object-cover re-crops every saved image.
  describe("pinned frame values", () => {
    it("contentpic's locked ratio matches the rendered aspect class", () => {
      // Arrange
      const config = resolveAdjustmentConfig({
        block: { type: "contentpic" },
        fieldName: "imageSrc",
      })
      const ratio = config?.lockedRatios?.[0]
      const block = {
        type: "contentpic",
        imageSrc: "/a.png",
        imageAlt: "a",
        content: { type: "prose", content: [] },
      }

      // Act
      const html = renderBlockHtml(block, "content")

      // Assert
      expect(ratio).toBeDefined()
      expect(html).toContain(`aspect-[${ratio?.width}/${ratio?.height}]`)
    })
  })
})
