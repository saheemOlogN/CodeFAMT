const mongoose = require("mongoose")
const Contest = require("../models/contest.model")
const Problem = require("../models/problem.model")
const Registration = require("../models/registration.model")
const Submission = require("../models/submission.model")
const { enqueueSubmission } = require("../queues/submission.queue")

const validateSubmission = ({ problemId, mode, contestId, language, sourceCode, requestId }) => {
    if (!mongoose.isObjectIdOrHexString(problemId)) {
        return "Invalid problem ID"
    }

    if (!["practice", "contest"].includes(mode)) {
        return "Invalid submission mode"
    }

    if (mode === "contest" && !mongoose.isObjectIdOrHexString(contestId)) {
        return "A valid contest ID is required"
    }

    if (mode === "practice" && contestId != null) {
        return "Practice submissions cannot have a contest ID"
    }

    if (!Submission.schema.path("language").enumValues.includes(language)) {
        return "Unsupported language"
    }

    if (typeof sourceCode !== "string" || !sourceCode.trim()) {
        return "Source code is required"
    }

    if (typeof requestId !== "string" || !requestId.trim()) {
        return "Request ID is required"
    }
}

const checkAccess = async (user, submission) => {
    const { problemId, contestId, mode, submittedAt } = submission
    const filter = { isPublished: true, "problems.problemId": problemId }

    if (mode === "practice") {
        const available = await Contest.exists({
            ...filter,
            endTime: { $lte: submittedAt }
        })

        if (!available) return "Problem is not available for practice"
    } else {
        const contest = await Contest.findOne({
            ...filter,
            _id: contestId,
            startTime: { $lte: submittedAt },
            endTime: { $gt: submittedAt }
        }).select("allowedDepartments allowedYears").lean()

        if (!contest) return "Problem unavailable in an active contest"

        const { allowedDepartments, allowedYears } = contest

        if (allowedDepartments.length && !allowedDepartments.includes(user.department)) {
            return "Your department is not eligible for this contest"
        }

        if (allowedYears.length && !allowedYears.includes(user.year)) {
            return "Your year is not eligible for this contest"
        }

        const approved = await Registration.exists({
            userId: user._id,
            contestId,
            status: "approved"
        })

        if (!approved) return "Approved registration is required"
    }

    const problem = await Problem.exists({ _id: problemId })
    if (!problem) return "Problem unavailable"
}

const submitCode = async (req, res) => {
    const submittedAt = new Date()
    const reject = (status, message) => res.status(status).json({ success: false, message })

    try {
        if (req.user.role !== "student") {
            return reject(403, "Only students can submit code")
        }

        const body = req.body || {}
        const errorMessage = validateSubmission(body)
        if (errorMessage) return reject(400, errorMessage)

        const { problemId, mode, contestId, language, sourceCode, requestId } = body
        const key = { userId: req.user._id, requestId: requestId.trim() }
        const data = { ...key, problemId, mode, contestId, language, sourceCode, submittedAt }
        const findExisting = () => Submission.findOne(key).select("+sourceCode")

        let submission = await findExisting()

        if (!submission) {
            const denied = await checkAccess(req.user, data)
            if (denied) return reject(403, denied)

            try {
                submission = await Submission.create(data)
            } catch (error) {
                if (error.code !== 11000) throw error
                submission = await findExisting()
                if (!submission) throw error
            }
        }

        if (
            !submission.problemId.equals(problemId) ||
            submission.mode !== mode ||
            (mode === "contest" && !submission.contestId.equals(contestId)) ||
            submission.language !== language ||
            submission.sourceCode !== sourceCode
        ) {
            return reject(409, "Request ID already used for a different submission")
        }

        const submissionId = submission._id
        const status = submission.status

        if (status === "pending") {
            try {
                await enqueueSubmission(req.app.locals.submissionQueue, submissionId)
            } catch {
                return res.status(503).json({
                    success: false,
                    message: "Submission saved. Retry with the same request ID to confirm queueing.",
                    submissionId,
                    status
                })
            }
        }

        const finished = status === "completed" || status === "failed"

        return res.status(finished ? 200 : 202).json({
            success: true,
            submissionId,
            status,
            submittedAt: submission.submittedAt,
            verdict: submission.verdict
        })
    } catch {
        return reject(500, "Internal server error")
    }
}

module.exports = { submitCode }
