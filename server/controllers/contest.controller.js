const mongoose = require("mongoose")
const Contest = require("../models/contest.model")
const Registration = require("../models/registration.model")
const Submission = require("../models/submission.model")
const Problem = require("../models/problem.model")
const TestCase = require("../models/testcase.model")

const createContest = async (req, res) => {
    try {
        const {
            title,
            description,
            type,
            company,
            startTime,
            endTime,
            allowedDepartments,
            allowedYears,
            showLeaderboard
        } = req.body || {}

        if (!title || !description || !type || !startTime || !endTime) {
            return res.status(400).json({
                success: false,
                message: "All required fields must be provided"
            })
        }

        if (type === "placement" && !company) {
            return res.status(400).json({
                success: false,
                message: "Company name is required for placement contests"
            })
        }

        if (new Date(startTime) <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Contest start time must be in the future"
            })
        }

        const contest = await Contest.create({
            title,
            description,
            type,
            company,
            startTime,
            endTime,
            allowedDepartments,
            allowedYears,
            showLeaderboard,
            createdBy: req.user._id
        })

        return res.status(201).json({
            success: true,
            message: "Contest created successfully",
            contest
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

const getAllContests = async (req, res) => {
    try {
        const { role, department, year } = req.user

        let filter = {}

        if (role !== "admin") {
            filter = {
                isPublished: true,

                $and: [
                    {
                        $or: [
                            { allowedDepartments: { $size: 0 } },
                            { allowedDepartments: department }
                        ]
                    },
                    {
                        $or: [
                            { allowedYears: { $size: 0 } },
                            { allowedYears: year }
                        ]
                    }
                ]
            }
        }

        const contests = await Contest.find(filter)
            .select("title description type company startTime endTime allowedDepartments allowedYears isPublished showLeaderboard")
            .sort({ startTime: 1 })
            .lean()

        const currentTime = new Date()

        const formattedContests = contests.map((contest) => {
            let status

            if (currentTime < contest.startTime) {
                status = "upcoming"
            } else if (currentTime < contest.endTime) {
                status = "ongoing"
            } else {
                status = "completed"
            }

            return {
                ...contest,
                status
            }
        })

        return res.status(200).json({
            success: true,
            count: formattedContests.length,
            contests: formattedContests
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}


const getContestById = async (req, res) => {
    try {
        const { id } = req.params

        const { role, department, year } = req.user

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contest ID"
            })
        }

        const contest = await Contest.findById(id).lean()

        if (!contest) {
            return res.status(404).json({
                success: false,
                message: "Contest not found"
            })
        }

        const isAdmin = role === "admin"

        if (!isAdmin) {
            if (!contest.isPublished) {
                return res.status(404).json({
                    success: false,
                    message: "Contest not found"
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
        }

        const currentTime = new Date()

        let status

        if (currentTime < contest.startTime) {
            status = "upcoming"
        } else if (currentTime < contest.endTime) {
            status = "ongoing"
        } else {
            status = "completed"
        }

        let registrationStatus = null

        if (!isAdmin) {
            const registration = await Registration.findOne({
                userId: req.user._id,
                contestId: id
            }).select("status").lean()

            registrationStatus = registration?.status || "not_registered"
        }

        const canAccessProblems =
            isAdmin ||
            (registrationStatus === "approved" && status !== "upcoming")

        if (!canAccessProblems) {
            delete contest.problems
        }

        return res.status(200).json({
            success: true,
            contest: {
                ...contest,
                status,
                registrationStatus,
                canAccessProblems
            }
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}


const updateContest = async (req, res) => {
    try {
        const { id } = req.params
        const updates = req.body || {}
        const fields = Object.keys(updates)

        if (!mongoose.isObjectIdOrHexString(id) || !fields.length) {
            return res.status(400).json({
                success: false,
                message: "Provide a valid contest ID and at least one field"
            })
        }

        const contest = await Contest.findById(id)

        if (!contest) {
            return res.status(404).json({
                success: false,
                message: "Contest not found"
            })
        }

        const now = new Date()
        const hasStarted = contest.startTime <= now

        const allowedFields = ["showLeaderboard"]

        if (!hasStarted) {
            allowedFields.push(
                "title",
                "description",
                "startTime",
                "endTime",
                "allowedDepartments",
                "allowedYears"
            )

            if (contest.type === "placement") {
                allowedFields.push("company")
            }
        }

        const invalidField = fields.find(
            field => !allowedFields.includes(field)
        )

        if (invalidField !== undefined) {
            return res.status(400).json({
                success: false,
                message: `Cannot update field: ${invalidField}`
            })
        }

        for (const field of fields) {
            if (updates[field] === null) {
                return res.status(400).json({
                    success: false,
                    message: `${field} cannot be null`
                })
            }

            contest[field] = updates[field]
        }

        if (!hasStarted && contest.startTime <= now) {
            return res.status(400).json({
                success: false,
                message: "Start time must be in the future"
            })
        }

        await contest.save()

        return res.status(200).json({
            success: true,
            message: "Contest updated successfully",
            contest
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

const deleteContest = async (req, res) => {
    try {
        const { id } = req.params

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contest ID"
            })
        }

        const contest = await Contest.findById(id)

        if (!contest) {
            return res.status(404).json({
                success: false,
                message: "Contest not found"
            })
        }

        if (contest.isPublished) {
            return res.status(400).json({
                success: false,
                message: "Unpublish the contest before deleting it"
            })
        }

        if (contest.startTime <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Cannot delete an ongoing or completed contest"
            })
        }

        const [hasRegistrations, hasSubmissions] = await Promise.all([
            Registration.exists({ contestId: id }),
            Submission.exists({ contestId: id })
        ])

        if (hasRegistrations || hasSubmissions) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete a contest with registrations or submissions"
            })
        }

        const result = await Contest.deleteOne({
            _id: id,
            isPublished: false,
            startTime: { $gt: new Date() }
        })

        if (result.deletedCount === 0) {
            return res.status(409).json({
                success: false,
                message: "Contest state changed. Please refresh and try again"
            })
        }

        return res.status(200).json({
            success: true,
            message: "Contest deleted successfully"
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const setContestPublished = async (req, res, publish) => {
    try {
        const { id } = req.params

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contest ID"
            })
        }

        const contest = await Contest.findById(id)

        if (!contest) {
            return res.status(404).json({
                success: false,
                message: "Contest not found"
            })
        }

        if (contest.isPublished === publish) {
            return res.status(409).json({
                success: false,
                message: publish ? "Already published" : "Already a draft"
            })
        }

        if (contest.startTime <= new Date()) {
            return res.status(409).json({
                success: false,
                message: "Publication is locked once the contest starts"
            })
        }

        if (publish) {
            await contest.validate()

            if (!contest.problems?.length) {
                return res.status(400).json({
                    success: false,
                    message: "Add at least one problem before publishing"
                })
            }

            const ids = contest.problems.map(item => item.problemId)

            const [problemCount, testedIds] = await Promise.all([
                Problem.countDocuments({
                    _id: { $in: ids }
                }),

                TestCase.distinct("problemId", {
                    problemId: { $in: ids }
                })
            ])

            if (
                problemCount !== ids.length ||
                testedIds.length !== ids.length
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Every problem must exist and have at least one hidden test case"
                })
            }
        }

        const result = await Contest.updateOne(
            {
                _id: id,
                isPublished: !publish,
                updatedAt: contest.updatedAt,
                startTime: { $gt: new Date() }
            },
            {
                $set: { isPublished: publish }
            }
        )

        if (!result.matchedCount) {
            return res.status(409).json({
                success: false,
                message: "Contest changed or started. Refresh and try again"
            })
        }

        return res.status(200).json({
            success: true,
            isPublished: publish,
            message: publish ? "Contest published" : "Contest unpublished"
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

const publishContest = (req, res) => {
    return setContestPublished(req, res, true)
}

const unpublishContest = (req, res) => {
    return setContestPublished(req, res, false)
}

const changeContestProblem = async (req, res, add) => {
    try {
        const { id } = req.params
        const problemId = add ? req.body?.problemId : req.params.problemId
        const points = req.body?.points
        const reject = (status, message) => res.status(status).json({ success: false, message })

        if (!mongoose.isObjectIdOrHexString(id) || !mongoose.isObjectIdOrHexString(problemId)) {
            return reject(400, "Valid contest and problem IDs are required")
        }

        if (add && (!Number.isFinite(points) || points < 1)) {
            return reject(400, "Points must be a number of at least 1")
        }

        if (add && !await Problem.exists({ _id: problemId })) {
            return reject(404, "Problem not found")
        }

        const filter = {
            _id: id,
            isPublished: false,
            startTime: { $gt: new Date() },
            "problems.problemId": add ? { $ne: problemId } : problemId
        }

        const update = add
            ? { $push: { problems: { problemId, points } } }
            : { $pull: { problems: { problemId } } }

        const contest = await Contest.findOneAndUpdate(filter, update, {
            returnDocument: "after",
            runValidators: true
        })

        if (!contest) {
            const current = await Contest.findById(id).select("isPublished startTime").lean()

            if (!current) return reject(404, "Contest not found")

            if (current.isPublished || current.startTime <= new Date()) {
                return reject(409, "Only upcoming draft contests can have their problems changed")
            }

            if (add) return reject(409, "Problem already exists in this contest")
            return reject(404, "Problem is not part of this contest")
        }

        return res.status(200).json({
            success: true,
            message: add ? "Problem added to contest" : "Problem removed from contest",
            contest
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const addProblemToContest = (req, res) => {
    return changeContestProblem(req, res, true)
}

const removeProblemFromContest = (req, res) => {
    return changeContestProblem(req, res, false)
}

module.exports = {
    createContest,
    getAllContests,
    getContestById,
    updateContest,
    deleteContest,
    publishContest,
    unpublishContest,
    addProblemToContest,
    removeProblemFromContest
}
