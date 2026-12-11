import { http, HttpResponse } from "msw"
import { expect, waitFor, within } from "storybook/test"

import { DGS_SMALL_DATASET_RESOURCE_ID } from "./constants"

// A small, fixed stand-in for the small DGS dataset (MOE graduate employment
// survey), so stories never depend on the live data.gov.sg API. Twelve rows
// over two years: unfiltered it spans two pages (10 per page), filtered to
// 2022 it fits on one.
const COLUMNS = [
  ["year", "Year"],
  ["university", "University"],
  ["school", "School"],
  ["degree", "Degree"],
  ["employment_rate_overall", "Overall Employment Rate (%)"],
  ["gross_monthly_median", "Gross Monthly Median ($)"],
] as const

type DgsFixtureRecord = Record<(typeof COLUMNS)[number][0], string> & {
  _id: number
}

const toRecord = (
  _id: number,
  [year, university, school, degree, rate, median]: string[],
): DgsFixtureRecord => ({
  _id,
  year: year ?? "",
  university: university ?? "",
  school: school ?? "",
  degree: degree ?? "",
  employment_rate_overall: rate ?? "",
  gross_monthly_median: median ?? "",
})

export const DGS_SMALL_DATASET_FIXTURE: DgsFixtureRecord[] = [
  [
    "2022",
    "National University of Singapore",
    "Faculty of Arts & Social Sciences",
    "Bachelor of Arts",
    "88.2",
    "3800",
  ],
  [
    "2022",
    "National University of Singapore",
    "School of Computing",
    "Bachelor of Computing (Computer Science)",
    "96.1",
    "6500",
  ],
  [
    "2022",
    "National University of Singapore",
    "College of Design and Engineering",
    "Bachelor of Engineering (Civil Engineering)",
    "91.4",
    "4200",
  ],
  [
    "2022",
    "Nanyang Technological University",
    "College of Business (Nanyang Business School)",
    "Accountancy and Business",
    "95.0",
    "4300",
  ],
  [
    "2022",
    "Nanyang Technological University",
    "College of Engineering",
    "Computer Engineering",
    "94.8",
    "5600",
  ],
  [
    "2022",
    "Singapore Management University",
    "School of Economics",
    "Bachelor of Science (Economics)",
    "93.5",
    "4800",
  ],
  [
    "2022",
    "Singapore Institute of Technology",
    "Engineering",
    "Bachelor of Engineering with Honours in Sustainable Infrastructure Engineering (Land)",
    "90.2",
    "4000",
  ],
  [
    "2021",
    "National University of Singapore",
    "Faculty of Arts & Social Sciences",
    "Bachelor of Arts",
    "85.7",
    "3600",
  ],
  [
    "2021",
    "National University of Singapore",
    "School of Computing",
    "Bachelor of Computing (Computer Science)",
    "94.6",
    "5800",
  ],
  [
    "2021",
    "Nanyang Technological University",
    "College of Engineering",
    "Computer Engineering",
    "93.2",
    "5000",
  ],
  [
    "2021",
    "Singapore Management University",
    "School of Economics",
    "Bachelor of Science (Economics)",
    "91.0",
    "4500",
  ],
  [
    "2021",
    "Singapore University of Technology and Design",
    "Engineering Product Development",
    "Bachelor of Engineering (Engineering Product Development)",
    "89.9",
    "4300",
  ],
].map((row, index) => toRecord(index + 1, row))

const metadataHandler = (resourceId: string) =>
  http.get(
    `https://api-production.data.gov.sg/v2/public/api/datasets/${resourceId}/metadata`,
    () =>
      HttpResponse.json({
        data: {
          name: "Graduate Employment Survey - NTU, NUS, SIT, SMU, SUSS & SUTD",
          format: "CSV",
          // Below the 4MB limit, so the table loads every row and searches
          // on the client, as the real small dataset does.
          datasetSize: 200 * 1024,
          columnMetadata: {
            metaMapping: Object.fromEntries(
              COLUMNS.map(([name, columnTitle], index) => [
                name,
                { name, columnTitle, index: String(index) },
              ]),
            ),
          },
        },
      }),
  )

// Mirrors the parts of CKAN's datastore_search that the table uses:
// exact-match `filters`, then `offset` and `limit`.
const datastoreSearchHandler = (resourceId: string) =>
  http.get("https://data.gov.sg/api/action/datastore_search", ({ request }) => {
    const params = new URL(request.url).searchParams
    if (params.get("resource_id") !== resourceId) return undefined

    const filters = JSON.parse(params.get("filters") ?? "{}") as Record<
      string,
      string
    >
    const matching = DGS_SMALL_DATASET_FIXTURE.filter((record) =>
      Object.entries(filters).every(
        ([key, value]) =>
          String(record[key as keyof DgsFixtureRecord]) === value,
      ),
    )
    const offset = Number(params.get("offset") ?? 0)
    const limit = Number(params.get("limit") ?? 100)

    return HttpResponse.json({
      success: true,
      result: {
        records: matching.slice(offset, offset + limit),
        total: matching.length,
      },
    })
  })

// Handlers for `parameters.msw.handlers` on stories that show the small DGS
// dataset.
export const dgsSmallDatasetHandlers = [
  metadataHandler(DGS_SMALL_DATASET_RESOURCE_ID),
  datastoreSearchHandler(DGS_SMALL_DATASET_RESOURCE_ID),
]

export const dgsSmallDatasetMetadataHandler = metadataHandler(
  DGS_SMALL_DATASET_RESOURCE_ID,
)

// Wait until the table has rows, so the screenshot never catches
// "Loading...".
export const waitForDgsTableLoaded = async (canvasElement: HTMLElement) => {
  const screen = within(canvasElement)
  await waitFor(
    async () => {
      await expect(screen.queryByText("Loading...")).not.toBeInTheDocument()
      await expect(
        screen.getAllByText("National University of Singapore").length,
      ).toBeGreaterThan(0)
    },
    { timeout: 5000 },
  )
}
