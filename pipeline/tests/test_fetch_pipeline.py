"""Tests for the fetch/normalize orchestration that lacked coverage.

Covers:
 - Province-level timestamp derivation (max updatedDate, order-independent).
 - Upstream payload validation gate before overwriting price.json.
 - fetch_upstream retry/backoff behavior with a mocked httpx client.
"""
import json
import sys
import types

import pytest

from pipeline.config import DEFAULT_API_BASE, PRICING_SOURCE_URL, UPSTREAM_URL
from pipeline.fetch_normalize import (
    build_province_file,
    extract_provinces,
    get_pricing_source,
    is_valid_upstream_payload,
    fetch_upstream,
    resolve_upstream_url,
    validate_province_set,
)


# ---------------------------------------------------------------------------
# build_province_file — province-level timestamp (#10)
# ---------------------------------------------------------------------------

def test_province_timestamp_is_latest_regardless_of_order():
    prov = {
        'province': 'Prov. Aceh',
        'list_price': [
            {'product': 'PERTAMAX', 'price': '12600', 'updatedDate': '2026-06-01'},
            {'product': 'PERTALITE', 'price': '10000', 'updatedDate': '2026-07-15'},
            {'product': 'BIOSOLAR', 'price': '6800', 'updatedDate': '2026-05-20'},
        ],
    }
    payload = build_province_file(prov)
    # The newest date wins, not the first encountered.
    assert payload['pertamina_updated_at'] == '2026-07-15'


def test_province_timestamp_not_lost_when_first_product_has_no_date():
    prov = {
        'province': 'Prov. Aceh',
        'list_price': [
            {'product': 'PERTAMAX', 'price': '12600'},  # no updatedDate
            {'product': 'PERTALITE', 'price': '10000', 'updatedDate': '2026-06-10'},
        ],
    }
    payload = build_province_file(prov)
    assert payload['pertamina_updated_at'] == '2026-06-10'


def test_province_timestamp_none_when_no_dates():
    prov = {
        'province': 'Prov. Aceh',
        'list_price': [{'product': 'PERTAMAX', 'price': '12600'}],
    }
    payload = build_province_file(prov)
    assert payload['pertamina_updated_at'] is None


def test_each_product_keeps_its_own_update_date_for_history():
    prov = {
        'province': 'Prov. Aceh',
        'list_price': [
            {'product': 'PERTAMAX', 'price': '12600', 'updatedDate': '2026-06-01'},
            {'product': 'PERTALITE', 'price': '10000', 'updatedDate': '2026-07-15'},
        ],
    }
    payload = build_province_file(prov)
    assert payload['products'][0]['pertamina_updated_at'] == '2026-06-01'
    assert payload['products'][1]['pertamina_updated_at'] == '2026-07-15'


def test_valid_upstream_payload_rejects_duplicate_products():
    raw = json.dumps({'data': [{'province': 'Prov. Aceh', 'list_price': [
        {'product': 'PERTALITE', 'price': '10000'},
        {'product': 'SOLAR', 'price': '6800'},
        {'product': 'BIOSOLAR', 'price': '6800'},
    ]}]})
    assert is_valid_upstream_payload(raw) is False


# ---------------------------------------------------------------------------
# extract_provinces — supported input shapes
# ---------------------------------------------------------------------------

def test_extract_provinces_flat_data_list():
    assert extract_provinces({'data': [{'province': 'X'}]}) == [{'province': 'X'}]


def test_extract_provinces_nested_data():
    src = {'data': {'data': [{'province': 'X'}], 'total': 1}}
    assert extract_provinces(src) == [{'province': 'X'}]


def test_extract_provinces_bare_list():
    assert extract_provinces([{'province': 'X'}]) == [{'province': 'X'}]


def test_extract_provinces_unknown_shape():
    assert extract_provinces(42) == []
    assert extract_provinces({'nope': True}) == []


# ---------------------------------------------------------------------------
# is_valid_upstream_payload — validation gate (#22)
# ---------------------------------------------------------------------------

def test_valid_upstream_payload_accepted():
    raw = json.dumps({'data': {'data': [
        {'province': 'Prov. Aceh', 'list_price': [{'product': 'PERTAMAX', 'price': '12600'}]}
    ]}})
    assert is_valid_upstream_payload(raw) is True


