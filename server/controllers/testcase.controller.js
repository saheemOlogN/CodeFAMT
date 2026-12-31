const mongoose = require("mongoose")
const TestCase = require("../models/testcase.model")
const Problem = require("../models/problem.model")
const Contest = require("../models/contest.model")
const Submission = require("../models/submission.model")
const validateTestCase = require("../utils/validateTestCase")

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

const prepareTestCase = (problem, testCase) => {
    if (!problem.functionName) {
        const { input = "", expectedOutput } = testCase ?? {}

        if (typeof input !== "string" || typeof expectedOutput !== "string") {
            return { error: "Input and expected output must be strings for legacy problems" }
        }

        return { input, expectedOutput, isStructured: false }
    }

    const error = validateTestCase(problem, testCase)
    if (error) return { error }

    return {
        input: JSON.stringify(testCase.input),
        expectedOutput: JSON.stringify(testCase.expectedOutput),
        isStructured: true
    }
}

const readTestCase = ({ isStructured, input, expectedOutput, ...metadata }) => {
    return {
        ...metadata,
        input: isStructured ? JSON.parse(input) : input,
        expectedOutput: isStructured ? JSON.parse(expectedOutput) : expectedOutput
    }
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

        const { problem, editError } = await checkProblemEditability(problemId)

        if (editError) {
            return sendError(res, editError.status, editError.message)
        }

        const prepared = prepareTestCase(problem, req.body)
        if (prepared.error) return sendError(res, 400, prepared.error)

        const order = await getNextOrder(problemId)

        const testCase = await TestCase.create({
            problemId,
            ...prepared,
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

        const { problem, editError } = await checkProblemEditability(problemId)

        if (editError) {
            return sendError(res, editError.status, editError.message)
        }

        const preparedCases = []

        for (const [index, testCase] of testCases.entries()) {
            const prepared = prepareTestCase(problem, testCase)
            if (prepared.error) {
                return sendError(res, 400, `Test case ${index + 1}: ${prepared.error}`)
            }

            preparedCases.push(prepared)
        }

        const nextOrder = await getNextOrder(problemId)
        const documents = preparedCases.map((prepared, index) => ({
            problemId,
            ...prepared,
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
            .select("order input expectedOutput isStructured")
            .sort({ order: 1 })
            .lean()

        return res.status(200).json({
            success: true,
            count: testCases.length,
            testCases: testCases.map(readTestCase)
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
        return { editError: { status: 400, message: "Invalid problem ID" } }
    }

    const [problem, publishedContest, hasSubmissions] =
        await Promise.all([
            Problem.findById(problemId).select("functionName parameters returnType").lean(),

            Contest.exists({
                "problems.problemId": problemId,
                isPublished: true
            }),

            Submission.exists({
                problemId
            })
        ])

    if (!problem) {
        return { editError: { status: 404, message: "Problem not found" } }
    }

    if (publishedContest || hasSubmissions) {
        return {
            editError: {
                status: 409,
                message: "Cannot modify a published or previously attempted problem"
            }
        }
    }

    return { problem }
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
        }

        const { problem, editError } = await checkProblemEditability(problemId)

        if (editError) {
            return sendError(res, editError.status, editError.message)
        }

        const testCase = await TestCase.findOne({ _id: testCaseId, problemId })
            .select("input expectedOutput isStructured order")

        if (!testCase) {
            return sendError(res, 404, "Test case not found")
        }

        const current = readTestCase(testCase.toObject())
        const prepared = prepareTestCase(problem, { ...current, ...updates })
        if (prepared.error) return sendError(res, 400, prepared.error)

        testCase.set(prepared)
        await testCase.save()

        return res.status(200).json({
            success: true,
            message: "Test case updated successfully",
            testCase: { _id: testCase._id, order: testCase.order }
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

        const { editError } = await checkProblemEditability(problemId)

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
        const { editError } = await checkProblemEditability(problemId)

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
