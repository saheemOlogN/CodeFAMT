const test = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const generateStarterCode = require("../generators/starterCode.generator")
const generateDriverCode = require("../generators/driverCode.generator")
const { generateCppDriver, formatCppInput } = require("../generators/languages/cpp/cpp.generator")

const runExample = (problem, body, input, expected) => {
    const starter = generateStarterCode(problem, "cpp")
    const solution = starter.replace("{\n\n", `{\n        ${body}\n`)
    const driver = generateDriverCode(problem, "cpp", solution)
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "codefamt-cpp-"))
    const executable = path.join(directory, process.platform === "win32" ? "demo.exe" : "demo")

    try {
        execFileSync("g++", ["-std=c++14", "-x", "c++", "-", "-o", executable], {
            input: driver.sourceCode,
            timeout: 60000
        })

        const output = execFileSync(executable, {
            input: driver.formatInput(input),
            encoding: "utf8",
            timeout: 5000
        })

        assert.deepEqual(JSON.parse(output), expected)
    } finally {
        for (const file of fs.readdirSync(directory)) fs.unlinkSync(path.join(directory, file))
        fs.rmdirSync(directory)
    }
}

const examples = {
    int: -2147483648,
    long: "9223372036854775807",
    double: 0.12345678901234568,
    boolean: false,
    char: "\n",
    string: 'Hello "world" \\ \n\0 नमस्ते',
    "int[]": [],
    "long[]": ["-9223372036854775808", "9223372036854775807"],
    "double[]": [-0.5, 0, 4.75],
    "boolean[]": [true, false, true],
    "char[]": [" ", "a", "\0", '"'],
    "string[]": ["", "a b", "\t", "abc"]
}

for (const [type, value] of Object.entries(examples)) {
    test(`C++ round trip for ${type}`, () => {
        const problem = {
            functionName: "echoValue",
            parameters: [{ name: "value", type }],
            returnType: type
        }

        runExample(problem, "return value;", { value }, value)
    })
}

const twoSum = {
    functionName: "twoSum",
    parameters: [{ name: "nums", type: "int[]" }, { name: "target", type: "int" }],
    returnType: "int[]"
}

test("Two Sum uses signature order and STL", () => {
    const body = `
        unordered_map<int, int> seen;
        for (int i = 0; i < nums.size(); i++) {
            if (seen.count(target - nums[i])) return {seen[target - nums[i]], i};
            seen[nums[i]] = i;
        }
        return {};
    `
    runExample(twoSum, body, { target: 9, nums: [2, 7, 11, 15] }, [0, 1])
})

test("No parameters", () => {
    runExample({ functionName: "answer", parameters: [], returnType: "int" }, "return 42;", {}, 42)
})

test("Reject invalid inputs and signatures before execution", () => {
    assert.throws(() => formatCppInput(twoSum, { nums: [1] }))
    assert.throws(() => formatCppInput(twoSum, { nums: [1], target: "9" }))
    assert.throws(() => formatCppInput(twoSum, { nums: [], target: 0, extra: true }))
    assert.throws(() => generateCppDriver({ ...twoSum, functionName: "return" }, "invalid"))
    assert.throws(() => generateCppDriver(twoSum, ""))
})
