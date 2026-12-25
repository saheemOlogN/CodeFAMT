const mongoose = require("mongoose")
const TestCase = require("../models/testcase.model")
const Problem = require("../models/problem.model")
const Contest = require("../models/contest.model")
const Submission = require("../models/submission.model")

const sendError = (res, status, message) => {
    return res.status(status).json({ success: false, message })
}

const handleError = (res, error) => {
    if (error.code === 11000) {
        return sendError(res, 409, "Test case order conflict. Check existing test cases before retrying")
    }

    if (error.name === "ValidationError") {
        return sendError(res, 400, "Invalid test case data")
    }

    return sendError(res, 500, "Internal server error")
}

const isValidTestCase = (testCase) => {
    return (
        testCase != null &&
        typeof testCase === "object" &&
        !Array.isArray(testCase) &&
        (testCase.input === undefined || typeof testCase.input === "string") &&
        typeof testCase.expectedOutput === "string"
    )
}

const getNextOrder = async (problemId) => {
    const lastTestCase = await TestCase.findOne({ problemId })
        .sort({ order: -1 })
        .select("order")
        .lean()

    return (lastTestCase?.order ?? 0) + 1
}

const createTestCase = async (req, res) => {
    try {
        const { problemId } = req.params

        if (!isValidTestCase(req.body)) {
            return sendError(res, 400, "Input and expected output must be strings")
        }

        const editError = await checkProblemEditability(problemId)

        if (editError) {
            return sendError(res, editError.status, editError.message)
        }

        const { input = "", expectedOutput } = req.body
        const order = await getNextOrder(problemId)

        const testCase = await TestCase.create({
            problemId,
            input,
            expectedOutput,
            order
        })

        return res.status(201).json({
            success: true,
            message: "Test case created successfully",
            testCase: {
                _id: testCase._id,
                problemId: testCase.problemId,
                order: testCase.order
            }
        })

    } catch (error) {
        return handleError(res, error)
    }
}

const bulkCreateTestCases = async (req, res) => {
    try {
        const { problemId } = req.params
        const { testCases } = req.body || {}

        if (!Array.isArray(testCases) || !testCases.length) {
            return sendError(res, 400, "Provide a non-empty array of test cases")
        }

        const invalidIndex = testCases.findIndex(testCase => !isValidTestCase(testCase))

        if (invalidIndex !== -1) {
            return sendError(res, 400, `Invalid test case at position ${invalidIndex + 1}`)
        }

        const editError = await checkProblemEditability(problemId)

        if (editError) {
            return sendError(res, editError.status, editError.message)
        }

        const nextOrder = await getNextOrder(problemId)

        const documents = testCases.map((testCase, index) => ({
            problemId,
            input: testCase.input ?? "",
            expectedOutput: testCase.expectedOutput,
            order: nextOrder + index
        }))

        const created = await TestCase.insertMany(documents, { ordered: true })

        return res.status(201).json({
            success: true,
            message: "Test cases created successfully",
            count: created.length
        })

    } catch (error) {
        return handleError(res, error)
    }
}

const getTestCasesByProblem = async (req, res) => {
    try {
        const { problemId } = req.params

        if (!mongoose.isObjectIdOrHexString(problemId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID"
            })
        }

        const problem = await Problem.exists({
            _id: problemId
        })

        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found"
            })
        }

        const testCases = await TestCase.find({
            problemId
        })
            .select("order input expectedOutput")
            .sort({ order: 1 })
            .lean()

        return res.status(200).json({
            success: true,
            count: testCases.length,
            testCases
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const checkProblemEditability = async (problemId) => {
    if (!mongoose.isObjectIdOrHexString(problemId)) {
        return { status: 400, message: "Invalid problem ID" }
    }

    const [problem, publishedContest, hasSubmissions] =
        await Promise.all([
            Problem.exists({
                _id: problemId
            }),

            Contest.exists({
                "problems.problemId": problemId,
                isPublished: true
            }),

            Submission.exists({
                problemId
            })
        ])

    if (!problem) {
        return {
            status: 404,
            message: "Problem not found"
        }
    }

    if (publishedContest || hasSubmissions) {
        return {
            status: 409,
            message: "Cannot modify a published or previously attempted problem"
        }
    }

    return null
}

const updateTestCase = async (req, res) => {
    try {
        const { problemId, testCaseId } = req.params
        const updates = req.body || {}
        const fields = Object.keys(updates)

        if (!mongoose.isObjectIdOrHexString(testCaseId)) {
            return sendError(res, 400, "Invalid test case ID")
        }

        if (!fields.length) {
            return sendError(res, 400, "Provide at least one field to update")
        }

        for (const field of fields) {
            if (field !== "input" && field !== "expectedOutput") {
                return sendError(res, 400, `Cannot update field: ${field}`)
            }

            if (typeof updates[field] !== "string") {
                return sendError(res, 400, `${field} must be a string`)
            }
        }

        const editError = await checkProblemEditability(problemId)

        if (editError) {
            return sendError(res, editError.status, editError.message)
        }

        const testCase = await TestCase.findOneAndUpdate(
            { _id: testCaseId, problemId },
            { $set: updates },
            { returnDocument: "after", runValidators: true }
        ).select("order")

        if (!testCase) {
            return sendError(res, 404, "Test case not found")
        }

        return res.status(200).json({
            success: true,
            message: "Test case updated successfully",
            testCase
        })

    } catch (error) {
        return handleError(res, error)
    }
}

const deleteTestCase = async (req, res) => {
    try {
        const { problemId, testCaseId } = req.params

        if (!mongoose.isObjectIdOrHexString(testCaseId)) {
            return sendError(res, 400, "Invalid test case ID")
        }

        const editError = await checkProblemEditability(problemId)

        if (editError) {
            return sendError(res, editError.status, editError.message)
        }

        const result = await TestCase.deleteOne({ _id: testCaseId, problemId })

        if (!result.deletedCount) {
            return sendError(res, 404, "Test case not found")
        }

        return res.status(200).json({
            success: true,
            message: "Test case deleted successfully"
        })

    } catch (error) {
        return handleError(res, error)
    }
}

const deleteAllTestCases = async (req, res) => {
    try {
        const { problemId } = req.params
        const editError = await checkProblemEditability(problemId)

        if (editError) {
            return sendError(res, editError.status, editError.message)
        }

        const result = await TestCase.deleteMany({ problemId })

        return res.status(200).json({
            success: true,
            message: result.deletedCount
                ? "All test cases deleted successfully"
                : "No test cases found",
            deletedCount: result.deletedCount
        })

    } catch (error) {
        return handleError(res, error)
    }
}

module.exports = {
    createTestCase,
    bulkCreateTestCases,
    getTestCasesByProblem,
    updateTestCase,
    deleteTestCase,
    deleteAllTestCases
}
