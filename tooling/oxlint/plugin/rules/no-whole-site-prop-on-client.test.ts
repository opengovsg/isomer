import { RuleTester } from "oxlint/plugins-dev"

import { noWholeSitePropOnClientRule } from "./no-whole-site-prop-on-client.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "tsx" } },
})

const useClient = '"use client"\n\n'

tester.run("isomer/no-whole-site-prop-on-client", noWholeSitePropOnClientRule, {
  valid: [
    `interface ServerProps { site: IsomerSiteProps }
      export const Server = ({ site }: ServerProps) => site`,
    useClient +
      `export const Client = ({ assetsBaseUrl }: { assetsBaseUrl: string }) => assetsBaseUrl`,
    useClient +
      `interface Props { assetsBaseUrl: string }
      export const Client = (props: Props) => props`,
    useClient +
      `export const Client = ({
      site: { assetsBaseUrl },
    }: { site: { assetsBaseUrl: string } }) => assetsBaseUrl`,
    useClient +
      `type Props = Omit<LayoutProps, "site">
      export const Client = ({ title }: Props) => title`,
    useClient +
      `export const Client = ({
      title,
    }: Omit<DynamicDataBannerProps, "type" | "site" | "errorMessage">) => title`,
    useClient +
      `export const CentralNotificationClient = ({
      assetsBaseUrl,
      siteUrl,
    }: { assetsBaseUrl: string; siteUrl: string }) => {
      const site = { siteMapArray: [], assetsBaseUrl } as IsomerSiteProps
      return <Prose site={site} headingLevel={3} />
    }`,
    useClient +
      `const fn = ({ site, content }: { site: IsomerSiteProps; content: string }) =>
      getTextAsHtml({ site, content })`,
  ],
  invalid: [
    {
      code:
        useClient +
        `interface Props { site: IsomerSiteProps }
        export const Client = (props: Props) => props`,
      errors: [{ messageId: "wholeSiteProp" }],
    },
    {
      code:
        useClient +
        `export const Client = ({ site }: { site: IsomerSiteProps }) => site`,
      errors: [{ messageId: "wholeSiteProp" }, { messageId: "wholeSiteProp" }],
    },
    {
      code: useClient + `export const Client = ({ site }: Props) => site`,
      errors: [{ messageId: "wholeSiteProp" }],
    },
    {
      code:
        useClient +
        `export function Client({ site }: { site: IsomerSiteProps }) {
        return site.url
      }`,
      errors: [{ messageId: "wholeSiteProp" }, { messageId: "wholeSiteProp" }],
    },
    {
      code:
        useClient +
        `type Props = Pick<LayoutProps, "site">
        export const Client = ({ site }: Props) => site`,
      errors: [{ messageId: "wholeSiteProp" }],
    },
    {
      code:
        useClient +
        `export const Client = ({
        title,
      }: Pick<LayoutProps, "title" | "site">) => title`,
      errors: [{ messageId: "wholeSiteProp" }],
    },
  ],
})
