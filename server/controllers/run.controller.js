const mongoose = require("mongoose")
const Problem = require("../models/problem.model")
const checkAccess = require("../utils/checkProblemAccess")
const generateDriverCode = require("../generators/driverCode.generator")
const { enqueueRun, runKey } = require("../queues/run.queue")

const runCode = async (req, res) => {
    const reject = (status, message) => res.status(status).json({ success: false, message })
    if (req.user.role !== "student") return reject(403, "Only students can run code")

    const { problemId, contestId, language, sourceCode, input, exampleIndex } = req.body || {}

    if (!mongoose.isObjectIdOrHexString(problemId)) return reject(400, "Invalid problem ID")
    if (contestId != null && !mongoose.isObjectIdOrHexString(contestId)) {
        return reject(400, "Invalid contest ID")
    }

    if (input !== undefined && exampleIndex !== undefined) {
        return reject(400, "Choose either custom input or an example")
    }

    const denied = await checkAccess(req.user, {
        problemId,
        contestId,
        mode: contestId == null ? "practice" : "contest",
        submittedAt: new Date()
    })
    if (denied) return reject(403, denied)

    const problem = await Problem.findById(problemId)
        .select("functionName parameters returnType examples.input")
        .lean()

    if (!problem) return reject(404, "Problem unavailable")

    let values = input
    if (values === undefined) {
        const index = exampleIndex === undefined ? 0 : exampleIndex
        if (!Number.isInteger(index) || !problem.examples?.[index]) {
            return reject(400, "Select an available example or provide custom input")
        }

        try {
            values = JSON.parse(problem.examples[index].input)
        } catch {
            return reject(400, "Example input is not valid JSON. Provide custom input.")
        }
    }

    let request
    try {
        const driver = generateDriverCode(problem, language, sourceCode)
        request = { language, sourceCode: driver.sourceCode, stdin: driver.formatInput(values) }
    } catch (error) {
        return reject(400, error.message)
    }

    const { runQueue, redis } = req.app.locals
    try {
        const runId = await enqueueRun(runQueue, redis, req.user._id, request)
        return res.status(202).json({ success: true, runId, status: "pending" })
    } catch {
        return reject(503, "Unable to queue run")
    }
}

const getRunById = async (req, res) => {
    const runId = req.params.id
    if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId)) {
        return res.status(400).json({ success: false, message: "Invalid run ID" })
    }

    const { runQueue, redis } = req.app.locals
    const data = await redis.get(runKey(runQueue.name, req.user._id, runId))

    if (!data) {
        return res.status(404).json({ success: false, message: "Run not found or expired" })
    }

    const { status, result } = JSON.parse(data)
    res.set("Cache-Control", "no-store")
    return res.json({ success: true, runId, status, result })
}

module.exports = { runCode, getRunById }
