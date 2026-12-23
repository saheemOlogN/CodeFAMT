const mongoose = require("mongoose")
const departments = require("../constants/departments")

const contestSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        type: {
            type: String,
            enum: ["weekly", "placement"],
            required: true
        },

        company: {
            type: String,
            trim: true,
            required: function () {
                return this.type === "placement"
            }
        },

        startTime: {
            type: Date,
            required: true
        },

        endTime: {
            type: Date,
            required: true,
            validate: {
                validator: function (value) {
                    return value > this.startTime
                },
                message: "End time must be after start time"
            }
        },

        allowedDepartments: {
            type: [
                {
                    type: String,
                    enum: departments,
                    uppercase: true,
                    trim: true,
                    required: true
                }
            ],
            default: []
        },

        allowedYears: {
            type: [
                {
                    type: Number,
                    enum: [1, 2, 3, 4],
                    required: true
                }
            ],
            default: []
        },

        problems: [
            {
                problemId: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Problem",
                    required: true
                },

                points: {
                    type: Number,
                    required: true,
                    min: 1
                }
            }
        ],

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        isPublished: {
            type: Boolean,
            default: false
        },

        showLeaderboard: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
)

contestSchema.path("problems").validate(function (problems) {
    if (!problems) return true

    const problemIds = problems
        .filter(problem => problem?.problemId)
        .map(problem => problem.problemId._id.toString())

    return new Set(problemIds).size === problemIds.length
}, "A problem can only appear once in a contest")

module.exports = mongoose.model("Contest", contestSchema)
