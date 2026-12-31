const express = require("express")

const {
    submitCode,
    getSubmissionById,
    getMySubmissions,
    getProblemSubmissions,
    getContestSubmissions,
    getAllSubmissions
} = require("../controllers/submission.controller")

const isAuthenticated = require("../middlewares/isAuthenticated")
const isAdmin = require("../middlewares/isAdmin")

const router = express.Router()

router.use(isAuthenticated)

router.post("/", submitCode)

router.get("/", isAdmin, getAllSubmissions)

router.get("/me", getMySubmissions)

router.get("/problem/:problemId", getProblemSubmissions)

router.get("/contest/:contestId", getContestSubmissions)

router.get("/:id", getSubmissionById)

module.exports = router