def test_invalid_json_rejected():
    assert is_valid_upstream_payload('not json {') is False


def test_empty_provinces_rejected():
    assert is_valid_upstream_payload(json.dumps({'data': []})) is False


def test_provinces_without_list_price_rejected():
    raw = json.dumps({'data': [{'province': 'Prov. Aceh'}]})
    assert is_valid_upstream_payload(raw) is False


def test_zero_price_is_accepted_as_unavailable():
    """The upstream uses "0" as an availability sentinel, not a parse failure.

    Regression: treating it as an invalid price rejected every real upstream
    payload, which silently pinned the committed snapshot forever because the
    pipeline always fell back to the existing price.json.
    """
    raw = json.dumps({'data': [{
        'province': 'Prov. Aceh',
        'list_price': [
            {'product': 'PERTAMAX', 'price': '12600'},
            {'product': 'PERTAMAX GREEN 95', 'price': '0'},
        ],
    }]})
    assert is_valid_upstream_payload(raw) is True


def test_all_zero_prices_rejected_by_availability_ratio():
    """A wholly unavailable payload must not replace a healthy snapshot."""
    raw = json.dumps({'data': [{
        'province': 'Prov. Aceh',
        'list_price': [{'product': 'PERTAMAX', 'price': '0'}],
    }]})
    assert is_valid_upstream_payload(raw) is False


def test_unparseable_price_rejected():
    raw = json.dumps({'data': [{
        'province': 'Prov. Aceh',
        'list_price': [{'product': 'PERTAMAX', 'price': 'abc'}],
    }]})
    assert is_valid_upstream_payload(raw) is False


def test_repository_snapshots_are_valid_upstream_payloads():
    """Both the committed snapshot and the captured real payload must validate.

    Guards the regression at the level that actually broke CI: real Pertamina
    data containing "0" sentinels was rejected by the gate.
    """
    from pathlib import Path

    repo_root = Path(__file__).resolve().parents[2]
    candidates = [
        repo_root / 'price.json',
        repo_root / 'data-baru' / 'mypertamina_price.json',
    ]
    for path in candidates:
        if not path.exists():
            pytest.skip(f'{path} not present in this checkout')
        assert is_valid_upstream_payload(path.read_text(encoding='utf-8')) is True


def test_upstream_payload_rejects_missing_previous_province():
    raw = json.dumps({'data': [
        {'province': 'Prov. Aceh', 'list_price': [{'product': 'PERTAMAX', 'price': '12600'}]},
    ]})
    assert is_valid_upstream_payload(
        raw,
        previous_provinces={'aceh', 'bali'},
    ) is False


def test_upstream_payload_accepts_superset_of_previous_provinces():
    raw = json.dumps({'data': [
        {'province': 'Prov. Aceh', 'list_price': [{'product': 'PERTAMAX', 'price': '12600'}]},
        {'province': 'Prov. Bali', 'list_price': [{'product': 'PERTAMAX', 'price': '13000'}]},
    ]})
    assert is_valid_upstream_payload(
        raw,
        previous_provinces={'aceh'},
    ) is True


def test_validate_province_set_rejects_unexpected_drop():
    with pytest.raises(ValueError, match='missing previously published provinces'):
        validate_province_set(
            [{'province': 'Prov. Aceh'}],
            {'aceh', 'bali'},
        )


def test_validate_province_set_allows_explicit_drop():
    validate_province_set(
        [{'province': 'Prov. Aceh'}],
        {'aceh', 'bali'},
        allow_province_drop=True,
    )



# ---------------------------------------------------------------------------
# fetch_upstream — retry/backoff (#61)
# ---------------------------------------------------------------------------

class _FakeResponse:
    def __init__(self, text, raise_exc=None):
        self.text = text
        self._raise_exc = raise_exc

    def raise_for_status(self):
        if self._raise_exc:
            raise self._raise_exc

    def json(self):
        return json.loads(self.text)


class _FakeClient:
    """Context-manager httpx.Client stand-in driven by a shared behavior list.

    fetch_upstream opens a fresh client per attempt, so the scripted behaviors
    are consumed from a shared mutable list rather than per-instance state.
    """

    def __init__(self, behaviors, urls):
        self._behaviors = behaviors
        self._urls = urls

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def get(self, url):
        self._urls.append(url)
        behavior = self._behaviors.pop(0)
        if isinstance(behavior, Exception):
            raise behavior
        return behavior


