const { test, beforeEach, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const executeCode = require("../services/execution.service")
const generateDriverCode = require("../generators/driverCode.generator")
const generateStarterCode = require("../generators/starterCode.generator")

const originalEnv = process.env
const problem = {
    functionName: "addNumbers",
    parameters: [{ name: "a", type: "int" }, { name: "b", type: "int" }],
    returnType: "int"
}

const makeRequest = language => {
    const starter = generateStarterCode(problem, language)
    const solution = language === "python"
        ? starter.replace("pass", "return a + b")
        : starter.replace("{\n\n", "{\n    return a + b;\n")
    const driver = generateDriverCode(problem, language, solution)

    return {
        language,
        sourceCode: driver.sourceCode,
        stdin: driver.formatInput({ a: 10, b: 20 })
    }
}

beforeEach(t => {
    if (t.name === "live OneCompiler smoke test") return
    process.env = { ...originalEnv, EXECUTION_PROVIDER: "onecompiler", ONECOMPILER_API_KEY: "test-only" }
})

afterEach(() => {
    process.env = originalEnv
})

const result = { status: "success", stdout: "30\n", executionTime: 0, memoryUsed: 123 }

for (const [language, filename] of Object.entries({
    c: "main.c", cpp: "main.cpp", java: "Main.java", python: "main.py"
})) {
    test(`sends the generated ${language} driver and input`, async t => {
        const request = makeRequest(language)
        t.mock.method(globalThis, "fetch", async (url, options) => {
            assert.equal(url, "https://api.onecompiler.com/v1/run")
            assert.equal(options.method, "POST")
            assert.equal(options.headers["X-API-Key"], "test-only")
            assert.equal(options.redirect, "error")
            assert.ok(options.signal instanceof AbortSignal)
            assert.deepEqual(JSON.parse(options.body), {
                language,
                stdin: "10\n20",
                files: [{ name: filename, content: request.sourceCode }]
            })
            return Response.json(result)
        })

        const output = await executeCode({ ...request, expectedOutput: 30, userId: "private" })
        assert.deepEqual(output, {
            stdout: "30\n", stderr: null, exception: null,
            compilationTime: null, executionTime: 0, memoryUsed: 123
        })
    })
}

const request = makeRequest("python")

test("live OneCompiler smoke test", { skip: process.env.RUN_ONECOMPILER_LIVE !== "1" }, async () => {
    const output = await executeCode(request)
    assert.equal(output.stdout.trim(), "30")
})

test("keeps batch order without returning hidden inputs or quota data", async t => {
    const stdin = ["", "2\n3"]
    t.mock.method(globalThis, "fetch", async (_, options) => {
        assert.deepEqual(JSON.parse(options.body).stdin, stdin)
        return Response.json(stdin.map((input, i) => ({
            status: "success", stdout: String(i), stdin: input, limitRemaining: 7
        })))
    })
    const results = await executeCode({ ...request, stdin })
    assert.deepEqual(results.map(item => item.stdout), ["0", "1"])
    assert.equal(results[0].memoryUsed, null)
    assert.equal("stdin" in results[1], false)
    assert.equal("limitRemaining" in results[1], false)
})

test("preserves compiler diagnostics for the judge", async t => {
    t.mock.method(globalThis, "fetch", async () => Response.json({
        status: "success", stdout: null, stderr: "syntax error", exception: "Compilation failed"
    }))
    const output = await executeCode(request)
    assert.equal(output.stderr, "syntax error")
    assert.equal(output.exception, "Compilation failed")
})

test("rejects invalid configuration and inputs before sending a request", async t => {
    const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(result))
    for (const patch of [{ language: "go" }, { sourceCode: "" }, { stdin: [] }, { stdin: [1] }]) {
        await assert.rejects(executeCode({ ...request, ...patch }))
    }
    delete process.env.ONECOMPILER_API_KEY
    await assert.rejects(executeCode(request), /ONECOMPILER_API_KEY/)
    process.env.EXECUTION_PROVIDER = "unknown"
    await assert.rejects(executeCode(request), /Unsupported execution provider/)
    assert.equal(fetch.mock.callCount(), 0)
})

for (const [name, response, message] of [
    ["rate limit", () => new Response("", { status: 429 }), /429/],
    ["invalid JSON", () => new Response("bad response"), /Invalid JSON/],
    ["API timeout", () => Response.json({ status: "success", error: "E001: operation timed out" }), /E001/],
    ["quota exceeded", () => Response.json({ status: "failed", error: "E002: quota" }), /E002/],
    ["missing output", () => Response.json({ status: "success" }), /Missing/],
    ["bad metric", () => Response.json({ ...result, executionTime: -1 }), /metric/],
    ["connection failure", () => { throw new Error("offline") }, /offline/]
]) {
    test(name, async t => {
        t.mock.method(globalThis, "fetch", response)
        await assert.rejects(executeCode(request), message)
    })
}

test("rejects incomplete, mismatched or failed batches", async t => {
    const responses = [[result], [result, { ...result, stdin: "incorrect" }], [result, { status: "failed" }]]
    t.mock.method(globalThis, "fetch", async () => Response.json(responses.shift()))
    for (const error of [/count/, /mismatched/, /rejected/]) {
        await assert.rejects(executeCode({ ...request, stdin: ["a", "b"] }), error)
    }
})
