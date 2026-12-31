const mongoose = require("mongoose")

const testCaseSchema = new mongoose.Schema(
    {
        problemId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Problem",
            required: true
        },

        isStructured: {
            type: Boolean,
            default: false
        },

        input: {
            type: String,
            default: "",
            select: false
        },

        expectedOutput: {
            type: String,
            required: true,
            select: false
        },

        order: {
            type: Number,
            required: true,
            min: 1
        }
    },
    {
        timestamps: true
    }
)

testCaseSchema.path("expectedOutput").checkRequired = function (value) {
    return typeof value === "string"
}

testCaseSchema.index(
    { problemId: 1, order: 1 },
    { unique: true }
)

module.exports = mongoose.model("TestCase", testCaseSchema)
