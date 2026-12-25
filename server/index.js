const path = require("node:path")
const express = require("express")
const dotenv = require("dotenv")
const cookieParser = require("cookie-parser")
const cors = require("cors")
const connectDb = require("./config/connectDb")

dotenv.config({ path: path.join(__dirname, "..", ".env") })

const app = express()

const PORT = process.env.PORT || 3000

app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true
}))

app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())


const authRoutes = require("./routes/auth.routes")
const contestRoutes = require("./routes/contest.routes")
const problemRoutes = require("./routes/problem.routes")
const testCaseRoutes = require("./routes/testcase.routes")
const registrationRoutes = require("./routes/registration.routes")

app.use("/api/auth", authRoutes)
app.use("/api/contest", contestRoutes)
app.use("/api/problems", problemRoutes)
app.use("/api/testcases", testCaseRoutes)
app.use("/api/registrations", registrationRoutes)



const startServer = async () => {
    await connectDb()

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`)
    })
}

startServer()
