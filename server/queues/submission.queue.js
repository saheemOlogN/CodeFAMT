const { Queue } = require("bullmq")

const submissionQueueName = "submissions"

const createSubmissionQueue = (connection, name = submissionQueueName) => {
    const queue = new Queue(name, {
        connection,
        defaultJobOptions: {
            removeOnComplete: 100,
            removeOnFail: 100
        }
    })

    queue.on("error", (error) => {
        console.error("Submission queue error", error.code || error.name)
    })

    return queue
}

const enqueueSubmission = (queue, submissionId) => {
    const id = submissionId.toString()

    return queue.add("judge", { submissionId: id }, { jobId: id })
}

module.exports = { submissionQueueName, createSubmissionQueue, enqueueSubmission }
