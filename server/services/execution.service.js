const runOneCompiler = require("./providers/onecompiler.provider")

const executeCode = async ({ language, sourceCode, stdin }) => {
    const provider = process.env.EXECUTION_PROVIDER ?? "onecompiler"

    if (provider !== "onecompiler") {
        throw new Error("Unsupported execution provider")
    }

    return runOneCompiler({ language, sourceCode, stdin })
}

module.exports = executeCode
