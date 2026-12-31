class CodeFamtIO {
    private static final BufferedReader reader = new BufferedReader(new InputStreamReader(System.in));
    private static StringTokenizer tokens = new StringTokenizer("");

    static String next() throws IOException {
        while (!tokens.hasMoreTokens()) {
            String line = reader.readLine();
            if (line == null) throw new EOFException("Missing input");
            tokens = new StringTokenizer(line);
        }
        return tokens.nextToken();
    }

    static String text() throws IOException {
        String token = next();
        if (!token.startsWith("x") || token.length() % 2 == 0) {
            throw new IOException("Invalid string input");
        }

        byte[] bytes = new byte[token.length() / 2];
        for (int i = 0; i < bytes.length; i++) {
            int high = Character.digit(token.charAt(2 * i + 1), 16);
            int low = Character.digit(token.charAt(2 * i + 2), 16);
            if (high < 0 || low < 0) throw new IOException("Invalid hex input");
            bytes[i] = (byte) (high * 16 + low);
        }
        return new String(bytes, java.nio.charset.StandardCharsets.UTF_8);
    }

    private static void quote(StringBuilder output, String text) {
        output.append('"');
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (ch == '"' || ch == '\\') {
                output.append('\\').append(ch);
            } else if (ch < 32 || ch > 126) {
                output.append("\\u");
                for (int shift = 12; shift >= 0; shift -= 4) {
                    output.append(Character.forDigit((ch >> shift) & 15, 16));
                }
            } else {
                output.append(ch);
            }
        }
        output.append('"');
    }

    static void write(StringBuilder output, Object value) {
        if (value == null) throw new IllegalArgumentException("Unexpected null result");

        if (value.getClass().isArray()) {
            output.append('[');
            int size = java.lang.reflect.Array.getLength(value);
            for (int i = 0; i < size; i++) {
                if (i > 0) output.append(',');
                write(output, java.lang.reflect.Array.get(value, i));
            }
            output.append(']');
        } else if (value instanceof Long || value instanceof String || value instanceof Character) {
            quote(output, value.toString());
        } else {
            if (value instanceof Double && !Double.isFinite((Double) value)) {
                throw new IllegalArgumentException("Non-finite result");
            }
            output.append(value);
        }
    }
}
