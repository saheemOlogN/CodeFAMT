const Contest = require("../models/contest.model")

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

module.exports = { createContest,getAllContests }