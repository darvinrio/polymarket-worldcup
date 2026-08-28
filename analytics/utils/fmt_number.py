import math

import polars as pl


def millify(n, precision=2) -> str:
    n = float(n)
    if n == 0:
        return "0"

    millnames = ["", "k", "M", "B", "T"]
    # Calculate the index in the suffix list
    millidx = max(0, min(len(millnames) - 1, (math.floor(math.log10(abs(n)) / 3))))

    # Divide and format based on precision
    result = n / 10 ** (3 * millidx)

    # Simple formatting to trim trailing zeros cleanly
    return f"{result:.{precision}f}".rstrip("0").rstrip(".") + millnames[millidx]


def millify_pl(exp: pl.Expr) -> pl.Expr:
    return exp.map_elements(millify)


if __name__ == "__main__":
    # Examples:
    print(millify(950))  # Output: 950
    print(millify(125000))  # Output: 125k
    print(millify(7890000000))  # Output: 7.89B
