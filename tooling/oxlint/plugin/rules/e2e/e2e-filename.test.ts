import { RuleTester } from "oxlint/plugins-dev"

import { e2eFilenameRule } from "./e2e-filename.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
})

const root = "/tmp/e2e-filename-fixture/apps/studio/tests/e2e"

const named = (rel: string) => ({
  code: "export {}",
  filename: `${root}/${rel}`,
})

tester.run("isomer/e2e-filename", e2eFilenameRule, {
  valid: [
    "test.ts",
    "global-setup.ts",
    "auth.setup.ts",
    "helpers/auth.ts",
    "helpers/network.ts",
    "helpers/user.db.ts",
    "helpers/user.expect.ts",
    "helpers/verification-token.factory.ts",
    "helpers/a11y.expect.ts",
    "helpers/shared.po.ts",
    "setup/db.ts",
    "setup/session.ts",
    "public/landing.po.ts",
    "billing/invoice.e2e.ts",
    "auth/Sign-in.e2e.ts",
    // One shard level under a feature, so CI can split it.
    "page/blocks/block-crud.e2e.ts",
    "page/settings/seo.po.ts",
    "auth/otp/sign-in.e2e.ts",
  ].map(named),
  invalid: [
    "admin/admin.spec.ts",
    "admin/admin.test.ts",
    "admin/admin.ts",
    "helpers/user.ts",
    "helpers/user.queries.ts",
    "helpers/foo.e2e.ts",
    "helpers/nested/user.db.ts",
    "setup/foo.e2e.ts",
    "setup/foo.po.ts",
    "setup/nested/db.ts",
    "page/blocks/deep/block-crud.e2e.ts",
    "page/blocks/utils.ts",
    "extra.ts",
  ].map((rel) => ({ ...named(rel), errors: [{ messageId: "suffix" }] })),
})
