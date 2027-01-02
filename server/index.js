const express = require("express")
const dotenv = require("dotenv")
const cookieParser = require("cookie-parser")
const cors = require("cors")
const connectDb = require("./config/connectDb")
const createRedisConnection = require("./config/redis")
const { createSubmissionQueue } = require("./queues/submission.queue")
const { createRunQueue } = require("./queues/run.queue")

dotenv.config()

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
const submissionRoutes = require("./routes/submission.routes")
const runRoutes = require("./routes/run.routes")

app.use("/api/auth", authRoutes)
app.use("/api/contest", contestRoutes)
app.use("/api/problems", problemRoutes)
app.use("/api/testcases", testCaseRoutes)
app.use("/api/registrations", registrationRoutes)
app.use("/api/submissions", submissionRoutes)
app.use("/api/runs", runRoutes)

const startServer = async () => {
    await connectDb()

    const redis = createRedisConnection()
    await redis.connect()
    await redis.ping()

    app.locals.redis = redis
    console.log("Redis connected")

    const submissionQueue = createSubmissionQueue(redis)
    await submissionQueue.waitUntilReady()
    app.locals.submissionQueue = submissionQueue
    console.log("Submission queue ready")

    const runQueue = createRunQueue(redis)
    await runQueue.waitUntilReady()
    app.locals.runQueue = runQueue
    console.log("Run queue ready")

    app.listen(PORT, (error) => {
        if (error) {
            console.error("Server failed to start", error.code)
            process.exit(1)
        }

        console.log(`Server running on port ${PORT}`)
    })
}

startServer().catch((error) => {
    console.error("Server startup failed", error.code || error.message)
    process.exit(1)
})
