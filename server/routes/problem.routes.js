const express = require("express")

const {
    createProblem,
    getAllProblems,
    getProblemById,
    updateProblem,
    deleteProblem,
    getPracticeProblems
} = require("../controllers/problem.controller")

const isAuthenticated = require("../middlewares/isAuthenticated")
const isAdmin = require("../middlewares/isAdmin")

const router = express.Router()

router.use(isAuthenticated)

router.get("/", isAdmin, getAllProblems)

router.get("/practice", getPracticeProblems)

router.get("/:id", getProblemById)

router.post("/", isAdmin, createProblem)

router.patch("/:id", isAdmin, updateProblem)

router.delete("/:id", isAdmin, deleteProblem)

module.exports = router
