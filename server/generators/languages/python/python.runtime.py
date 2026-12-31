import json
import sys


def read_value(tokens, kind):
    token = next(tokens)
    if kind.endswith("[]"):
        return [read_value(tokens, kind[:-2]) for _ in range(int(token))]
    if kind in ("int", "long"):
        return int(token)
    if kind == "double":
        return float(token)
    if kind == "boolean":
        return token == b"1"
    return bytes.fromhex(token[1:].decode("ascii")).decode("utf-8")


def normalize_result(value, kind):
    if kind.endswith("[]") and isinstance(value, list):
        return [normalize_result(item, kind[:-2]) for item in value]
    if kind == "long" and type(value) is int:
        return str(value)
    return value


def run_solution(method, parameter_types, return_type):
    tokens = iter(sys.stdin.buffer.read().split())
    arguments = [read_value(tokens, kind) for kind in parameter_types]
    result = method(*arguments)
    print(json.dumps(normalize_result(result, return_type), allow_nan=False))
