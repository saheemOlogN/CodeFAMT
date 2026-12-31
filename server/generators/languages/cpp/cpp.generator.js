const { readFileSync } = require("node:fs")
const path = require("node:path")
const { cpp } = require("../../../constants/languageTypes")
const formatCppInput = require("../formatDriverInput")
const generateStarterCode = require("../../starterCode.generator")

const runtime = readFileSync(path.join(__dirname, "cpp.runtime.hpp"), "utf8")

const generateCppDriver = (problem, sourceCode) => {
    generateStarterCode(problem, "cpp")

    if (typeof sourceCode !== "string" || !sourceCode.trim()) {
        throw new Error("C++ source code is required")
    }

    const { parameters, functionName, returnType } = problem
    const args = parameters.map((_, index) => `arg${index}`)
    const declarations = parameters.map(({ type }, index) => {
        return `    ${cpp[type]} ${args[index]};\n    codefamt::read(${args[index]});`
    })

    return `${runtime}

${sourceCode}

int main() {
    cin.exceptions(ios::failbit | ios::badbit);
${declarations.join("\n")}
    Solution solution;
    ${cpp[returnType]} result = solution.${functionName}(${args.join(", ")});
    codefamt::write(result);
    cout << '\\n';
    return 0;
}
`
}

module.exports = { generateCppDriver, formatCppInput }
