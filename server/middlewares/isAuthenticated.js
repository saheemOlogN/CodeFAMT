const jwt = require("jsonwebtoken")
const User = require("../models/user.model")

const isAuthenticated = async (req, res, next) => {
    const token = req.cookies.token

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Please log in to continue"
        })
    }

    if (!process.env.JWT_SECRET) {
        return res.status(500).json({
            success: false,
            message: "Authentication is unavailable"
        })
    }

    let decoded

    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET, {
            algorithms: ["HS256"]
        })
    } catch {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired session"
        })
    }

    const user = await User.findById(decoded.userId)

    if (!user) {
        return res.status(401).json({
            success: false,
            message: "Account not found"
        })
    }

    if (!user.isVerified) {
        return res.status(403).json({
            success: false,
            message: "Account is not verified"
        })
    }

    req.user = user

    return next()
}

module.exports = isAuthenticated