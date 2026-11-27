from shorty_utils import decode_base62, encode_base62, is_reserved_code, normalize_alias


def test_decode_base62_round_trips_encoded_values():
    for value in (1, 62, 12345, 2**31):
        assert decode_base62(encode_base62(value)) == value


def test_decode_base62_rejects_non_base62_characters():
    for code in ("a-b", "a_b", "a b", "", "!!!", "a" * 65):
        try:
            decode_base62(code)
            raised = False
        except ValueError:
            raised = True
        assert raised, code


def test_decode_base62_rejects_oversized_values():
    try:
        decode_base62("z" * 64)
        raised = False
    except ValueError:
        raised = True
    assert raised


def test_normalize_alias_rejects_reserved_names():
    for alias in ("docs", "ASSETS", "unlock"):
        try:
            normalize_alias(alias)
            raised = False
        except ValueError:
            raised = True
        assert raised, alias


def test_is_reserved_code_is_case_insensitive():
    assert is_reserved_code("Docs")
    assert is_reserved_code("ASSETS")