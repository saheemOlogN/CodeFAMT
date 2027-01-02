const Contest = require("../models/contest.model")
const Problem = require("../models/problem.model")
const Registration = require("../models/registration.model")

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

module.exports = checkAccess
