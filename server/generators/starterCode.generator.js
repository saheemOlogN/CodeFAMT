const languageTypes = require("../constants/languageTypes")

const keywords = {
    c: "auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while bool true false _Alignas _Alignof _Atomic _Bool _Complex _Generic _Imaginary _Noreturn _Static_assert _Thread_local",
    cpp: "alignas alignof and and_eq asm auto bitand bitor bool break case catch char char8_t char16_t char32_t class compl concept const consteval constexpr constinit const_cast continue co_await co_return co_yield decltype default delete do double dynamic_cast else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public register reinterpret_cast requires return short signed sizeof static static_assert static_cast struct switch template this thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t while xor xor_eq",
    java: "_ abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null",
    python: "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield"
}

const generateStarterCode = (problem, language) => {
    if (typeof language !== "string" || !Object.hasOwn(languageTypes, language)) {
        throw new Error("Unsupported language")
    }

    const { functionName, parameters, returnType } = problem ?? {}
    const types = languageTypes[language]
    const reserved = new Set(keywords[language].split(" "))

    const validName = name => typeof name === "string" &&
        /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !reserved.has(name)

    const validType = type => typeof type === "string" && Object.hasOwn(types, type)

    if (!validName(functionName) || !Array.isArray(parameters) || !validType(returnType)) {
        throw new Error("Invalid or missing function signature")
    }

    if ((language === "cpp" && functionName === "Solution") ||
        (language === "c" && functionName === "main")) {
        throw new Error("Function name conflicts with generated code")
    }

    const names = new Set()
    const args = []

    if (language === "python") {
        names.add("self")
        args.push("self")
    }

    for (const parameter of parameters) {
        const { name, type } = parameter ?? {}

        if (!validName(name) || names.has(name) || !validType(type)) {
            throw new Error("Invalid or duplicate function parameter")
        }

        names.add(name)
        const isArray = type.endsWith("[]")

        if (language === "python") {
            args.push(`${name}: ${types[type]}`)
        } else {
            const reference = language === "cpp" && isArray ? "&" : ""
            args.push(`${types[type]}${reference} ${name}`)
        }

        if (language === "c" && isArray) {
            const sizeName = `${name}Size`
            if (names.has(sizeName)) throw new Error(`Duplicate parameter: ${sizeName}`)

            names.add(sizeName)
            args.push(`int ${sizeName}`)
        }
    }

    if (language === "c" && returnType.endsWith("[]")) {
        if (names.has("returnSize")) throw new Error("Duplicate parameter: returnSize")
        args.push("int* returnSize")
    }

    if (language === "c" && !args.length) args.push("void")

    const signature = `${functionName}(${args.join(", ")})`
    const result = types[returnType]

    switch (language) {
        case "c":
            return `${result} ${signature} {\n\n}`

        case "cpp":
            return `class Solution {\npublic:\n    ${result} ${signature} {\n\n    }\n};`

        case "java":
            return `class Solution {\n    public ${result} ${signature} {\n\n    }\n}`

        case "python":
            return `class Solution:\n    def ${signature} -> ${result}:\n        pass`
    }
}

module.exports = generateStarterCode
