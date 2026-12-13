import { describe, expect, it } from "vitest"

import {
  AUDIO_EMBED_URL_PATTERN,
  GTM_ID_STRING_REGEX,
  isValidAudioEmbedUrl,
  isValidMapEmbedUrl,
  LINK_HREF_PATTERN,
  MAPS_EMBED_URL_PATTERN,
  NO_STYLIZED_UNICODE_REGEX,
  VIDEO_EMBED_URL_PATTERN,
} from "../validation"

describe("validation", () => {
  describe("LINK_HREF_PATTERN", () => {
    it("should allow external URLs beginning with https://", () => {
      const testCases = [
        "https://example.com",
        "https://www.example.net",
        "https://subdomain.example.gov.sg",
        "https://very-nested.subsub.subdomain.example.gov.sg",
        "https://gov.sg",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(LINK_HREF_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow mailto links", () => {
      const testCases = [
        "test@example.com",
        "support@agency.gov.sg",
        "contact@subdomain.agency-name.gov.sg",
        "Capital_Letters@example.gov.sg",
      ]

      testCases
        .map((testCase) => `mailto:${testCase}`)
        .forEach((testCase) => {
          const result = new RegExp(LINK_HREF_PATTERN).test(testCase)
          expect(result).toBe(true)
        })
    })

    it("should allow tel links", () => {
      const testCases = [
        "tel:12345678",
        "tel:+6512345678",
        "tel:+65-1234-5678",
        "tel:+65 1234 5678",
        "tel:1800 123 4567",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(LINK_HREF_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow sms links", () => {
      const testCases = [
        "sms:12345678",
        "sms:+6512345678",
        "sms:+6512345678?body=Hello",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(LINK_HREF_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow internal links", () => {
      const testCases = [
        "[resource:1:2]",
        "[resource:123:456]",
        "[resource:999:999]",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(LINK_HREF_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow files links", () => {
      const testCases = [
        "/1/dc2b609a-355e-406c-af6c-003683731e7e/RFP%20Template.docx",
        "/123/29591b8d-f1e4-489a-b10a-0ced3141a335/sample.pdf",
        "/999/ccc57360-c82e-4e6c-882e-593f230958f6/padlock.svg",
        "/22/b7da536d-693b-408a-b79b-17ce861afaeb/lock.png",
        "/430/e57f4738-7bf2-490a-a083-0a8c166e4bfb/favicon.ico",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(LINK_HREF_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow legacy internal links", () => {
      const testCases = [
        "/",
        "/about/senior-management",
        "/contact",
        "/files/annual-report.pdf",
        "/images/logo.png",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(LINK_HREF_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should not allow external links with protocols other than https, tel, sms and mailto", () => {
      const testCases = ["http://example.com", "ftp://example.net"]

      testCases.forEach((testCase) => {
        const result = new RegExp(LINK_HREF_PATTERN).test(testCase)
        expect(result).toBe(false)
      })
    })
  })

  describe("MAPS_EMBED_URL_PATTERN", () => {
    it("should allow Google Maps embed URLs", () => {
      const testCases = [
        "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3961.473373876674!2d103.8486973142665!3d1.3035969990313745!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31da19b8b4c6e1e1%3A0x2f1f6b8f0a1b2a7d!2sMinistry%20of%20Communications%20and%20Information!5e0!3m2!1sen!2ssg!4v1632291134655!5m2!1sen!2ssg",
        "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3961.473373876674!2d103.8486973142665!3d1.3035969990313745!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31da19b8b4c6e1e1%3A0x2f1f6b8f0a1b2a7d!2sMinistry%20of%20Communications%20and%20Information!5e0!3m2!1en!2sg!4v1632291134655!5m2!1en!2sg",
        "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d997.1986718091739!2d103.84951406959217!3d1.2979038406790597!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31da19ec2599519d%3A0x809fd655663da6d0!2sLazada%20One!5e0!3m2!1sen!2ssg!4v1731681752852!5m2!1sen!2ssg",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(MAPS_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow Google My Maps embed URLs", () => {
      const testCases = [
        "https://www.google.com/maps/d/embed?mid=1Mgnp3R1e7rYXGY2Vn1efD-AWXlfZa8o&ehbc=2E312F",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(MAPS_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow OneMap embed URLs", () => {
      const testCases = [
        "https://www.onemap.gov.sg/minimap/minimap.html?mapStyle=Default&zoomLevel=15&latLng=1.29793747849037,103.850182257356&ewt=JTNDcCUzRSUzQ3N0cm9uZyUzRU9wZW4lMjBHb3Zlcm5tZW50JTIwUHJvZHVjdHMlMjBvZmZpY2UlM0MlMkZzdHJvbmclM0UlM0MlMkZwJTNF&popupWidth=200&showPopup=true",
        "https://www.onemap.gov.sg/amm/amm.html?mapStyle=Default&zoomLevel=15&marker=postalcode:189554!colour:darkblue&marker=postalcode:068877!colour:red&marker=postalcode:179097!colour:red&popupWidth=200",
        "https://mobile.onemap.gov.sg/nparks/heritageTrees.html",
        "https://mobile.onemap.gov.sg/minimap/minimap.html?mapStyle=Default&zoomLevel=15",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(MAPS_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow mobile OneMap embed URLs via isValidMapEmbedUrl", () => {
      const testCases = [
        "https://mobile.onemap.gov.sg/nparks/heritageTrees.html",
        "https://mobile.onemap.gov.sg/minimap/minimap.html?mapStyle=Default&zoomLevel=15",
      ]

      testCases.forEach((testCase) => {
        expect(isValidMapEmbedUrl(testCase)).toBe(true)
      })
    })

    it("should accept Google, OneMap, and OGP embed urls via isValidMapEmbedUrl", () => {
      // Arrange
      const testCases = [
        "https://www.google.com/maps/embed?pb=1",
        "https://www.google.com/maps/d/embed?mid=1",
        "https://www.onemap.gov.sg/minimap/minimap.html?zoomLevel=15",
        "https://www.onemap.gov.sg/amm/amm.html?zoomLevel=15",
        "https://maps.gov.sg/scdf-aed",
      ]

      // Act / Assert
      testCases.forEach((testCase) => {
        expect(isValidMapEmbedUrl(testCase)).toBe(true)
      })
    })

    it("should reject map urls that are not embed endpoints via isValidMapEmbedUrl", () => {
      // Arrange
      const testCases = [
        "https://www.google.com/maps?pb=1",
        "https://maps.google.com/maps/embed?pb=1",
        "https://www.onemap.gov.sg/minimap/amm.html",
        "https://mobile.onemap.gov.sg/",
        "https://notmaps.gov.sg/scdf-aed",
      ]

      // Act / Assert
      testCases.forEach((testCase) => {
        expect(isValidMapEmbedUrl(testCase)).toBe(false)
      })
    })

    it("should allow OGP Maps embed URLs", () => {
      const testCases = [
        "https://maps.gov.sg/scdf-aed",
        "https://maps.gov.sg/alphanumeric12354",
        "https://maps.gov.sg/alphabets",
        "https://maps.gov.sg/1234567890",
        "https://maps.gov.sg/abc-def_ghi-jkl",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(MAPS_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should not allow any other site's URLs", () => {
      const testCases = [
        "https://www.example.com/maps/embed?pb=!1m18!1m12!1m3!1d3961.473373876674!2d103.8486973142665!3d1.3035969990313745!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31da19b8b4c6e1e1%3A0x2f1f6b8f0a1b2a7d!2sMinistry%20of%20Communications%20and%20Information!5e0!3m2!1sen!2ssg!4v1632291134655!5m2!1en!2sg",
        "https://www.google.com/maps?pb=!1m18!1m12!1m3!1d3961.473373876674!2d103.8486973142665!3d1.3035969990313745!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31da19b8b4c6e1e1%3A0x2f1f6b8f0a1b2a7d!2sMinistry%20of%20Communications%20and%20Information!5e0!3m2!1en!2sg!4v1632291134655!5m2!1en!2sg",
        "https://www.google.com/maps/embeXYZ",
        "https://www.google.com/maps/eee/embed?mid=1Mgnp3R1e7rYXGY2Vn1efD-AWXlfZa8o&ehbc=2E312F",
        "https://www.google.fakesite.com/maps/embed?pb=!1m18!1m12!1m3!1d3961.473373876674!2d103.8486973142665!3d1.3035969990313745!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31da19b8b4c6e1e1%3A0x2f1f6b8f0a1b2a7d!2sMinistry%20of%20Communications%20and%20Information!5e0!3m2!1sen!2ssg!4v1632291134655!5m2!1en!2sg",
        "https://www.onemap.gov.sg/minimap/amm.html?mapStyle=Default&zoomLevel=15&marker=postalcode:189554!colour:darkblue&marker=postalcode:068877!colour:red&marker=postalcode:179097!colour:red&popupWidth=200",
        "https://mobile.onemap.gov.sg/",
        "https://evil.onemap.gov.sg/nparks/heritageTrees.html",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(MAPS_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(false)
      })
    })
  })

  describe("VIDEO_EMBED_URL_PATTERN", () => {
    it("should allow YouTube watch URLs", () => {
      const testCases = [
        "https://www.youtube.com/watch?v=abcdefg",
        "https://www.youtube.com/watch?v=123456",
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ&feature=youtu.be",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(VIDEO_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow YouTube embed URLs", () => {
      const testCases = [
        "https://www.youtube.com/embed/abcdefg",
        "https://www.youtube.com/embed/123456",
        "https://www.youtube.com/embed/videoseries?si=ERNlpee6I1tOFxP1&amp;list=PL8H4HE5h1ju2mleR8sNaWzRAnRkFcYvg-",
        "https://www.youtube.com/embed/dQw4w9WgXcQ?si=7dAKYmJw2jTNNqkr",
        "https://www.youtube.com/embed/dQw4w9WgXcQ?si=7dAKYmJw2jTNNqkr&amp;start=60",
        "https://www.youtube.com/embed/dQw4w9WgXcQ?si=7dAKYmJw2jTNNqkr&amp;controls=0",
        "https://www.youtube.com/embed/dQw4w9WgXcQ?si=7dAKYmJw2jTNNqkr&amp;controls=0&amp;start=60",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(VIDEO_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow YouTube nocookie embed URLs", () => {
      const testCases = [
        "https://www.youtube-nocookie.com/embed/abcdefg",
        "https://www.youtube-nocookie.com/embed/123456",
        "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
        "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?si=7dAKYmJw2jTNNqkr&amp;controls=0",
        "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?si=7dAKYmJw2jTNNqkr&amp;controls=0&amp;start=60",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(VIDEO_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow Vimeo embed URLs", () => {
      const testCases = [
        "https://player.vimeo.com/video/984159615?h=945031e683",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(VIDEO_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should allow Facebook Watch embed URLs", () => {
      const testCases = [
        "https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2FCLCsg%2Fvideos%2F443087086248211%2F&show_text=0&width=560",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(VIDEO_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(true)
      })
    })

    it("should not allow any other site's URLs", () => {
      const testCases = [
        "https://www.example.com/embed/abcdefg",
        "https://www.another-site.com/watch?v=abcdefg",
        "https://youtu.be/dQw4w9WgXcQ",
        "https://www.youtube.fakesite.com/watch?v=dQw4w9WgXcQ&feature=youtu.be",
        "https://www.facebook.com/plugins/video.ph?href=https%3A%2F%2Fwww.facebook.com%2FCLCsg%2Fvideos%2F443087086248211%2F",
        "https://www.facebook.com/plugins/videoXphp?href=https%3A%2F%2Fwww.facebook.com%2FCLCsg%2Fvideos%2F443087086248211%2F",
      ]

      testCases.forEach((testCase) => {
        const result = new RegExp(VIDEO_EMBED_URL_PATTERN).test(testCase)
        expect(result).toBe(false)
      })
    })
  })

  describe("GTM_ID_STRING_REGEX", () => {
    it("should allow valid Google tag IDs", () => {
      // Arrange
      const testCases = [
        "GTM-ABC123",
        "GTM-1234567",
        "GTM-ABCDEFGHIJ",
        "G-ABC123", // GA4 measurement IDs work with GTM snippet in practice
        "GT-ABC123", // GT- IDs observed working in manual testing
      ]

      testCases.forEach((testCase) => {
        // Act
        const result = new RegExp(GTM_ID_STRING_REGEX).test(testCase)

        // Assert
        expect(result).toBe(true)
      })
    })

    it("should reject invalid or malicious GTM IDs", () => {
      // Arrange
      const testCases = [
        "gtm-abc123",
        "GTM-",
        "');alert(document.cookie);//",
        "GTM-ABC<script>",
        "",
      ]

      testCases.forEach((testCase) => {
        // Act
        const result = new RegExp(GTM_ID_STRING_REGEX).test(testCase)

        // Assert
        expect(result).toBe(false)
      })
    })
  })

  describe("NO_STYLIZED_UNICODE_REGEX", () => {
    it("should allow plain text, other languages, emoji, and flag emoji", () => {
      // Arrange
      const testCases = [
        "Official Unveiling",
        "海报设计比赛",
        "Selamat datang ke laman web",
        "வணக்கம், இது ஒரு சோதனை",
        "🇸🇬 National Day 2026 🎉",
        "© 2026 Government of Singapore ® ™",
        "25℃ / 77℉",
        "No. 1 → №1",
        "3ℓ bottle, ℠ ℡ ℹ Å Ω℧ ℮",
        "",
      ]

      testCases.forEach((testCase) => {
        // Act
        const result = new RegExp(NO_STYLIZED_UNICODE_REGEX).test(testCase)

        // Assert
        expect(result).toBe(true)
      })
    })

    it("should reject Mathematical Alphanumeric Symbols", () => {
      // Arrange
      const testCases = [
        "𝐎𝐟𝐟𝐢𝐜𝐢𝐚𝐥 𝐔𝐧𝐯𝐞𝐢𝐥𝐢𝐧𝐠 𝐨𝐟 “𝐓𝐚𝐩𝐞𝐬𝐭𝐫𝐲 𝐨𝐟 𝐚 𝐍𝐚𝐭𝐢𝐨𝐧” 𝐌𝐮𝐫𝐚𝐥",
        "𝓕𝓪𝓷𝓬𝔂 𝓼𝓬𝓻𝓲𝓹𝓽",
        "some 𝟏𝟐𝟑 digits",
      ]

      testCases.forEach((testCase) => {
        // Act
        const result = new RegExp(NO_STYLIZED_UNICODE_REGEX).test(testCase)

        // Assert
        expect(result).toBe(false)
      })
    })

    it("should reject Letterlike Symbols letter lookalikes", () => {
      // Arrange
      const testCases = [
        "ℂℍℕℝℤ",
        "ℬℰℱℋℐℒℳℛℯℊℴ",
        "ℎ ⅅⅆⅇⅈⅉ",
        "Ⅎancy",
        "⅁⅂⅃⅄",
        "ⅎancy",
      ]

      testCases.forEach((testCase) => {
        // Act
        const result = new RegExp(NO_STYLIZED_UNICODE_REGEX).test(testCase)

        // Assert
        expect(result).toBe(false)
      })
    })

    it("should reject circled/squared letter lookalikes", () => {
      // Arrange
      const testCases = ["Ⓒⓞⓟⓨ", "①②③", "🅁🄴🅂🄴🅁🅅🄴🄳"]

      testCases.forEach((testCase) => {
        // Act
        const result = new RegExp(NO_STYLIZED_UNICODE_REGEX).test(testCase)

        // Assert
        expect(result).toBe(false)
      })
    })

    it("should reject fullwidth Latin letters and digits", () => {
      // Arrange / Act
      const result = new RegExp(NO_STYLIZED_UNICODE_REGEX).test(
        "Ａｄｍｉｎ１２３",
      )

      // Assert
      expect(result).toBe(false)
    })

    it("should allow fullwidth CJK punctuation", () => {
      // Arrange / Act
      const result = new RegExp(NO_STYLIZED_UNICODE_REGEX).test("你好，世界！")

      // Assert
      expect(result).toBe(true)
    })
  })

  describe("AUDIO_EMBED_URL_PATTERN and isValidAudioEmbedUrl", () => {
    it("should allow Spotify episode, show, and playlist embed URLs", () => {
      const testCases = [
        "https://open.spotify.com/embed/episode/7makk4oTQel546B0PZlDM5",
        "https://open.spotify.com/embed/episode/3T5WkragWdHZRwFl7qCHoz?utm_source=generator",
        "https://open.spotify.com/embed/show/66PYiIthr1KqQhJ82XH4DN?utm_source=generator",
        "https://open.spotify.com/embed/playlist/1apUfsI3NR7LqzFOlGieBT",
      ]

      testCases.forEach((testCase) => {
        expect(new RegExp(AUDIO_EMBED_URL_PATTERN).test(testCase)).toBe(true)
        expect(isValidAudioEmbedUrl(testCase)).toBe(true)
      })
    })

    it("should allow Apple Podcast embed URLs for show and episode", () => {
      const testCases = [
        "https://embed.podcasts.apple.com/us/podcast/biblioasia-podcast/id1688142751",
        "https://embed.podcasts.apple.com/us/podcast/the-days-before-air-conditioning/id1688142751?i=1000739749908",
        "https://embed.podcasts.apple.com/sg/podcast/another-podcast/id987654321",
      ]

      testCases.forEach((testCase) => {
        expect(new RegExp(AUDIO_EMBED_URL_PATTERN).test(testCase)).toBe(true)
        expect(isValidAudioEmbedUrl(testCase)).toBe(true)
      })
    })

    it("should not allow Spotify album, track, or artist (only episode, show, and playlist supported)", () => {
      const testCases = [
        "https://open.spotify.com/embed/album/6i6folBtxKV28WX3msQ4FE",
        "https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT",
        "https://open.spotify.com/embed/artist/0OdUWJ0sBJDrq8yp90n0ID",
      ]

      testCases.forEach((testCase) => {
        expect(new RegExp(AUDIO_EMBED_URL_PATTERN).test(testCase)).toBe(false)
        expect(isValidAudioEmbedUrl(testCase)).toBe(false)
      })
    })

    it("should not allow non-audio or invalid embed URLs", () => {
      const testCases = [
        "https://www.example.com/embed/episode/xxx",
        "https://open.spotify.com/episode/7makk4oTQel546B0PZlDM5",
        "https://spotify.com/embed/episode/xxx",
        "https://podcasts.apple.com/us/podcast/sample/id123",
        "https://embed.music.apple.com/us/album/test/123",
        "https://embed.podcasts.apple.com/",
      ]

      testCases.forEach((testCase) => {
        expect(new RegExp(AUDIO_EMBED_URL_PATTERN).test(testCase)).toBe(false)
        expect(isValidAudioEmbedUrl(testCase)).toBe(false)
      })
    })
  })
})
