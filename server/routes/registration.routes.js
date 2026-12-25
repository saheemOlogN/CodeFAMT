const express = require("express")

const {
    registerForContest,
    cancelRegistration,
    getMyRegistrations,
    getContestRegistrations,
    approveRegistration,
    rejectRegistration,
    bulkApproveRegistrations
} = require("../controllers/registration.controller")

const isAuthenticated = require("../middlewares/isAuthenticated")
const isAdmin = require("../middlewares/isAdmin")

const router = express.Router()

router.use(isAuthenticated)

router.get("/me", getMyRegistrations)

router.post("/:contestId", registerForContest)

router.delete("/:contestId", cancelRegistration)

router.get("/:contestId", isAdmin, getContestRegistrations)

router.patch("/:contestId/bulk-approve", isAdmin, bulkApproveRegistrations)

router.patch("/:contestId/:registrationId/approve", isAdmin, approveRegistration)

router.patch("/:contestId/:registrationId/reject", isAdmin, rejectRegistration)

module.exports = router
