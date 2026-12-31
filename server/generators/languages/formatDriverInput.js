const validateDataType = require("../../utils/validateDataType")

const encodeValue = (value, type) => {
    if (type.endsWith("[]")) {
        const elementType = type.slice(0, -2)
        const elements = value.map(item => encodeValue(item, elementType))

        return [value.length, ...elements].join(" ")
    }

    if (type === "string" || type === "char") {
        return "x" + Buffer.from(value, "utf8").toString("hex")
    }

    if (type === "boolean") return value ? "1" : "0"

    return String(value)
}

const formatDriverInput = (problem, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new Error("Expected an object with named parameters")
    }

    if (Object.keys(input).length !== problem.parameters.length) {
        throw new Error("Input does not match the parameter list")
    }

    return problem.parameters.map(({ name, type }) => {
        if (!Object.hasOwn(input, name) || !validateDataType(input[name], type)) {
            throw new Error(`Invalid input for ${name}`)
        }

        return encodeValue(input[name], type)
    }).join("\n")
}

module.exports = formatDriverInput