def _install_fake_httpx(monkeypatch, behaviors, pricing_source=None, patch_source=True):
    created = {'urls': []}

    def client_factory(timeout, headers=None):
        created['timeout'] = timeout
        created['headers'] = headers
        # Same behaviors list across every per-attempt client instance.
        return _FakeClient(behaviors, created['urls'])

    fake_httpx = types.ModuleType('httpx')
    fake_httpx.Client = client_factory
    monkeypatch.setitem(sys.modules, 'httpx', fake_httpx)
    # Avoid real sleeping between retries.
    monkeypatch.setattr('time.sleep', lambda *_: None)
    if patch_source:
        monkeypatch.setattr(
            'pipeline.fetch_normalize.get_pricing_source',
            lambda: pricing_source,
        )
    return created


def test_fetch_upstream_succeeds_first_try(monkeypatch):
    created = _install_fake_httpx(monkeypatch, [_FakeResponse('{"ok": true}')])
    result = fetch_upstream()
    assert result == '{"ok": true}'
    assert created['timeout'] == 15.0
    assert created['urls'] == [UPSTREAM_URL]


def test_fetch_upstream_sends_relay_token_and_browser_ua(monkeypatch):
    monkeypatch.setattr(
        'pipeline.fetch_normalize.API_BASE',
        'https://bensin-sync.whub.my.id',
    )
    monkeypatch.setattr('pipeline.fetch_normalize.API_TOKEN', 'secret-token')
    created = _install_fake_httpx(monkeypatch, [_FakeResponse('{"ok": true}')])

    assert fetch_upstream() == '{"ok": true}'
    assert created['headers']['x-relay-token'] == 'secret-token'
    assert created['headers']['user-agent'].startswith('Mozilla/5.0')


def test_fetch_upstream_omits_relay_token_for_default_api(monkeypatch):
    monkeypatch.setattr(
        'pipeline.fetch_normalize.API_BASE',
        DEFAULT_API_BASE,
    )
    monkeypatch.setattr('pipeline.fetch_normalize.API_TOKEN', 'secret-token')
    created = _install_fake_httpx(monkeypatch, [_FakeResponse('{"ok": true}')])

    assert fetch_upstream() == '{"ok": true}'
    assert 'x-relay-token' not in created['headers']


def test_fetch_upstream_uses_v2_endpoint_for_profit_source(monkeypatch):
    created = _install_fake_httpx(
        monkeypatch,
        [_FakeResponse('{"ok": true}')],
        pricing_source='PROFIT',
    )
    assert fetch_upstream() == '{"ok": true}'
    assert created['urls'] == ['https://api.web.mypertamina.id/v2/price']


def test_resolve_upstream_url_falls_back_for_unknown_source(monkeypatch):
    monkeypatch.setattr(
        'pipeline.fetch_normalize.get_pricing_source',
        lambda: 'UNKNOWN',
    )
    assert resolve_upstream_url() == UPSTREAM_URL


def test_get_pricing_source_reads_nested_payload(monkeypatch):
    payload = '{"data":{"code":"PRICING_SOURCE","data":{"pricingSource":"PROFIT"}}}'
    created = _install_fake_httpx(
        monkeypatch,
        [_FakeResponse(payload)],
        patch_source=False,
    )
    assert get_pricing_source() == 'PROFIT'
    assert created['urls'] == [PRICING_SOURCE_URL]


def test_get_pricing_source_returns_none_on_error(monkeypatch):
    _install_fake_httpx(
        monkeypatch,
        [RuntimeError('boom')],
        patch_source=False,
    )
    assert get_pricing_source() is None


def test_fetch_upstream_retries_then_succeeds(monkeypatch):
    behaviors = [RuntimeError('boom'), _FakeResponse('{"ok": true}')]
    _install_fake_httpx(monkeypatch, behaviors)
    result = fetch_upstream()
    assert result == '{"ok": true}'


def test_fetch_upstream_returns_none_after_exhausting_retries(monkeypatch):
    behaviors = [RuntimeError('boom')] * 3
    _install_fake_httpx(monkeypatch, behaviors)
    result = fetch_upstream()
    assert result is None
