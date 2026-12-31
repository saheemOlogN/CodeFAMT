#include <bits/stdc++.h>
using namespace std;

namespace codefamt {
    template <typename T>
    void read(T& value) {
        cin >> value;
    }

    void read(string& value) {
        string token;
        cin >> token;
        const string digits = "0123456789abcdef";

        if (token[0] != 'x' || token.size() % 2 == 0) {
            throw invalid_argument("Invalid string input");
        }

        value.clear();
        for (size_t i = 1; i < token.size(); i += 2) {
            size_t high = digits.find(token[i]);
            size_t low = digits.find(token[i + 1]);
            if (high == string::npos || low == string::npos) {
                throw invalid_argument("Invalid hex input");
            }
            value.push_back(static_cast<char>(high * 16 + low));
        }
    }

    void read(char& value) {
        string text;
        read(text);
        if (text.size() != 1) throw invalid_argument("Expected one ASCII character");
        value = text[0];
    }

    template <typename T>
    void read(vector<T>& values) {
        size_t count;
        cin >> count;
        values.reserve(count);
        for (size_t i = 0; i < count; i++) {
            T item;
            read(item);
            values.push_back(item);
        }
    }

    void write(int value) {
        cout << value;
    }

    void write(long long value) {
        cout << '"' << value << '"';
    }

    void write(double value) {
        if (!isfinite(value)) throw domain_error("Non-finite result");
        cout << setprecision(numeric_limits<double>::max_digits10) << value;
    }

    void write(bool value) {
        cout << (value ? "true" : "false");
    }

    void write(const string& value) {
        const char* digits = "0123456789abcdef";
        cout << '"';
        for (unsigned char c : value) {
            if (c == '"' || c == '\\') {
                cout << '\\' << c;
            } else if (c < 32) {
                cout << "\\u00" << digits[c >> 4] << digits[c & 15];
            } else {
                cout << c;
            }
        }
        cout << '"';
    }

    void write(char value) {
        write(string(1, value));
    }

    template <typename T>
    void write(const vector<T>& values) {
        cout << '[';
        for (size_t i = 0; i < values.size(); i++) {
            if (i) cout << ',';
            write(values[i]);
        }
        cout << ']';
    }
}
