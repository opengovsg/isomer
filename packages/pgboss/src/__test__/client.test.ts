import type { Mock } from "vitest"
import type { HeartbeatOptions } from "~/utils"
import { sendHeartbeat } from "~/utils"

import { type BaseLogger, pino } from "@isomer/logging"

import type { GlobalWithPgBoss } from ".."
import { registerPgbossJob } from ".."
import { env } from "../env"

const logger: BaseLogger = pino({ level: "silent" })

describe("client", () => {
  let globalForPgboss: GlobalWithPgBoss
  beforeEach(() => {
    globalForPgboss = global as unknown as GlobalWithPgBoss
    globalForPgboss.pgBoss = undefined
    globalForPgboss.registeredPgbossJobs = new Set<string>()
  })
  afterEach(() => {
    env.ENABLE_CRON_WORKERS = true
    vi.restoreAllMocks()
  })
  describe("registerPgbossJob", () => {
    it("does not start PgBoss or register a job when cron workers are disabled", async () => {
      // Arrange
      env.ENABLE_CRON_WORKERS = false
      const handler = vi.fn().mockResolvedValue(undefined)

      // Act
      const { stop } = await registerPgbossJob(
        logger,
        "disabled-job",
        "* * * * *",
        handler,
      )

      // Assert
      expect(globalForPgboss.pgBoss).toBeUndefined()
      expect(globalForPgboss.registeredPgbossJobs).toEqual(new Set())
      expect(handler).not.toHaveBeenCalled()
      expect(stop()).toBeUndefined()
    })

    it("creates queue, registers worker, and schedules job", async () => {
      // Arrange
      const handler = vi.fn().mockResolvedValue(undefined)

      // Act
      const { stop } = await registerPgbossJob(
        logger,
        "test-job",
        "* * * * *",
        handler,
      )

      // expect the global PgBoss instance to have the job registered, as per singleton pattern
      // Assert
      expect(globalForPgboss.registeredPgbossJobs.has("test-job")).toBe(true)
      expect(globalForPgboss.pgBoss).toBeDefined()
      // the handler should not have been called yet
      expect(handler).not.toHaveBeenCalled()

      // verify that the schedule was created in the database
      // Arrange / Act
      const existingSchedules = await globalForPgboss.pgBoss!.getSchedules()

      // Assert
      expect(existingSchedules.length).toBe(1)

      // Arrange / Act
      const schedule = existingSchedules[0]

      // Assert
      expect(schedule!.cron).toBe("* * * * *")
      expect(schedule!.name).toBe("test-job")

      // verify that the queue was created in the database
      // Arrange / Act
      const queue = await globalForPgboss.pgBoss!.getQueue("test-job")

      // Assert
      expect(queue).toBeDefined()

      // verify that calling stop works
      // Arrange
      const offWorkSpy = vi
        .spyOn(globalForPgboss.pgBoss!, "offWork")
        .mockResolvedValue()

      // Act
      await stop()

      // Assert
      expect(offWorkSpy).toHaveBeenCalledTimes(1)
    })

    it("does not register the job again if already registered", async () => {
      // Arrange
      const handler = vi.fn().mockResolvedValue(undefined)

      // First registration
      await registerPgbossJob(logger, "test-job", "* * * * *", handler)

      // Second registration attempt
      const { stop } = await registerPgbossJob(
        logger,
        "test-job",
        "* * * * *",
        handler,
      )

      // Verify that only one schedule exists in the database
      // Act
      const existingSchedules = await globalForPgboss.pgBoss!.getSchedules()

      // Assert
      expect(existingSchedules.length).toBe(1)

      // Verify that calling stop works
      // Arrange
      const offWorkSpy = vi
        .spyOn(globalForPgboss.pgBoss!, "offWork")
        .mockResolvedValue()

      // Act
      await stop()

      // Assert
      expect(offWorkSpy).toHaveBeenCalledTimes(1)
    })
  })
  describe("sendHeartbeat", () => {
    let fetchMock: Mock
    beforeEach(() => {
      fetchMock = vi.fn()
      global.fetch = fetchMock
    })
    const MOCK_URL = "http://example.com/heartbeat"
    it("sends heartbeat successfully on first attempt", async () => {
      // Mock fetch to succeed on first attempt with a 200 response
      // Arrange
      fetchMock.mockResolvedValueOnce({ ok: true, status: 200 })
      const options: HeartbeatOptions = {
        heartbeatURL: MOCK_URL,
      }

      // Act
      await sendHeartbeat(logger, "job-123", options)

      // Assert
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(fetchMock).toHaveBeenCalledWith(MOCK_URL, {
        method: "POST",
      })
    })
    it("tries a max of 3 times before failing", async () => {
      // Mock fetch to fail with a 500 response
      // Arrange
      fetchMock.mockResolvedValue({ ok: false, status: 500 })
      const options: HeartbeatOptions = {
        heartbeatURL: MOCK_URL,
      }

      // Act
      await sendHeartbeat(logger, "job-123", options)

      // Assert
      expect(fetchMock).toHaveBeenCalledTimes(3)
      expect(fetchMock).toHaveBeenCalledWith(MOCK_URL, {
        method: "POST",
      })
    })
  })
})
