const endpoint = "https://api.onecompiler.com/v1/run"

const filenames = {
    c: "main.c",
    cpp: "main.cpp",
    java: "Main.java",
    python: "main.py"
}

const checkResponse = (result) => {
    if (result?.error || result?.status === "failed") {
        const code = String(result.error).match(/^E\d{3}\b/)?.[0]
        throw new Error(code ? `OneCompiler API error: ${code}` : "OneCompiler rejected the request")
    }

    if (result?.status !== "success") {
        throw new Error("Invalid OneCompiler response")
    }
}

const readMetric = (value) => {
    if (value == null) return null
    if (!Number.isFinite(value) || value < 0) throw new Error("Invalid OneCompiler metric")
    return value
}

const normalizeResult = (result, stdin) => {
    checkResponse(result)

    if (result.stdin !== undefined && result.stdin !== stdin) {
        throw new Error("OneCompiler returned mismatched test case inputs")
    }

    const { stdout, stderr, exception } = result

    if ([stdout, stderr, exception].some(value => value != null && typeof value !== "string")) {
        throw new Error("Invalid OneCompiler output")
    }

    if (stdout == null && !stderr && !exception) {
        throw new Error("Missing OneCompiler execution result")
    }

    return {
        stdout: stdout ?? "",
        stderr: stderr ?? null,
        exception: exception ?? null,
        compilationTime: readMetric(result.compilationTime),
        executionTime: readMetric(result.executionTime),
        memoryUsed: readMetric(result.memoryUsed)
    }
}

const runOneCompiler = async ({ language, sourceCode, stdin }) => {
    const apiKey = process.env.ONECOMPILER_API_KEY?.trim()
    if (!apiKey) throw new Error("ONECOMPILER_API_KEY is missing")

    if (typeof language !== "string" || !Object.hasOwn(filenames, language)) {
        throw new Error("Unsupported language")
    }

    if (typeof sourceCode !== "string" || !sourceCode.trim()) {
        throw new Error("Source code is required")
    }

    const batch = Array.isArray(stdin)
    const inputs = batch ? stdin : [stdin]
    if (!inputs.length || inputs.some(input => typeof input !== "string")) {
        throw new Error("Provide a string or a non-empty array of strings for stdin")
    }

    const response = await fetch(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-API-Key": apiKey
        },
        body: JSON.stringify({
            language,
            stdin,
            files: [{ name: filenames[language], content: sourceCode }]
        }),
        redirect: "error",
        signal: AbortSignal.timeout(30000)
    })

    if (!response.ok) throw new Error(`OneCompiler HTTP error: ${response.status}`)

    let data
    try {
        data = await response.json()
    } catch (error) {
        if (error instanceof SyntaxError) throw new Error("Invalid JSON from OneCompiler")
        throw error
    }

    if (!batch) return normalizeResult(data, stdin)

    if (!Array.isArray(data)) checkResponse(data)
    if (!Array.isArray(data) || data.length !== inputs.length) {
        throw new Error("Unexpected OneCompiler result count")
    }

    return data.map((result, index) => normalizeResult(result, inputs[index]))
}

module.exports = runOneCompiler
