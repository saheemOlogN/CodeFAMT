const { Worker } = require("bullmq")
const { submissionQueueName } = require("../queues/submission.queue")

const createSubmissionWorker = (connection, judgeSubmission, name = submissionQueueName) => {
    const processJob = async (job) => {
        const { submissionId } = job.data

        if (job.name !== "judge" || !submissionId || submissionId !== job.id) {
            throw new Error("Invalid submission job")
        }

        return judgeSubmission(submissionId)
    }

    const worker = new Worker(name, processJob, {
        connection,
        concurrency: 5
    })

    worker.on("failed", (job, error) => {
        console.error("Submission job failed", job?.id, error.code || error.name)
    })

    worker.on("error", (error) => {
        console.error("Submission worker error", error.code || error.name)
    })

    return worker
}

module.exports = createSubmissionWorker
