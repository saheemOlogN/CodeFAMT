const mongoose = require("mongoose")
const Registration = require("../models/registration.model")
const Contest = require("../models/contest.model")
const departments = require("../constants/departments")

const registerForContest = async (req, res) => {
    try {
        const { contestId } = req.params
        const { _id, role, department, year } = req.user

        if (role !== "student") {
            return res.status(403).json({
                success: false,
                message: "Only students can register for contests"
            })
        }

        if (!mongoose.isObjectIdOrHexString(contestId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contest ID"
            })
        }

        const contest = await Contest.findOne({
            _id: contestId,
            isPublished: true
        })
            .select("type startTime allowedDepartments allowedYears")
            .lean()

        if (!contest) {
            return res.status(404).json({
                success: false,
                message: "Contest not found"
            })
        }

        if (contest.startTime <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Registration is closed"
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

        const status =
            contest.type === "weekly" ? "approved" : "pending"

        const registration = await Registration.create({
            userId: _id,
            contestId,
            department,
            year,
            status
        })

        return res.status(201).json({
            success: true,
            message: status === "approved"
                ? "Successfully registered for contest"
                : "Registration submitted for admin approval",
            registration
        })

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "You have already registered for this contest"
            })
        }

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

const cancelRegistration = async (req, res) => {
    try {
        const { contestId } = req.params
        const { _id, role } = req.user

        if (role !== "student") {
            return res.status(403).json({
                success: false,
                message: "Only students can cancel registrations"
            })
        }

        if (!mongoose.isObjectIdOrHexString(contestId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contest ID"
            })
        }

        const contest = await Contest.findById(contestId)
            .select("startTime")
            .lean()

        if (!contest) {
            return res.status(404).json({
                success: false,
                message: "Contest not found"
            })
        }

        if (contest.startTime <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Cannot cancel registration after contest starts"
            })
        }

        const result = await Registration.deleteOne({
            userId: _id,
            contestId,
            status: {
                $in: ["pending", "approved"]
            }
        })

        if (!result.deletedCount) {
            return res.status(409).json({
                success: false,
                message: "No cancellable registration found"
            })
        }

        return res.status(200).json({
            success: true,
            message: "Registration cancelled successfully"
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const getMyRegistrations = async (req, res) => {
    try {
        const { _id, role } = req.user

        if (role !== "student") {
            return res.status(403).json({
                success: false,
                message: "Only students can access their registrations"
            })
        }

        const registrations = await Registration.find({
            userId: _id
        })
            .select("contestId status createdAt")
            .populate({
                path: "contestId",
                match: {
                    isPublished: true
                },
                select: "title type company startTime endTime",
                transform: (contest, id) => contest ?? { _id: id }
            })
            .sort({ createdAt: -1, _id: -1 })
            .lean()

        return res.status(200).json({
            success: true,
            count: registrations.length,
            registrations
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}


const getContestRegistrations = async (req, res) => {
    try {
        const { contestId } = req.params
        const { department, year, status } = req.query

        if (req.user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Admin privileges required"
            })
        }

        if (!mongoose.isObjectIdOrHexString(contestId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contest ID"
            })
        }

        const filter = { contestId }

        if (department !== undefined) {
            if (typeof department !== "string" || !departments.includes(department.trim().toUpperCase())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid department"
                })
            }

            filter.department = department.trim().toUpperCase()
        }

        if (year !== undefined) {
            if (!["1", "2", "3", "4"].includes(year)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid academic year"
                })
            }

            filter.year = Number(year)
        }

        if (status !== undefined) {
            if (!["pending", "approved", "rejected"].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid registration status"
                })
            }

            filter.status = status
        }

        const contest = await Contest.exists({ _id: contestId })

        if (!contest) {
            return res.status(404).json({
                success: false,
                message: "Contest not found"
            })
        }

        const registrations = await Registration.find(filter)
            .select("userId department year status createdAt")
            .populate("userId", "name email")
            .sort({ createdAt: -1, _id: -1 })
            .lean()

        return res.status(200).json({
            success: true,
            count: registrations.length,
            registrations
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const reviewRegistrations = async (req, res, status, registrationIds) => {
    try {
        const { contestId } = req.params

        if (req.user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Admin privileges required"
            })
        }

        if (!mongoose.isObjectIdOrHexString(contestId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contest ID"
            })
        }

        if (
            !Array.isArray(registrationIds) ||
            !registrationIds.length ||
            !registrationIds.every(id => mongoose.isObjectIdOrHexString(id))
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide valid registration IDs"
            })
        }

        const ids = [...new Set(registrationIds.map(id => String(id).toLowerCase()))]

        const contest = await Contest.findById(contestId)
            .select("type startTime allowedDepartments allowedYears")
            .lean()

        if (!contest) {
            return res.status(404).json({
                success: false,
                message: "Contest not found"
            })
        }

        if (contest.type !== "placement" || contest.startTime <= new Date()) {
            return res.status(409).json({
                success: false,
                message: "Only upcoming placement contests allow registration review"
            })
        }

        const filter = {
            _id: { $in: ids },
            contestId,
            status: "pending"
        }

        if (status === "approved") {
            if (contest.allowedDepartments.length) {
                filter.department = { $in: contest.allowedDepartments }
            }

            if (contest.allowedYears.length) {
                filter.year = { $in: contest.allowedYears }
            }
        }

        const result = await Registration.updateMany(
            filter,
            { $set: { status } },
            { runValidators: true }
        )

        if (!result.modifiedCount) {
            return res.status(409).json({
                success: false,
                message: "No matching pending registrations could be updated"
            })
        }

        return res.status(200).json({
            success: true,
            status,
            updatedCount: result.modifiedCount,
            skippedCount: ids.length - result.modifiedCount
        })

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const approveRegistration = (req, res) => {
    return reviewRegistrations(req, res, "approved", [req.params.registrationId])
}

const rejectRegistration = (req, res) => {
    return reviewRegistrations(req, res, "rejected", [req.params.registrationId])
}

const bulkApproveRegistrations = (req, res) => {
    return reviewRegistrations(req, res, "approved", req.body?.registrationIds)
}

module.exports = {
    registerForContest,
    cancelRegistration,
    getMyRegistrations,
    getContestRegistrations,
    approveRegistration,
    rejectRegistration,
    bulkApproveRegistrations
}
