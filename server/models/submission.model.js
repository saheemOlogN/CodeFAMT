const mongoose = require("mongoose")

const submissionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        problemId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Problem",
            required: true
        },

        contestId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Contest",
            required: function () {
                return this.mode === "contest"
            },
            validate: {
                validator: function (value) {
                    return this.mode !== "practice" || value == null
                },
                message: "Practice submissions cannot have a contest ID"
            }
        },

        mode: {
            type: String,
            enum: ["practice", "contest"],
            required: true
        },

        language: {
            type: String,
            enum: ["c", "cpp", "java", "python"],
            required: true
        },

        sourceCode: {
            type: String,
            required: true,
            select: false
        },

        status: {
            type: String,
            enum: [
                "pending",
                "processing",
                "completed",
                "failed"
            ],
            default: "pending"
        },

        verdict: {
            type: String,
            enum: [
                "accepted",
                "wrong_answer",
                "compilation_error",
                "runtime_error",
                "time_limit_exceeded",
                "memory_limit_exceeded"
            ],
            required: function () {
                return this.status === "completed"
            }
        },

        executionTime: {
            type: Number,
            min: 0
        },

        memoryUsed: {
            type: Number,
            min: 0
        },

        totalTestCases: {
            type: Number,
            min: 0
        },

        passedTestCases: {
            type: Number,
            min: 0,
            validate: {
                validator: function (value) {
                    return value == null || value <= (this.totalTestCases ?? 0)
                },
                message: "Passed test cases cannot exceed total test cases"
            }
        },

        errorMessage: {
            type: String
        },

        requestId: {
            type: String,
            required: true
        },

        submittedAt: {
            type: Date,
            default: Date.now,
            immutable: true
        },

        completedAt: {
            type: Date
        },

        attemptToken: {
            type: String,
            select: false
        },

        leaseUntil: {
            type: Date
        }
    },
    {
        timestamps: true
    }
)

submissionSchema.index(
    { userId: 1, requestId: 1 },
    { unique: true }
)

submissionSchema.index(
    { contestId: 1, userId: 1, problemId: 1, submittedAt: 1 }
)

submissionSchema.index(
    { userId: 1, submittedAt: -1 }
)

submissionSchema.index(
    { status: 1, leaseUntil: 1 }
)

module.exports = mongoose.model("Submission", submissionSchema)
