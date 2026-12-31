from app.core.security import create_qr_token, verify_qr_token


def test_qr_token_is_valid_for_correct_ticket():
    token = create_qr_token(123)
    assert verify_qr_token(token, 123)


def test_qr_token_is_invalid_for_another_ticket():
    token = create_qr_token(123)
    assert not verify_qr_token(token, 456)


def test_tampered_qr_token_is_rejected():
    token = create_qr_token(123)
    tampered_token = token[:-1] + ("0" if token[-1] != "0" else "1")
    assert not verify_qr_token(tampered_token, 123)


def test_malformed_qr_token_is_rejected():
    assert not verify_qr_token("invalid-token", 123)


def test_qr_token_is_unique():
    first = create_qr_token(123)
    second = create_qr_token(123)
    assert first != second
