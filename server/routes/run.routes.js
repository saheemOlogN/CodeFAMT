const express = require("express")
const isAuthenticated = require("../middlewares/isAuthenticated")
const { runCode, getRunById } = require("../controllers/run.controller")

const router = express.Router()

router.use(isAuthenticated)
router.post("/", runCode)
router.get("/:id", getRunById)

module.exports = router
