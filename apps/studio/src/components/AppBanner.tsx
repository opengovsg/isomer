import { Box } from "@chakra-ui/react"
import { Banner } from "@opengovsg/design-system-react"
import Markdown from "react-markdown"
import rehypeExternalLinks from "rehype-external-links"
import { APP_BANNER_ID, useBanner } from "~/hooks/useBanner"

export const AppBanner = () => {
  const banner = useBanner()

  return (
    banner && (
      <Box id={APP_BANNER_ID}>
        <Banner variant={banner.variant}>
          {/* Banner lays children out in a row; keep multiple paragraphs stacked */}
          <Box
            sx={{
              // Banner's link colour always matches its text colour
              "& a": { color: "inherit", textDecoration: "underline" },
              "& p + p": { mt: 2 },
            }}
          >
            <Markdown
              rehypePlugins={[
                [
                  rehypeExternalLinks,
                  {
                    rel: ["nofollow", "noopener", "noreferrer"],
                    target: "_blank",
                  },
                ],
              ]}
            >
              {banner.message}
            </Markdown>
          </Box>
        </Banner>
      </Box>
    )
  )
}
