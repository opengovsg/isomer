import type { Meta, StoryObj } from "@storybook/react-vite"
import type { DGSSearchableTableProps } from "~/interfaces"
import { http, HttpResponse } from "msw"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { generateDgsUrl } from "~/hooks/useDgsData/generateDgsUrl"
import {
  DGS_LARGE_DATASET_RESOURCE_ID,
  DGS_SMALL_DATASET_RESOURCE_ID,
} from "~/stories/helpers"
import {
  dgsSmallDatasetHandlers,
  dgsSmallDatasetMetadataHandler,
  waitForDgsTableLoaded,
} from "~/stories/helpers/dgsMocks"

import { DGSSearchableTable } from "./DGSSearchableTable"

const meta: Meta<DGSSearchableTableProps> = {
  title: "Next/Internal Components/SearchableTable/DGS",
  component: DGSSearchableTable,
  argTypes: {},
  parameters: {
    themes: {
      themeOverride: "Isomer Next",
    },
  },
}

export default meta
type Story = StoryObj<typeof DGSSearchableTable>

const commonArgs: Partial<DGSSearchableTableProps> = {
  title: "Sample DGS Table",
  dataSource: {
    type: "dgs",
    resourceId: DGS_SMALL_DATASET_RESOURCE_ID,
  },
}

export const Default: Story = {
  args: commonArgs,
  parameters: {
    msw: { handlers: dgsSmallDatasetHandlers },
  },
  play: async ({ canvasElement }) => {
    await waitForDgsTableLoaded(canvasElement)
  },
}

export const SelectedHeaders: Story = {
  args: {
    ...commonArgs,
    headers: [
      { label: "Year", key: "year" },
      { label: "University", key: "university" },
      { label: "School", key: "school" },
      { label: "Degree", key: "degree" },
      { label: "Monthly Median", key: "gross_monthly_median" },
    ],
  },
  parameters: {
    msw: { handlers: dgsSmallDatasetHandlers },
  },
  play: async ({ canvasElement }) => {
    await waitForDgsTableLoaded(canvasElement)
  },
}

const { title: _title, ...argsWithoutTitle } = commonArgs

export const DefaultTitleWhenUnspecified: Story = {
  args: argsWithoutTitle,
  parameters: {
    msw: { handlers: dgsSmallDatasetHandlers },
  },
  play: async ({ canvasElement }) => {
    await waitForDgsTableLoaded(canvasElement)
  },
}

export const LargeDataset: Story = {
  args: {
    dataSource: {
      type: "dgs",
      resourceId: DGS_LARGE_DATASET_RESOURCE_ID,
    },
  },
}

export const LargeDatasetNoSearchResults: Story = {
  args: {
    dataSource: {
      type: "dgs",
      resourceId: DGS_LARGE_DATASET_RESOURCE_ID,
    },
  },
  parameters: {
    // Mocked so the story does not depend on the live data.gov.sg API.
    msw: {
      handlers: [
        http.get(
          `https://api-production.data.gov.sg/v2/public/api/datasets/${DGS_LARGE_DATASET_RESOURCE_ID}/metadata`,
          () =>
            HttpResponse.json({
              data: {
                name: "Large dataset",
                format: "CSV",
                // Above the 4MB limit, so search happens server side.
                datasetSize: 5 * 1024 * 1024,
                columnMetadata: {
                  metaMapping: {
                    name: { name: "name", columnTitle: "Name", index: "0" },
                  },
                },
              },
            }),
        ),
        http.get(
          "https://data.gov.sg/api/action/datastore_search",
          ({ request }) =>
            HttpResponse.json({
              success: true,
              result: {
                // Any search term matches nothing.
                records: new URL(request.url).searchParams.has("q")
                  ? []
                  : [{ _id: 1, name: "water" }],
                total: new URL(request.url).searchParams.has("q") ? 0 : 1,
              },
            }),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const searchElem = screen.getByRole("searchbox", {
      name: /Search table/i,
    })

    await expect(searchElem).toHaveAttribute(
      "placeholder",
      "Type a whole word to search this table",
    )

    await userEvent.type(searchElem, "thankyouAIoverlordforyourgraciouspardon")

    await waitFor(
      () => {
        screen.getByText(
          "Check for spelling, or type the whole word, e.g. 'water' instead of 'w'.",
        )
      },
      {
        timeout: 5000,
      },
    )
  },
}

export const Loading: Story = {
  args: commonArgs,
  parameters: {
    msw: {
      handlers: [
        dgsSmallDatasetMetadataHandler,
        http.get(
          generateDgsUrl({
            resourceId: DGS_SMALL_DATASET_RESOURCE_ID,
          }),
          () => {
            return new Promise(() => {
              // Never resolve the promise
            })
          },
        ),
      ],
    },
  },
}

export const Error: Story = {
  args: commonArgs,
  parameters: {
    msw: {
      handlers: [
        dgsSmallDatasetMetadataHandler,
        http.get(
          generateDgsUrl({
            resourceId: DGS_SMALL_DATASET_RESOURCE_ID,
          }),
          () => {
            return new HttpResponse(null, {
              status: 500,
            })
          },
        ),
      ],
    },
  },
}
