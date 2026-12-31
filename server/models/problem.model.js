const mongoose = require("mongoose")
const dataTypes = require("../constants/dataTypes")

const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/

function requiresSignature() {
    return this.isNew || this.functionName != null || this.parameters != null || this.returnType != null
}

const parameterSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            match: identifier
        },

        type: {
            type: String,
            required: true,
            enum: dataTypes
        }
    },
    { _id: false }
)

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

        functionName: {
            type: String,
            required: requiresSignature,
            trim: true,
            match: identifier
        },

        parameters: {
            type: [parameterSchema],
            default: undefined,
            required: requiresSignature,
            castNonArrays: false,
            validate: {
                validator: function (parameters) {
                    const names = parameters.map(parameter => parameter?.name)
                    return !names.includes(undefined) && new Set(names).size === names.length
                },
                message: "Each parameter must have a unique name"
            }
        },

        returnType: {
            type: String,
            required: requiresSignature,
            enum: dataTypes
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
