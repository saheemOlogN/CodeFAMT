const { readFileSync } = require("node:fs")
const path = require("node:path")
const { java } = require("../../../constants/languageTypes")
const formatJavaInput = require("../formatDriverInput")
const generateStarterCode = require("../../starterCode.generator")

const runtime = readFileSync(path.join(__dirname, "java.runtime.java"), "utf8")

const readers = {
    int: "Integer.parseInt(CodeFamtIO.next())",
    long: "Long.parseLong(CodeFamtIO.next())",
    double: "Double.parseDouble(CodeFamtIO.next())",
    boolean: 'CodeFamtIO.next().equals("1")',
    char: "CodeFamtIO.text().charAt(0)",
    string: "CodeFamtIO.text()"
}

const generateJavaDriver = (problem, sourceCode) => {
    generateStarterCode(problem, "java")

    if (typeof sourceCode !== "string" || !sourceCode.trim()) {
        throw new Error("Java source code is required")
    }

    const { functionName, parameters, returnType } = problem
    const args = parameters.map((_, index) => `arg${index}`)
    const declarations = parameters.map(({ type }, index) => {
        const name = args[index]

        if (!type.endsWith("[]")) {
            return `        ${java[type]} ${name} = ${readers[type]};`
        }

        const element = type.slice(0, -2)
        return `        ${java[type]} ${name} = new ${java[element]}[${readers.int}];
        for (int i = 0; i < ${name}.length; i++) {
            ${name}[i] = ${readers[element]};
        }`
    })

    return `import java.io.*;
import java.util.*;
import java.math.*;

public class Main {
    public static void main(String[] args) throws Exception {
${declarations.join("\n")}
        ${java[returnType]} result = new Solution().${functionName}(${args.join(", ")});
        StringBuilder output = new StringBuilder();
        CodeFamtIO.write(output, result);
        System.out.println(output);
    }
}

${runtime}

${sourceCode}
`
}

module.exports = { generateJavaDriver, formatJavaInput }
