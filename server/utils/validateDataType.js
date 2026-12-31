const dataTypes = require("../constants/dataTypes")

const isLong = (value) => {
    if (Number.isSafeInteger(value)) return true

    if (typeof value === "string" && /^-?[0-9]{1,19}$/.test(value)) {
        value = BigInt(value)
    }

    return typeof value === "bigint" &&
        value >= -9223372036854775808n &&
        value <= 9223372036854775807n
}

const validateDataType = (value, type) => {
    if (!dataTypes.includes(type)) return false

    if (type.endsWith("[]")) {
        if (!Array.isArray(value)) return false

        const elementType = type.slice(0, -2)

        for (const element of value) {
            if (!validateDataType(element, elementType)) return false
        }

        return true
    }

    switch (type) {
        case "int":
            return Number.isInteger(value) && value >= -2147483648 && value <= 2147483647

        case "long":
            return isLong(value)

        case "double":
            return Number.isFinite(value)

        case "boolean":
            return typeof value === "boolean"

        case "char":
            return typeof value === "string" && value.length === 1 && value.charCodeAt(0) <= 127

        case "string":
            return typeof value === "string"

        default:
            return false
    }
}

module.exports = validateDataType
