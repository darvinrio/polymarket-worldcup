{% macro signed_bucket(column, prefix) %}

    {% set s_sign = "case when (" ~ column ~ ") = 0 then 1.0 else sign(" ~ column ~ ") end" %}
    {% set s_unsigned_log10 = "case when (" ~ column ~ ") between -1 and 1 then 0.0 else log10(abs(" ~ column ~ ")) end" %}
    {% set s_signed_log10 = "floor(" ~ s_unsigned_log10 ~ ") * " ~ s_sign %}
    {% set s_raw_low = "case when (" ~ s_signed_log10 ~ ") = 0 then -10.0 else pow(10, abs(" ~ s_signed_log10 ~ ")) * " ~ s_sign ~ " end" %}
    {% set s_raw_high = "case when (" ~ s_signed_log10 ~ ") = 0 then 10.0 else pow(10, abs(" ~ s_signed_log10 ~ ") + 1) * " ~ s_sign ~ " end" %}

    least({{ s_raw_low }}, {{ s_raw_high }}) as {{ prefix }}_bucket_low,
    greatest({{ s_raw_low }}, {{ s_raw_high }}) as {{ prefix }}_bucket_high,
    case
        when greatest({{ s_raw_low }}, {{ s_raw_high }}) < -100.0 then 'Significant Loss ($-100+)'
        when greatest({{ s_raw_low }}, {{ s_raw_high }}) < 0 then 'Small Loss ($-100 to $0)'
        when greatest({{ s_raw_low }}, {{ s_raw_high }}) < 100.0 then 'Small Gain ($0 to $100)'
        else 'Positive ($100+)'
    end as pie_bucket

{% endmacro %}