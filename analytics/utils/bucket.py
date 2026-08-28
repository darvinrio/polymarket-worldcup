import polars as pl


def bucket_pl(col: str | pl.Expr, prefix: str | None = None) -> pl.Expr:
    """
    Bucket a signed value into symmetric power-of-10 buckets based on magnitude.

    Returns a struct expression with fields:
        - `{prefix}_sign`
        - `{prefix}_signed_log10`
        - `{prefix}_bucket_low`
        - `{prefix}_bucket_high`

    Unnest the resultant `{prefix}_bucket` to get flat columns.
    """
    c = pl.col(col) if isinstance(col, str) else col
    prefix = prefix or (col if isinstance(col, str) else "value")

    c_sign = pl.when(c.eq(0)).then(pl.lit(1)).otherwise(c.sign())
    unsigned_log10 = (
        pl.when(c.is_between(-1, 1)).then(pl.lit(0)).otherwise(c.abs().log10())
    )
    signed_log10 = unsigned_log10.floor().mul(c_sign)

    raw_bucket_low = (
        pl.when(signed_log10.eq(0))
        .then(pl.lit(-10))
        .otherwise(pl.lit(10).pow(signed_log10.abs()))
        .mul(c_sign)
    )

    raw_bucket_high = (
        pl.when(signed_log10.eq(0))
        .then(pl.lit(10))
        .otherwise(pl.lit(10).pow(signed_log10.abs().add(1)))
        .mul(c_sign)
    )

    bucket_low = pl.min_horizontal(raw_bucket_low, raw_bucket_high)
    bucket_high = pl.max_horizontal(raw_bucket_low, raw_bucket_high)

    return pl.struct(
        c_sign.alias(f"{prefix}_sign"),
        signed_log10.alias(f"{prefix}_signed_log10"),
        bucket_low.alias(f"{prefix}_bucket_low"),
        bucket_high.alias(f"{prefix}_bucket_high"),
    ).alias(f"{prefix}_bucket")
