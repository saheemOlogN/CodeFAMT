const mongoose = require("mongoose")
const departments = require("../constants/departments")

const userSchema = new mongoose.Schema(
    {
        googleId: {
            type: String,
            required: true,
            unique: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        department: {
            type: String,
            enum: departments,
            uppercase: true,
            trim: true,
            required: function () {
                return this.role === "student"
            }
        },

        year: {
            type: Number,
            enum: [1, 2, 3, 4],
            required: function () {
                return this.role === "student"
            }
        },

        role: {
            type: String,
            enum: ["student", "admin"],
            default: "student",
            required: true
        },

        isVerified: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
)

module.exports = mongoose.model("User", userSchema)