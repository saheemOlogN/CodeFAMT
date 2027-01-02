const test = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const generateStarterCode = require("../generators/starterCode.generator")
const generateDriverCode = require("../generators/driverCode.generator")
const { generateJavaDriver, formatJavaInput } = require("../generators/languages/java/java.generator")
const { generatePythonDriver, formatPythonInput } = require("../generators/languages/python/python.generator")

const runJava = (program, input) => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "codefamt-java-"))

    try {
        fs.writeFileSync(path.join(cwd, "Main.java"), program)
        execFileSync("javac", ["-proc:none", "-encoding", "UTF-8", "Main.java"], { cwd, timeout: 60000 })
        return execFileSync("java", ["-cp", ".", "Main"], { cwd, input, encoding: "utf8", timeout: 10000 })
    } finally {
        for (const file of fs.readdirSync(cwd)) fs.unlinkSync(path.join(cwd, file))
        fs.rmdirSync(cwd)
    }
}

const runPython = (program, input) => {
    const python = process.platform === "win32" ? "python" : "python3"
    return execFileSync(python, ["-I", "-c", program], { input, encoding: "utf8", timeout: 10000 })
}

const examples = {
    int: -2147483648,
    long: "9223372036854775807",
    double: 0.12345678901234568,
    boolean: false,
    char: "\0",
    string: 'Hello "world" \\ \n\0 नमस्ते 🌍',
    "int[]": [],
    "long[]": ["-9223372036854775808", "9223372036854775807"],
    "double[]": [-0.5, 0, 4.75],
    "boolean[]": [true, false, true],
    "char[]": [" ", "a", "\0", '"'],
    "string[]": ["", "a b", "\t", "abc"]
}

for (const [language, generate, format, execute] of [
    ["java", generateJavaDriver, formatJavaInput, runJava],
    ["python", generatePythonDriver, formatPythonInput, runPython]
]) {
    const runExample = (problem, input, expression) => {
        const starter = generateStarterCode(problem, language)
        const solution = language === "java"
            ? starter.replace("{\n\n", `{\n        return ${expression};\n`)
            : starter.replace("        pass", `        return ${expression}`)
        const driver = generateDriverCode(problem, language, solution)
        const output = execute(driver.sourceCode, driver.formatInput(input))
        return JSON.parse(output)
    }

    for (const [type, value] of Object.entries(examples)) {
        test(`${language} round trip for ${type}`, () => {
            const problem = {
                functionName: "echoValue",
                parameters: [{ name: "value", type }],
                returnType: type
            }
            assert.deepEqual(runExample(problem, { value }, "value"), value)
        })
    }

    test(`${language} uses signature order with arrays and scalars`, () => {
        const problem = {
            functionName: "findIndex",
            parameters: [{ name: "nums", type: "int[]" }, { name: "target", type: "int" }],
            returnType: "int"
        }
        const expression = language === "java" ? "Arrays.binarySearch(nums, target)" : "bisect_left(nums, target)"
        assert.equal(runExample(problem, { target: 7, nums: [2, 7, 11] }, expression), 1)
    })

    test(`${language} supports no parameters`, () => {
        const problem = { functionName: "answer", parameters: [], returnType: "int" }
        assert.equal(runExample(problem, {}, "42"), 42)
    })

    test(`${language} rejects invalid input, source and signatures`, () => {
        const problem = { functionName: "solve", parameters: [{ name: "x", type: "int" }], returnType: "int" }
        assert.throws(() => format(problem, { x: "1" }))
        assert.throws(() => generate(problem, ""))
        assert.throws(() => generate({ ...problem, functionName: "return" }, "invalid"))
    })
}
