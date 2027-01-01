import { describe, expect, it } from "vitest";

import { publishedRedirectDestination } from "@isomer/shared/redirects";

import { studioifyRedirectDestination } from "./migrate";

describe("studioifyRedirectDestination", () => {
  const resourcesMap = { "/": { id: 1 }, "/about/our-team": { id: 7 } };

  it.each([
    ["an unslashed page path", "/about/our-team", "[resource:2:7]"],
    ["a published, slashed page path", "/about/our-team/", "[resource:2:7]"],
    ["the homepage", "/", "[resource:2:1]"],
  ])("restores %s as a page reference", (_, destination, expected) => {
    // Arrange / Act / Assert
    expect(studioifyRedirectDestination(destination, 2, resourcesMap)).toBe(
      expected
    );
  });

  // Ties the importer to what the publisher actually writes to redirects.json
  it.each([
    ["an exact redirect", "/old"],
    ["a wildcard redirect", "/old/*"],
  ])("restores the published destination of %s", (_, source) => {
    // Arrange / Act
    const destination = publishedRedirectDestination("/about/our-team", source);

    // Assert
    expect(studioifyRedirectDestination(destination, 2, resourcesMap)).toBe(
      "[resource:2:7]"
    );
  });

  it.each([
    ["an unknown path", "/missing/"],
    ["an external URL", "https://example.com/about/our-team/"],
  ])("leaves %s unchanged", (_, destination) => {
    // Arrange / Act / Assert
    expect(studioifyRedirectDestination(destination, 2, resourcesMap)).toBe(
      destination
    );
  });
});
