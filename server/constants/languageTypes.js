const languageTypes = {
    c: {
        int: "int",
        long: "long long",
        double: "double",
        boolean: "bool",
        char: "char",
        string: "char*",
        "int[]": "int*",
        "long[]": "long long*",
        "double[]": "double*",
        "boolean[]": "bool*",
        "char[]": "char*",
        "string[]": "char**"
    },

    cpp: {
        int: "int",
        long: "long long",
        double: "double",
        boolean: "bool",
        char: "char",
        string: "string",
        "int[]": "vector<int>",
        "long[]": "vector<long long>",
        "double[]": "vector<double>",
        "boolean[]": "vector<bool>",
        "char[]": "vector<char>",
        "string[]": "vector<string>"
    },

    java: {
        int: "int",
        long: "long",
        double: "double",
        boolean: "boolean",
        char: "char",
        string: "String",
        "int[]": "int[]",
        "long[]": "long[]",
        "double[]": "double[]",
        "boolean[]": "boolean[]",
        "char[]": "char[]",
        "string[]": "String[]"
    },

    python: {
        int: "int",
        long: "int",
        double: "float",
        boolean: "bool",
        char: "str",
        string: "str",
        "int[]": "list[int]",
        "long[]": "list[int]",
        "double[]": "list[float]",
        "boolean[]": "list[bool]",
        "char[]": "list[str]",
        "string[]": "list[str]"
    }
}

module.exports = languageTypes
