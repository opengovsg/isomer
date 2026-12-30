import assert from "node:assert/strict"
import { test } from "node:test"

import type { Page } from "./shared"
import { applyFixes, compileValidators, loadLocalSchema } from "./shared"

// Needs this branch's components build, as the scripts do.
const validators = loadLocalSchema().then(({ schema }) =>
  compileValidators(schema),
)

const heading = (marks: unknown[]) => ({
  type: "heading",
  attrs: { level: 6 },
  content: [{ type: "text", text: "Fees", marks }],
})
const page = (...content: unknown[]): Page => ({
  version: "0.1.0",
  layout: "content",
  page: { contentPageHeader: { summary: "" } },
  // Page types only a block's `type`; the rest is the prose under test.
  content: [{ type: "prose", content } as { type: string }],
})

void test("a second repair changes nothing", async () => {
  // Arrange
  const once = applyFixes(
    page(heading([{ type: "bold" }]), {
      type: "paragraph",
      content: [{ type: "text", text: "x", marks: [{ type: "code" }] }],
    }),
    await validators,
  )

  // Act
  const twice = applyFixes(once.content, await validators)

  // Assert
  assert.ok(once.fixes.length > 0)
  assert.deepEqual(twice.fixes, [])
  assert.deepEqual(twice.content, once.content)
})

void test("a link in a heading survives, for a person to move", async () => {
  // Arrange
  const link = { type: "link", attrs: { href: "https://www.gov.sg" } }

  // Act
  const { content } = applyFixes(page(heading([link])), await validators)

  // Assert
  const [prose] = content.content as { content: { content: unknown[] }[] }[]
  assert.deepEqual(prose?.content[0]?.content, [
    { type: "text", text: "Fees", marks: [link] },
  ])
})
