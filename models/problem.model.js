const mongoose = require("mongoose")

const problemSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            required: true
        },

        difficulty: {
            type: String,
            enum: ["easy", "medium", "hard"],
            required: true
        },

        inputFormat: {
            type: String,
            required: true
        },

        outputFormat: {
            type: String,
            required: true
        },

        constraints: {
            type: String,
            required: true
        },

        examples: [
            {
                input: {
                    type: String,
                    required: true
                },

                output: {
                    type: String,
                    required: true
                },

                explanation: {
                    type: String
                }
            }
        ],

        timeLimit: {
            type: Number,
            default: 2000,
            min: 1
        },

        memoryLimit: {
            type: Number,
            default: 256,
            min: 1
        },

        tags: {
            type: [String],
            default: []
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
)

module.exports = mongoose.model("Problem", problemSchema)