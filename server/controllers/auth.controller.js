const User = require("../models/user.model")
const setTokenCookie = require("../utils/setTokenCookie")
const verifyGoogleToken = require("../utils/verifyGoogleToken")

const googleLogin = async (req, res) => {
    try {
        const { credential } = req.body || {}

        const { payload, error } = await verifyGoogleToken(credential)

        if (error) {
            return res.status(error.status).json({
                success: false,
                message: error.message
            })
        }

        const { sub, email, name } = payload

        const user = await User.findOne({ googleId: sub })

        if (!user) {
            return res.status(200).json({
                success: true,
                isNewUser: true,
                message: "Please complete your profile",
                name,
                email
            })
        }

        setTokenCookie(res, user._id)

        return res.status(200).json({
            success: true,
            isNewUser: false,
            message: "Login successful",
            user
        })

    } catch (error) {
        console.error(error.message)

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const completeProfile = async (req, res) => {
    try {
        const { credential, department, year } = req.body || {}

        if (!credential || !department || !year) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            })
        }

        const { payload, error } = await verifyGoogleToken(credential)

        if (error) {
            return res.status(error.status).json({
                success: false,
                message: error.message
            })
        }

        const { sub, email, name } = payload

        const existingUser = await User.findOne({ googleId: sub })

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "User already exists"
            })
        }

        const user = await User.create({
            googleId: sub,
            name,
            email,
            department,
            year,
            role: "student",
            isVerified: true
        })

        setTokenCookie(res, user._id)

        return res.status(201).json({
            success: true,
            message: "Profile completed successfully",
            user
        })

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid profile details"
            })
        }

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "User already exists"
            })
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        })
    }
}

const logout = async(req,res)=>{
    res.clearCookie("token", {
        httpOnly: true,
        secure: true,
        sameSite: "lax"
    })

    return res.status(200).json({
        success: true,
        message: "Logged out successfully"
    })
}

const getCurrentUser = (req, res) => {
    const user = req.user

    return res.status(200).json({
        success: true,
        user
    })
}


module.exports = { googleLogin, completeProfile , logout, getCurrentUser}
