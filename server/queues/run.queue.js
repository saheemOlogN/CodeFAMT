const { randomUUID } = require("node:crypto")
const { Queue } = require("bullmq")

const runQueueName = "runs"
const runTTL = 600

const runKey = (name, userId, runId) => `codefamt:${name}:${userId}:${runId}`

const createRunQueue = (connection, name = runQueueName) => {
    const queue = new Queue(name, {
        connection,
        defaultJobOptions: {
            removeOnComplete: true,
            removeOnFail: true
        }
    })

    queue.on("error", (error) => {
        console.error("Run queue error", error.code || error.name)
    })

    return queue
}

const enqueueRun = async (queue, redis, userId, request) => {
    const runId = randomUUID()
    const key = runKey(queue.name, userId, runId)

    await redis.set(key, JSON.stringify({ status: "pending", request }), "EX", runTTL)

    try {
        await queue.add("run", { userId: userId.toString() }, { jobId: runId })
    } catch (error) {
        await redis.del(key)
        throw error
    }

    return runId
}

module.exports = { runQueueName, runTTL, runKey, createRunQueue, enqueueRun }
