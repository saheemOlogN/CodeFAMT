const { OAuth2Client } = require("google-auth-library")

const client = new OAuth2Client()

const verifyGoogleToken = async (credential) => {
    if (typeof credential !== "string" || !credential.trim()) {
        return {
            error: { status: 400, message: "Google credential is required" }
        }
    }

    const audience = process.env.GOOGLE_CLIENT_ID

    if (!audience) {
        throw new Error("Google Client ID is missing")
    }

    let ticket

    try {
        ticket = await client.verifyIdToken({
            idToken: credential,
            audience
        })
    } catch {
        return {
            error: { status: 401, message: "Google token verification failed" }
        }
    }

    const payload = ticket.getPayload()

    if (!payload?.sub || typeof payload.sub !== "string") {
        return {
            error: { status: 401, message: "Missing Google account ID" }
        }
    }

    const { email, hd, email_verified } = payload

    if (
        hd !== "famt.ac.in" ||
        email_verified !== true ||
        typeof email !== "string" ||
        !email.endsWith("@famt.ac.in")
    ) {
        return {
            error: { status: 403, message: "Only verified FAMT accounts are allowed" }
        }
    }

    return { payload }
}

module.exports = verifyGoogleToken
