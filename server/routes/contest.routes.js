const express = require("express")

const {
    createContest,
    getAllContests,
    getContestById,
    updateContest,
    deleteContest,
    publishContest,
    unpublishContest,
    addProblemToContest,
    removeProblemFromContest
} = require("../controllers/contest.controller")

const isAuthenticated = require("../middlewares/isAuthenticated")
const isAdmin = require("../middlewares/isAdmin")

const router = express.Router()

router.use(isAuthenticated)

router.get("/", getAllContests)

router.get("/:id", getContestById)

router.post("/", isAdmin, createContest)

router.patch("/:id", isAdmin, updateContest)

router.delete("/:id", isAdmin, deleteContest)

router.patch("/:id/publish", isAdmin, publishContest)

router.patch("/:id/unpublish", isAdmin, unpublishContest)

router.post("/:id/problems", isAdmin, addProblemToContest)

router.delete("/:id/problems/:problemId", isAdmin, removeProblemFromContest)

module.exports = router
