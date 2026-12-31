#ifdef __MINGW32__
#define __USE_MINGW_ANSI_STDIO 1
#endif

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdbool.h>
#include <ctype.h>
#include <limits.h>
#include <stdint.h>
#include <math.h>

static int cf_read_int(void) {
    int value;
    if (scanf("%d", &value) != 1) exit(EXIT_FAILURE);
    return value;
}

static long long cf_read_long(void) {
    long long value;
    if (scanf("%lld", &value) != 1) exit(EXIT_FAILURE);
    return value;
}

static double cf_read_double(void) {
    double value;
    if (scanf("%lf", &value) != 1 || !isfinite(value)) exit(EXIT_FAILURE);
    return value;
}

static bool cf_read_boolean(void) {
    int value = cf_read_int();
    if (value != 0 && value != 1) exit(EXIT_FAILURE);
    return value != 0;
}

static int cf_hex(int digit) {
    if (digit >= '0' && digit <= '9') return digit - '0';
    if (digit >= 'a' && digit <= 'f') return digit - 'a' + 10;
    exit(EXIT_FAILURE);
}

static char* cf_read_text(size_t* length) {
    char prefix;
    if (scanf(" %c", &prefix) != 1 || prefix != 'x') exit(EXIT_FAILURE);

    size_t capacity = 32;
    char* text = malloc(capacity);
    if (!text) exit(EXIT_FAILURE);
    *length = 0;

    int digit;
    while ((digit = getchar()) != EOF && !isspace(digit)) {
        if (*length == capacity - 1) {
            if (capacity > SIZE_MAX / 2) exit(EXIT_FAILURE);
            capacity *= 2;
            text = realloc(text, capacity);
            if (!text) exit(EXIT_FAILURE);
        }

        int high = cf_hex(digit);
        int low = cf_hex(getchar());
        text[(*length)++] = (char)(high * 16 + low);
    }

    text[*length] = '\0';
    return text;
}

static char* cf_read_string(void) {
    size_t length;
    return cf_read_text(&length);
}

static char cf_read_char(void) {
    size_t length;
    char* text = cf_read_text(&length);
    if (length != 1) exit(EXIT_FAILURE);
    char value = text[0];
    free(text);
    return value;
}

static void* cf_array(int count, size_t width) {
    if (count < 0 || (size_t)count >= SIZE_MAX / width) exit(EXIT_FAILURE);
    void* values = calloc((size_t)count + 1, width);
    if (!values) exit(EXIT_FAILURE);
    return values;
}

static void cf_write_int(int value) {
    printf("%d", value);
}

static void cf_write_long(long long value) {
    printf("\"%lld\"", value);
}

static void cf_write_double(double value) {
    if (!isfinite(value)) exit(EXIT_FAILURE);
    printf("%.17g", value);
}

static void cf_write_boolean(bool value) {
    fputs(value ? "true" : "false", stdout);
}

static void cf_write_byte(unsigned char value) {
    if (value < 32) {
        printf("\\u%04x", (unsigned)value);
    } else {
        if (value == '"' || value == '\\') putchar('\\');
        putchar(value);
    }
}

static void cf_write_char(char value) {
    putchar('"');
    cf_write_byte(value);
    putchar('"');
}

static void cf_write_string(const char* value) {
    if (!value) exit(EXIT_FAILURE);
    putchar('"');
    while (*value) cf_write_byte(*value++);
    putchar('"');
}
