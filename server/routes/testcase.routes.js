const express = require("express")

const {
    createTestCase,
    bulkCreateTestCases,
    getTestCasesByProblem,
    updateTestCase,
    deleteTestCase,
    deleteAllTestCases
} = require("../controllers/testcase.controller")

const isAuthenticated = require("../middlewares/isAuthenticated")
const isAdmin = require("../middlewares/isAdmin")

const router = express.Router()

router.use(isAuthenticated, isAdmin)

router.post("/:problemId", createTestCase)

router.post("/:problemId/bulk", bulkCreateTestCases)

router.get("/:problemId", getTestCasesByProblem)

router.patch("/:problemId/:testCaseId", updateTestCase)

router.delete("/:problemId/all", deleteAllTestCases)

router.delete("/:problemId/:testCaseId", deleteTestCase)

module.exports = router