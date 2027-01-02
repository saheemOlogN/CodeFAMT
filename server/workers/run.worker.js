const { Worker } = require("bullmq")
const createRedisConnection = require("../config/redis")
const executeCode = require("../services/execution.service")
const { runQueueName, runKey, runTTL } = require("../queues/run.queue")

const createRunWorker = (connection, execute = executeCode, name = runQueueName) => {
    const processJob = async (job) => {
        if (job.name !== "run" || !job.data.userId) {
            throw new Error("Invalid run job")
        }

        const key = runKey(name, job.data.userId, job.id)
        const data = await connection.get(key)
        if (!data) return

        const { request } = JSON.parse(data)
        if (!request) return

        const save = (record) => connection.set(key, JSON.stringify(record), "EX", runTTL, "XX")
        const started = await save({ status: "running", request })
        if (!started) return

        try {
            const result = await execute(request)
            await save({ status: "completed", result })
        } catch (error) {
            await save({ status: "failed" })
            throw error
        }
    }

    const worker = new Worker(name, processJob, {
        connection,
        concurrency: 3
    })

    worker.on("failed", (job, error) => {
        console.error("Run job failed", job?.id, error.code || error.name)
    })

    worker.on("error", (error) => {
        console.error("Run worker error", error.code || error.name)
    })

    return worker
}

if (require.main === module) {
    require("dotenv").config()

    if (!process.env.ONECOMPILER_API_KEY?.trim()) {
        throw new Error("ONECOMPILER_API_KEY is missing")
    }

    const redis = createRedisConnection({ maxRetriesPerRequest: null })
    const worker = createRunWorker(redis)

    worker.on("ready", () => console.log("Run worker ready"))

    const shutdown = async () => {
        await worker.close()
        redis.disconnect()
    }

    process.once("SIGINT", shutdown)
    process.once("SIGTERM", shutdown)
}

module.exports = createRunWorker
