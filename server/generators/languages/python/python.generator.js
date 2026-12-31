const { readFileSync } = require("node:fs")
const path = require("node:path")
const formatPythonInput = require("../formatDriverInput")
const generateStarterCode = require("../../starterCode.generator")

const runtime = readFileSync(path.join(__dirname, "python.runtime.py"), "utf8")

const generatePythonDriver = (problem, sourceCode) => {
    generateStarterCode(problem, "python")

    if (typeof sourceCode !== "string" || !sourceCode.trim()) {
        throw new Error("Python source code is required")
    }

    const { functionName, parameters, returnType } = problem
    const parameterTypes = parameters.map(parameter => parameter.type)

    return `from typing import *
from collections import *
from itertools import *
from functools import *
from heapq import *
from bisect import *
import math

${sourceCode}

${runtime}

if __name__ == "__main__":
    run_solution(Solution().${functionName}, ${JSON.stringify(parameterTypes)}, "${returnType}")
`
}

module.exports = { generatePythonDriver, formatPythonInput }
