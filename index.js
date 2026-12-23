const express = require("express")
const dotenv = require("dotenv")
const cookieParser = require("cookie-parser")
const connectDb = require("./config/connectDb")

dotenv.config()

const app = express()

const PORT = process.env.PORT || 3000

app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "CodeFAMT server is running"
    })
})

const startServer = async () => {
    await connectDb()

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`)
    })
}

startServer()