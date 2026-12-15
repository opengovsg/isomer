import { RuleTester } from "oxlint/plugins-dev"

import { noCrossFeatureImportsRule } from "./no-cross-feature-imports.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "tsx" } },
})

const dashboardFile =
  "/repo/apps/studio/src/features/dashboard/components/Page.tsx"
const editingFile =
  "/repo/apps/studio/src/features/editing-experience/components/Foo.tsx"
const settingsFile =
  "/repo/apps/studio/src/features/settings/FooterEditor/FooterEditor.tsx"

tester.run("isomer/no-cross-feature-imports", noCrossFeatureImportsRule, {
  valid: [
    {
      code: `import { Can } from "~/components/Can"`,
      filename: dashboardFile,
    },
    {
      code: `import { pageSchema } from "~/features/dashboard/schema"`,
      filename: dashboardFile,
    },
    {
      code: `import { moveResourceAtom } from "~/features/editing-experience/atoms"`,
      filename: editingFile,
    },
    {
      code: `import { helper } from "../utils/helper"`,
      filename: editingFile,
    },
    {
      code: `import type { Foo } from "~/features/permissions"`,
      filename: dashboardFile,
      options: [{ allowIndexImports: true }],
    },
    {
      code: `export { useFoo } from "./useFoo"`,
      filename: dashboardFile,
    },
    {
      code: `import { x } from "~/hooks/useX"`,
      filename: "/repo/apps/studio/src/pages/index.tsx",
    },
  ],
  invalid: [
    {
      code: `import { Can } from "~/features/permissions"`,
      filename: dashboardFile,
      errors: [{ messageId: "crossFeatureImport" }],
    },
    {
      code: `import { getPalette } from "~/features/settings/utils"`,
      filename: editingFile,
      errors: [{ messageId: "crossFeatureImport" }],
    },
    {
      code: `import { generateResourceUrl } from "../../editing-experience/components/utils"`,
      filename: dashboardFile,
      errors: [{ messageId: "crossFeatureImport" }],
    },
    {
      code: `export { UserManagementContext } from "~/features/users"`,
      filename: settingsFile,
      errors: [{ messageId: "crossFeatureImport" }],
    },
    {
      code: `const modal = import("~/features/editing-experience/components/ImageAdjustmentModal")`,
      filename: settingsFile,
      errors: [{ messageId: "crossFeatureImport" }],
    },
    {
      code: `import { useLoginState } from "~/features/auth"`,
      filename: "/repo/apps/studio/src/features/sign-in/components/Login.tsx",
      errors: [{ messageId: "crossFeatureImport" }],
    },
    {
      code: `import { utils } from "~/features/settings/utils"`,
      filename: dashboardFile,
      options: [{ allowIndexImports: true }],
      errors: [{ messageId: "crossFeatureImport" }],
    },
  ],
})
