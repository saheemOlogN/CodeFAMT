const { OAuth2Client } = require("google-auth-library")
const User = require("../models/user.model")
const setTokenCookie = require("../utils/setTokenCookie")

const client = new OAuth2Client()

const googleLogin = async (req, res) => {
    try {
        const { credential } = req.body || {}

        if (!credential || typeof credential !== "string") {
            return res.status(400).json({
                success: false,
                message: "Google credential is required"
            })
        }

        if (!process.env.GOOGLE_CLIENT_ID) {
            throw new Error("Google Client ID is missing")
        }

        let ticket

        try {
            ticket = await client.verifyIdToken({
                idToken: credential,
                audience: process.env.GOOGLE_CLIENT_ID
            })
        } catch {
            return res.status(401).json({
                success: false,
                message: "Google token verification failed"
            })
        }

        const payload = ticket.getPayload()

        const { sub, email, name, hd, email_verified } = payload

        if (
            hd !== "famt.ac.in" ||
            !email_verified ||
            !email?.endsWith("@famt.ac.in")
        ) {
            return res.status(403).json({
                success: false,
                message: "Only verified FAMT accounts are allowed"
            })
        }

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



module.exports = { googleLogin }