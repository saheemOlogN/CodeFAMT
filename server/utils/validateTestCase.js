const validateDataType = require("./validateDataType")

const validateTestCase = (problem, testCase) => {
    if (!Array.isArray(problem?.parameters) || !problem.returnType) {
        return "Problem is missing its parameter list or return type"
    }

    if (!testCase || typeof testCase !== "object" || Array.isArray(testCase)) {
        return "Test case must be an object"
    }

    const { input, expectedOutput } = testCase

    if (!input || typeof input !== "object" || Array.isArray(input)) {
        return "Input must be an object with named parameters"
    }

    const names = new Set()

    for (const { name, type } of problem.parameters) {
        if (!Object.hasOwn(input, name)) {
            return `Missing parameter: ${name}`
        }

        if (!validateDataType(input[name], type)) {
            return `Parameter ${name} must be of type ${type}`
        }

        names.add(name)
    }

    for (const name of Object.keys(input)) {
        if (!names.has(name)) {
            return `Unexpected parameter: ${name}`
        }
    }

    if (!Object.hasOwn(testCase, "expectedOutput")) {
        return "Expected output is required"
    }

    if (!validateDataType(expectedOutput, problem.returnType)) {
        return `Expected output must be of type ${problem.returnType}`
    }
}

module.exports = validateTestCase
