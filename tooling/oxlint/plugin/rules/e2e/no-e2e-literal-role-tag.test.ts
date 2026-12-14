import { RuleTester } from "oxlint/plugins-dev"

import { noE2eLiteralRoleTagRule } from "./no-e2e-literal-role-tag.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
})

tester.run("isomer/no-e2e-literal-role-tag", noE2eLiteralRoleTagRule, {
  valid: [
    "test.describe('x', { tag: roleTag('admin') }, () => {})",
    "test('x', { tag: ['@slow', roleTag('admin')] }, () => {})",
    "test.describe('x', { tag: '@slow' }, () => {})",
    "const role = 'admin'",
    "const re = /@role:/u",
    "const s = `role: ${role}`",
  ],
  invalid: [
    "test.describe('x', { tag: '@role:admin' }, () => {})",
    "test.describe('x', { tag: '@role:admn' }, () => {})",
    "test('x', { tag: ['@slow', '@role:admin'] }, () => {})",
    'test.describe("x", { tag: "@role:admin" }, () => {})',
    "test.describe('x', { tag: `@role:${role}` }, () => {})",
    "const tag = `@role:admin`",
    "const tag = '@role:' + role",
  ].map((code) => ({ code, errors: [{ messageId: "literalRoleTag" }] })),
})
