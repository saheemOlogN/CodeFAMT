const test = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const generateStarterCode = require("../generators/starterCode.generator")
const generateDriverCode = require("../generators/driverCode.generator")
const { generateCDriver, formatCInput } = require("../generators/languages/c/c.generator")

const runExample = (problem, body, input) => {
    const starter = generateStarterCode(problem, "c")
    const solution = starter.replace("{\n\n", `{\n    ${body}\n`)
    const driver = generateDriverCode(problem, "c", solution)
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "codefamt-c-"))
    const executable = path.join(directory, process.platform === "win32" ? "demo.exe" : "demo")

    try {
        execFileSync("gcc", ["-std=c11", "-x", "c", "-", "-lm", "-o", executable], {
            input: driver.sourceCode,
            timeout: 60000
        })

        const output = execFileSync(executable, {
            input: driver.formatInput(input),
            encoding: "utf8",
            timeout: 5000
        })

        return JSON.parse(output)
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
    char: "\0",
    string: 'Hello "world" \\ \n नमस्ते'.repeat(4),
    "int[]": [],
    "long[]": ["-9223372036854775808", "9223372036854775807"],
    "double[]": [-0.5, 0, 4.75],
    "boolean[]": [true, false, true],
    "char[]": [" ", "a", "\0", '"'],
    "string[]": ["", "a b", "\t", "abc"]
}

for (const [type, value] of Object.entries(examples)) {
    test(`C round trip for ${type}`, () => {
        const problem = {
            functionName: "echoValue",
            parameters: [{ name: "value", type }],
            returnType: type
        }
        const body = type.endsWith("[]") ? "*returnSize = valueSize; return value;" : "return value;"
        assert.deepEqual(runExample(problem, body, { value }), value)
    })
}

test("C passes an array size, a scalar and a return size pointer", () => {
    const problem = {
        functionName: "twoSum",
        parameters: [{ name: "nums", type: "int[]" }, { name: "target", type: "int" }],
        returnType: "int[]"
    }

    const body = `
        for (int i = 0; i < numsSize; i++) {
            for (int j = i + 1; j < numsSize; j++) {
                if (nums[i] + nums[j] == target) {
                    int* result = malloc(2 * sizeof(int));
                    result[0] = i;
                    result[1] = j;
                    *returnSize = 2;
                    return result;
                }
            }
        }
        *returnSize = 0;
        return NULL;
    `
    assert.deepEqual(runExample(problem, body, { target: 9, nums: [2, 7, 11, 15] }), [0, 1])
})

test("C supports zero parameters", () => {
    const problem = { functionName: "answer", parameters: [], returnType: "int" }
    assert.equal(runExample(problem, "return 42;", {}), 42)
})

test("C rejects invalid inputs and signatures", () => {
    const problem = { functionName: "echo", parameters: [{ name: "s", type: "string" }], returnType: "string" }
    assert.throws(() => formatCInput(problem, { s: "a\0b" }))
    assert.throws(() => formatCInput(problem, { s: 123 }))
    assert.throws(() => generateCDriver({ ...problem, functionName: "main" }, "invalid"))
    assert.throws(() => generateCDriver(problem, ""))
})
