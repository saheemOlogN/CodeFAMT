const { readFileSync } = require("node:fs")
const path = require("node:path")
const { c } = require("../../../constants/languageTypes")
const generateStarterCode = require("../../starterCode.generator")
const formatDriverInput = require("../formatDriverInput")

const runtime = readFileSync(path.join(__dirname, "c.runtime.h"), "utf8")

const formatCInput = (problem, input) => {
    const formatted = formatDriverInput(problem, input)

    for (const { name, type } of problem.parameters) {
        if (type !== "string" && type !== "string[]") continue

        const strings = type === "string" ? [input[name]] : input[name]
        if (strings.some(value => value.includes("\0"))) {
            throw new Error("C strings cannot contain embedded null bytes")
        }
    }

    return formatted
}

const generateCDriver = (problem, sourceCode) => {
    generateStarterCode(problem, "c")

    if (typeof sourceCode !== "string" || !sourceCode.trim()) {
        throw new Error("C source code is required")
    }

    const { functionName, parameters, returnType } = problem
    const declarations = []
    const args = []

    parameters.forEach(({ type }, index) => {
        const arg = `cf_arg${index}`
        args.push(arg)

        if (!type.endsWith("[]")) {
            declarations.push(`    ${c[type]} ${arg} = cf_read_${type}();`)
            return
        }

        const elementType = type.slice(0, -2)
        const size = `${arg}Size`
        args.push(size)

        declarations.push(`    int ${size} = cf_read_int();
    ${c[type]} ${arg} = cf_array(${size}, sizeof(*${arg}));
    for (int i = 0; i < ${size}; i++) {
        ${arg}[i] = cf_read_${elementType}();
    }`)
    })

    let output = `    cf_write_${returnType}(cf_result);`

    if (returnType.endsWith("[]")) {
        declarations.push("    int cf_returnSize = -1;")
        args.push("&cf_returnSize")

        const elementType = returnType.slice(0, -2)
        output = `    if (cf_returnSize < 0 || (cf_returnSize > 0 && !cf_result)) return EXIT_FAILURE;
    putchar('[');
    for (int i = 0; i < cf_returnSize; i++) {
        if (i) putchar(',');
        cf_write_${elementType}(cf_result[i]);
    }
    putchar(']');`
    }

    return `${runtime}

${sourceCode}

int main(void) {
${declarations.join("\n")}
    ${c[returnType]} cf_result = ${functionName}(${args.join(", ")});
${output}
    putchar('\\n');
    return 0;
}
`
}

module.exports = { generateCDriver, formatCInput }
