const mongoose = require("mongoose")
const Problem = require("../models/problem.model")
const Contest = require("../models/contest.model")
const Registration = require("../models/registration.model")
const Submission = require("../models/submission.model")
const TestCase = require("../models/testcase.model")
const languageTypes = require("../constants/languageTypes")
const generateStarterCode = require("../generators/starterCode.generator")


const createProblem = async (req, res) => {
    try {
        const {
            title,
            description,
            difficulty,
            functionName,
            parameters,
            returnType,
            inputFormat,
            outputFormat,
            constraints,
            examples,
            timeLimit,
            memoryLimit,
            tags
        } = req.body || {}

        if (
            !title ||
            !description ||
            !difficulty ||
            !inputFormat ||
            !outputFormat ||
            !constraints
        ) {
            return res.status(400).json({
                success: false,
                message: "All required fields must be provided"
            })
        }

        const problem = await Problem.create({
            title,
            description,
            difficulty,
            functionName,
            parameters,
            returnType,
            inputFormat,
            outputFormat,
            constraints,
            examples,
            timeLimit,
            memoryLimit,
            tags,
            createdBy: req.user._id
        })

        return res.status(201).json({
            success: true,
            message: "Problem created successfully",
            problem
        })

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            })
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const listProblems = async (req, res, practiceOnly) => {
    try {
        const { difficulty, tag, search } = req.query

        const page = Number(req.query.page ?? 1)
        const limit = Number(req.query.limit ?? 10)

        if (
            !Number.isSafeInteger(page) ||
            !Number.isSafeInteger(limit) ||
            page < 1 ||
            limit < 1 ||
            limit > 100 ||
            !Number.isSafeInteger((page - 1) * limit)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters"
            })
        }

        const skip = (page - 1) * limit

        const filter = {}

        if (difficulty) {
            if (!["easy", "medium", "hard"].includes(difficulty)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid difficulty"
                })
            }

            filter.difficulty = difficulty
        }

        if (tag !== undefined) {
            if (typeof tag !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Invalid tag"
                })
            }

            if (tag.trim()) {
                filter.tags = tag.trim()
            }
        }

        if (search !== undefined) {
            if (typeof search !== "string" || search.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid search query"
                })
            }

            if (search.trim()) {
                filter.title = new RegExp(
                    RegExp.escape(search.trim()),
                    "i"
                )
            }
        }

        if (practiceOnly) {
            const problemIds = await Contest.distinct("problems.problemId", {
                isPublished: true,
                endTime: { $lte: new Date() }
            })

            filter._id = { $in: problemIds }
        }

        const [problems, totalProblems] = await Promise.all([
            Problem.find(filter)
                .select("title difficulty tags createdAt")
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            Problem.countDocuments(filter)
        ])

        if (practiceOnly && problems.length) {
            const pageIds = problems.map(problem => problem._id)

            const solvedIds = await Submission.distinct("problemId", {
                userId: req.user._id,
                problemId: { $in: pageIds },
                status: "completed",
                verdict: "accepted"
            })

            const solved = new Set(solvedIds.map(String))

            for (const problem of problems) {
                problem.isSolved = solved.has(String(problem._id))
            }
        }

        const totalPages = Math.ceil(totalProblems / limit)

        return res.status(200).json({
            success: true,
            currentPage: page,
            totalPages,
            totalProblems,
            count: problems.length,
            problems
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}


const getAllProblems = (req, res) => {
    return listProblems(req, res, false)
}

const getPracticeProblems = (req, res) => {
    return listProblems(req, res, true)
}

const getProblem = async (req, res, starterOnly) => {
    try {
        const { id } = req.params
        const { contestId, language } = req.query
        const { role, department, year } = req.user

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID"
            })
        }

        if (
            contestId !== undefined &&
            !mongoose.isObjectIdOrHexString(contestId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid contest ID"
            })
        }

        if (starterOnly && (typeof language !== "string" || !Object.hasOwn(languageTypes, language))) {
            return res.status(400).json({
                success: false,
                message: "Provide a supported language: c, cpp, java or python"
            })
        }

        const currentTime = new Date()

        if (role !== "admin") {
            if (contestId) {
                const contest = await Contest.findOne({
                    _id: contestId,
                    isPublished: true,
                    "problems.problemId": id,
                    startTime: { $lte: currentTime }
                }).lean()

                if (!contest) {
                    return res.status(404).json({
                        success: false,
                        message: "Problem unavailable in this contest"
                    })
                }

                const departmentAllowed =
                    contest.allowedDepartments.length === 0 ||
                    contest.allowedDepartments.includes(department)

                const yearAllowed =
                    contest.allowedYears.length === 0 ||
                    contest.allowedYears.includes(year)

                if (!departmentAllowed || !yearAllowed) {
                    return res.status(403).json({
                        success: false,
                        message: "You are not eligible for this contest"
                    })
                }

                const registration = await Registration.exists({
                    userId: req.user._id,
                    contestId,
                    status: "approved"
                })

                if (!registration) {
                    return res.status(403).json({
                        success: false,
                        message: "Approved registration is required"
                    })
                }

            } else {
                const isPracticeProblem = await Contest.exists({
                    isPublished: true,
                    "problems.problemId": id,
                    endTime: { $lte: currentTime }
                })

                if (!isPracticeProblem) {
                    return res.status(404).json({
                        success: false,
                        message: "Problem is not available for practice"
                    })
                }
            }
        }

        const fields = starterOnly
            ? "functionName parameters returnType"
            : "title description difficulty functionName parameters returnType inputFormat outputFormat constraints examples timeLimit memoryLimit tags"

        const problem = await Problem.findById(id).select(fields).lean()

        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found"
            })
        }

        if (starterOnly) {
            let starterCode

            try {
                starterCode = generateStarterCode(problem, language)
            } catch {
                return res.status(422).json({
                    success: false,
                    message: "This problem needs a valid function signature for the selected language"
                })
            }

            return res.status(200).json({
                success: true,
                language,
                starterCode
            })
        }

        return res.status(200).json({
            success: true,
            problem
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}


const getProblemById = (req, res) => {
    return getProblem(req, res, false)
}

const getStarterCode = (req, res) => {
    return getProblem(req, res, true)
}

const updateProblem = async (req, res) => {
    try {
        const { id } = req.params
        const updates = req.body || {}
        const fields = Object.keys(updates)

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID"
            })
        }

        if (!fields.length) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update"
            })
        }

        const allowedFields = [
            "title",
            "description",
            "difficulty",
            "functionName",
            "parameters",
            "returnType",
            "inputFormat",
            "outputFormat",
            "constraints",
            "examples",
            "timeLimit",
            "memoryLimit",
            "tags"
        ]

        const invalidField = fields.find(
            field => !allowedFields.includes(field)
        )

        if (invalidField !== undefined) {
            return res.status(400).json({
                success: false,
                message: `Cannot update field: ${invalidField}`
            })
        }

        const [problem, publishedContest, hasSubmissions] =
            await Promise.all([
                Problem.findById(id),

                Contest.exists({
                    "problems.problemId": id,
                    isPublished: true
                }),

                Submission.exists({
                    problemId: id
                })
            ])

        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found"
            })
        }

        if (publishedContest || hasSubmissions) {
            return res.status(409).json({
                success: false,
                message: "Cannot modify a published or previously attempted problem"
            })
        }

        for (const field of fields) {
            if (updates[field] === null) {
                return res.status(400).json({
                    success: false,
                    message: `${field} cannot be null`
                })
            }

            problem[field] = updates[field]
        }

        await problem.save()

        return res.status(200).json({
            success: true,
            message: "Problem updated successfully",
            problem
        })

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            })
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const deleteProblem = async (req, res) => {
    try {
        const { id } = req.params

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID"
            })
        }

        const problem = await Problem.findById(id)
            .select("updatedAt")
            .lean()

        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found"
            })
        }

        const [inContest, hasSubmissions, hasTests] =
            await Promise.all([
                Contest.exists({
                    "problems.problemId": id
                }),

                Submission.exists({
                    problemId: id
                }),

                TestCase.exists({
                    problemId: id
                })
            ])

        if (inContest) {
            return res.status(409).json({
                success: false,
                message: "Remove the problem from all contests first"
            })
        }

        if (hasSubmissions) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete a problem with existing submissions"
            })
        }

        if (hasTests) {
            return res.status(409).json({
                success: false,
                message: "Delete the associated test cases first"
            })
        }

        const result = await Problem.deleteOne({
            _id: id,
            updatedAt: problem.updatedAt
        })

        if (!result.deletedCount) {
            return res.status(409).json({
                success: false,
                message: "Problem changed or was deleted. Refresh and try again"
            })
        }

        return res.status(200).json({
            success: true,
            message: "Problem deleted successfully"
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}


module.exports = {
    createProblem,
    getAllProblems,
    getProblemById,
    getStarterCode,
    updateProblem,
    deleteProblem,
    getPracticeProblems
}
