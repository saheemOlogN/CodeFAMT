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

const getSubmissionById = async (req, res) => {
    try {
        const { id } = req.params

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid submission ID"
            })
        }

        const filter = { _id: id }

        if (req.user.role !== "admin") {
            filter.userId = req.user._id
        }

        const submission = await Submission.findOne(filter)
            .select("userId problemId contestId mode language +sourceCode status verdict")
            .select("executionTime memoryUsed totalTestCases passedTestCases submittedAt completedAt")
            .lean()

        if (!submission) {
            return res.status(404).json({
                success: false,
                message: "Submission not found"
            })
        }

        return res.status(200).json({
            success: true,
            submission
        })
    } catch {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const listSubmissions = async (req, res, scope) => {
    try {
        const contestOnly = scope === "contest"
        const allSubmissions = scope === "all"
        const isAdmin = req.user.role === "admin"
        const includeStudents = isAdmin && (contestOnly || allSubmissions)

        if (allSubmissions && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: "Admin privileges required"
            })
        }

        if (req.user.role !== "student" && !includeStudents) {
            return res.status(403).json({
                success: false,
                message: "You cannot access this submission history"
            })
        }

        const page = Number(req.query.page ?? 1)
        const limit = Number(req.query.limit ?? 10)
        const skip = (page - 1) * limit

        if (
            !Number.isSafeInteger(page) || page < 1 ||
            !Number.isSafeInteger(limit) || limit < 1 || limit > 10 ||
            !Number.isSafeInteger(skip)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters"
            })
        }

        const filter = includeStudents ? {} : { userId: req.user._id }

        if (allSubmissions) {
            for (const field of ["userId", "contestId", "problemId"]) {
                const value = req.query[field]
                if (value === undefined) continue

                if (!mongoose.isObjectIdOrHexString(value)) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid ${field}`
                    })
                }

                filter[field] = value
            }
        }

        if (contestOnly) {
            const { contestId } = req.params

            if (!mongoose.isObjectIdOrHexString(contestId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid contest ID"
                })
            }

            filter.contestId = contestId
            filter.mode = "contest"
        }

        if (scope === "problem" || (contestOnly && req.query.problemId !== undefined)) {
            const problemId = contestOnly ? req.query.problemId : req.params.problemId

            if (!mongoose.isObjectIdOrHexString(problemId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid problem ID"
                })
            }

            filter.problemId = problemId
        }

        for (const field of ["mode", "language", "status", "verdict"]) {
            const value = req.query[field]
            if (value === undefined) continue

            if (
                !Submission.schema.path(field).enumValues.includes(value) ||
                (filter.contestId && field === "mode" && value !== "contest")
            ) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid ${field}`
                })
            }

            filter[field] = value
        }

        if (contestOnly) {
            const contestFilter = { _id: filter.contestId }
            if (!includeStudents) contestFilter.isPublished = true

            if (!await Contest.exists(contestFilter)) {
                return res.status(404).json({
                    success: false,
                    message: "Contest not found"
                })
            }
        }

        const query = Submission.find(filter)
            .select("problemId contestId mode language status verdict submittedAt completedAt")
            .select("executionTime memoryUsed passedTestCases totalTestCases")
            .sort({ submittedAt: -1, _id: -1 })
            .skip(skip)
            .limit(limit)
            .populate("problemId", "title difficulty")
            .populate("contestId", "title type")

        if (includeStudents) {
            query.select("userId").populate("userId", "name")
        }

        const [submissions, totalSubmissions] = await Promise.all([
            query.lean(),
            Submission.countDocuments(filter)
        ])

        return res.status(200).json({
            success: true,
            currentPage: page,
            totalPages: Math.ceil(totalSubmissions / limit),
            totalSubmissions,
            count: submissions.length,
            submissions
        })
    } catch {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const getMySubmissions = (req, res) => {
    return listSubmissions(req, res, "personal")
}

const getProblemSubmissions = (req, res) => {
    return listSubmissions(req, res, "problem")
}

const getContestSubmissions = (req, res) => {
    return listSubmissions(req, res, "contest")
}

const getAllSubmissions = (req, res) => {
    return listSubmissions(req, res, "all")
}

module.exports = {
    submitCode,
    getSubmissionById,
    getMySubmissions,
    getProblemSubmissions,
    getContestSubmissions,
    getAllSubmissions
}
