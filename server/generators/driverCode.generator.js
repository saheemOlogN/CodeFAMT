const { generateCDriver, formatCInput } = require("./languages/c/c.generator")
const { generateCppDriver, formatCppInput } = require("./languages/cpp/cpp.generator")
const { generateJavaDriver, formatJavaInput } = require("./languages/java/java.generator")
const { generatePythonDriver, formatPythonInput } = require("./languages/python/python.generator")

const drivers = {
    c: { generate: generateCDriver, format: formatCInput },
    cpp: { generate: generateCppDriver, format: formatCppInput },
    java: { generate: generateJavaDriver, format: formatJavaInput },
    python: { generate: generatePythonDriver, format: formatPythonInput }
}

const generateDriverCode = (problem, language, sourceCode) => {
    if (typeof language !== "string" || !Object.hasOwn(drivers, language)) {
        throw new Error("Unsupported language")
    }

    const driver = drivers[language]

    return {
        sourceCode: driver.generate(problem, sourceCode),
        formatInput: input => driver.format(problem, input)
    }
}

module.exports = generateDriverCode
