const express = require("express")

const {
    googleLogin,
    completeProfile,
    logout,
    getCurrentUser
} = require("../controllers/auth.controller")

const isAuthenticated = require("../middlewares/isAuthenticated")

const router=express.Router()

router.post("/google", googleLogin)

router.post("/complete-profile", completeProfile)

router.post("/logout", logout)

router.get("/me", isAuthenticated, getCurrentUser)

module.exports = router