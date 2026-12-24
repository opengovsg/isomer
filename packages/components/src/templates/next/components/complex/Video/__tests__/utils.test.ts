import { describe, expect, it } from "vitest"

import {
  getPrivacyEnhancedVimeoEmbedUrl,
  getPrivacyEnhancedYouTubeEmbedUrl,
  getVimeoVideoId,
  getYouTubeVideoId,
  isFacebookReelEmbedUrl,
} from "../utils"

describe("utils", () => {
  describe("getPrivacyEnhancedVimeoEmbedUrl", () => {
    it("adds dnt=true when URL has no existing query params", () => {
      // Arrange / Act / Assert
      expect(
        getPrivacyEnhancedVimeoEmbedUrl(
          "https://player.vimeo.com/video/984159615",
        ),
      ).toBe("https://player.vimeo.com/video/984159615?dnt=true")
    })

    it("preserves existing query params while forcing dnt=true", () => {
      // Arrange / Act / Assert
      expect(
        getPrivacyEnhancedVimeoEmbedUrl(
          "https://player.vimeo.com/video/984159615?h=945031e683",
        ),
      ).toBe("https://player.vimeo.com/video/984159615?h=945031e683&dnt=true")
    })

    it("overrides existing dnt value to true", () => {
      // Arrange / Act / Assert
      expect(
        getPrivacyEnhancedVimeoEmbedUrl(
          "https://player.vimeo.com/video/984159615?dnt=false&foo=bar",
        ),
      ).toBe("https://player.vimeo.com/video/984159615?dnt=true&foo=bar")
    })
  })

  describe("getPrivacyEnhancedYouTubeEmbedUrl", () => {
    it("rewrites www.youtube.com to www.youtube-nocookie.com for watch URLs", () => {
      // Arrange / Act
      const url = new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ")

      // Assert
      expect(getPrivacyEnhancedYouTubeEmbedUrl(url)).toBe(
        "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      )
    })

    it("rewrites www.youtube.com to www.youtube-nocookie.com for embed URLs", () => {
      // Arrange / Act
      const url = new URL("https://www.youtube.com/embed/dQw4w9WgXcQ")

      // Assert
      expect(getPrivacyEnhancedYouTubeEmbedUrl(url)).toBe(
        "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      )
    })

    it("rewrites youtube.com (no www) to privacy-enhanced host", () => {
      // Arrange / Act
      const url = new URL("https://youtube.com/watch?v=abc123")

      // Assert
      expect(getPrivacyEnhancedYouTubeEmbedUrl(url)).toBe(
        "https://www.youtube-nocookie.com/embed/abc123",
      )
    })

    it("leaves www.youtube-nocookie.com unchanged for watch URLs", () => {
      // Arrange / Act
      const url = new URL("https://www.youtube-nocookie.com/watch?v=abc123")

      // Assert
      expect(getPrivacyEnhancedYouTubeEmbedUrl(url)).toBe(
        "https://www.youtube-nocookie.com/embed/abc123",
      )
    })

    it("leaves www.youtube-nocookie.com unchanged for embed URLs", () => {
      // Arrange / Act
      const url = new URL("https://www.youtube-nocookie.com/embed/abc123")

      // Assert
      expect(getPrivacyEnhancedYouTubeEmbedUrl(url)).toBe(
        "https://www.youtube-nocookie.com/embed/abc123",
      )
    })

    it("leaves youtube-nocookie.com (no www) unchanged", () => {
      // Arrange / Act
      const url = new URL("https://youtube-nocookie.com/embed/abc123")

      // Assert
      expect(getPrivacyEnhancedYouTubeEmbedUrl(url)).toBe(
        "https://youtube-nocookie.com/embed/abc123",
      )
    })

    it("returns empty string for watch URL without v parameter", () => {
      // Arrange / Act
      const url = new URL("https://www.youtube.com/watch")

      // Assert
      expect(getPrivacyEnhancedYouTubeEmbedUrl(url)).toBe("")
    })

    it("returns undefined for unsupported path", () => {
      // Arrange / Act
      const url = new URL("https://www.youtube.com/feed/subscriptions")

      // Assert
      expect(getPrivacyEnhancedYouTubeEmbedUrl(url)).toBeUndefined()
    })
  })

  describe("getYouTubeVideoId", () => {
    it("should extract video ID from YouTube watch URLs", () => {
      // Arrange / Act / Assert
      const testCases = [
        {
          url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          expected: "dQw4w9WgXcQ",
        },
        {
          url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&feature=youtu.be",
          expected: "dQw4w9WgXcQ",
        },
      ]

      testCases.forEach((testCase) => {
        expect(getYouTubeVideoId(testCase.url)).toBe(testCase.expected)
      })
    })

    it("should extract video ID from YouTube embed URLs", () => {
      // Arrange / Act / Assert
      const testCases = [
        {
          url: "https://www.youtube.com/embed/dQw4w9WgXcQ",
          expected: "dQw4w9WgXcQ",
        },
        {
          url: "https://www.youtube.com/embed/dQw4w9WgXcQ?si=7dAKYmJw2jTNNqkr",
          expected: "dQw4w9WgXcQ",
        },
        {
          url: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
          expected: "dQw4w9WgXcQ",
        },
        {
          url: "https://youtube.com/embed/dQw4w9WgXcQ?start=30",
          expected: "dQw4w9WgXcQ",
        },
        {
          url: "https://youtube-nocookie.com/embed/dQw4w9WgXcQ?controls=0",
          expected: "dQw4w9WgXcQ",
        },
      ]

      testCases.forEach((testCase) => {
        expect(getYouTubeVideoId(testCase.url)).toBe(testCase.expected)
      })
    })

    it("should return null for YouTube video-series (playlist) embed URLs", () => {
      // Arrange / Act / Assert
      const testCases = [
        "https://www.youtube.com/embed/videoseries?list=PLH2CR4s1lqyhblReuK5ULf6cB100TO-VU",
        "https://www.youtube.com/embed/videoseries?si=FyxmgTc4hGelVqNi&list=PLH2CR4s1lqyhblReuK5ULf6cB100TO-VU",
        "https://www.youtube-nocookie.com/embed/videoseries?list=PLxxx",
      ]

      testCases.forEach((testCase) => {
        expect(getYouTubeVideoId(testCase)).toBeNull()
      })
    })

    it("should return null for non-YouTube URLs", () => {
      // Arrange / Act / Assert
      const testCases = [
        "https://player.vimeo.com/video/984159615",
        "https://www.facebook.com/plugins/video.php?href=...",
        "https://www.example.com/embed/abc",
      ]

      testCases.forEach((testCase) => {
        expect(getYouTubeVideoId(testCase)).toBeNull()
      })
    })

    it("should return null for invalid URLs", () => {
      // Arrange / Act / Assert
      const testCases = ["", "not-a-url"]

      testCases.forEach((testCase) => {
        expect(getYouTubeVideoId(testCase)).toBeNull()
      })
    })
  })

  describe("getVimeoVideoId", () => {
    it("should extract video ID from Vimeo embed URLs", () => {
      // Arrange / Act / Assert
      const testCases = [
        {
          url: "https://player.vimeo.com/video/984159615",
          expected: "984159615",
        },
        {
          url: "https://player.vimeo.com/video/357274789?dnt=true",
          expected: "357274789",
        },
        {
          url: "https://player.vimeo.com/video/123456789?h=abc123&dnt=true",
          expected: "123456789",
        },
      ]

      testCases.forEach((testCase) => {
        expect(getVimeoVideoId(testCase.url)).toBe(testCase.expected)
      })
    })

    it("should return null for non-Vimeo URLs", () => {
      // Arrange / Act / Assert
      const testCases = [
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "https://www.youtube.com/embed/dQw4w9WgXcQ",
        "https://www.facebook.com/plugins/video.php?href=...",
        "https://www.example.com/video/123",
        "https://vimeo.com/984159615", // non-embed Vimeo URL
      ]

      testCases.forEach((testCase) => {
        expect(getVimeoVideoId(testCase)).toBeNull()
      })
    })

    it("should return null for invalid URLs", () => {
      // Arrange / Act / Assert
      const testCases = ["", "not-a-url"]

      testCases.forEach((testCase) => {
        expect(getVimeoVideoId(testCase)).toBeNull()
      })
    })

    it("should return null for Vimeo URLs without video path", () => {
      // Arrange / Act / Assert
      const testCases = [
        "https://player.vimeo.com/",
        "https://player.vimeo.com/showcase/123",
      ]

      testCases.forEach((testCase) => {
        expect(getVimeoVideoId(testCase)).toBeNull()
      })
    })
  })

  describe("isFacebookReelEmbedUrl", () => {
    it("should return true for Facebook Reel embed URLs", () => {
      // Arrange / Act / Assert
      const testCases = [
        "https://www.facebook.com/plugins/video.php?height=476&href=https%3A%2F%2Fwww.facebook.com%2Freel%2F3028033664054832%2F&show_text=false&width=267&t=0",
        "https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Freel%2F123",
      ]

      testCases.forEach((testCase) => {
        expect(isFacebookReelEmbedUrl(testCase)).toBe(true)
      })
    })

    it("should return false for regular Facebook video embed URLs", () => {
      // Arrange / Act / Assert
      const testCases = [
        "https://www.facebook.com/plugins/video.php?height=314&href=https%3A%2F%2Fwww.facebook.com%2Fworldcitiessummit%2Fvideos%2F696071555825049%2F&show_text=false&width=560&t=0",
        "https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Fwatch%2F%3Fv%3D123",
      ]

      testCases.forEach((testCase) => {
        expect(isFacebookReelEmbedUrl(testCase)).toBe(false)
      })
    })

    it("should return false for non-embed Facebook URLs even when the href points to a reel", () => {
      // Arrange / Act / Assert
      const testCases = [
        "https://www.facebook.com/?href=https%3A%2F%2Fwww.facebook.com%2Freel%2F123",
        "https://www.facebook.com/reel/123",
        "https://www.facebook.com/plugins/post.php?href=https%3A%2F%2Fwww.facebook.com%2Freel%2F123",
      ]

      testCases.forEach((testCase) => {
        expect(isFacebookReelEmbedUrl(testCase)).toBe(false)
      })
    })

    it("should return false when the href param is missing", () => {
      // Arrange / Act / Assert
      expect(
        isFacebookReelEmbedUrl(
          "https://www.facebook.com/plugins/video.php?show_text=false",
        ),
      ).toBe(false)
    })

    it("should return false for non-Facebook URLs", () => {
      // Arrange / Act / Assert
      const testCases = [
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "https://player.vimeo.com/video/984159615",
      ]

      testCases.forEach((testCase) => {
        expect(isFacebookReelEmbedUrl(testCase)).toBe(false)
      })
    })

    it("should return false for invalid URLs", () => {
      // Arrange / Act / Assert
      const testCases = ["", "not-a-url"]

      testCases.forEach((testCase) => {
        expect(isFacebookReelEmbedUrl(testCase)).toBe(false)
      })
    })
  })
})
