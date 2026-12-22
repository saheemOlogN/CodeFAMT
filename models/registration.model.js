const mongoose = require("mongoose")
const departments = require("../constants/departments")

const registrationSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        contestId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Contest",
            required: true
        },

        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending"
        },

        department: {
            type: String,
            enum: departments,
            uppercase: true,
            trim: true,
            required: true
        },

        year: {
            type: Number,
            enum: [1, 2, 3, 4],
            required: true
        }
    },
    {
        timestamps: true
    }
)

registrationSchema.index(
    { userId: 1, contestId: 1 },
    { unique: true }
)

module.exports = mongoose.model("Registration", registrationSchema)
