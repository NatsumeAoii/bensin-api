#!/usr/bin/env python3
"""Fetch and normalize Pertamina price payload (local prototype).

This script reads `price.json` in the repository root, normalizes price fields,
and writes static JSON files under `v1/`:
 - v1/index.json
 - v1/nasional.json
 - v1/provinsi/{province_slug}.json

Designed as a local generator suitable to run in GitHub Actions.

Input shapes
------------
``price.json`` may take one of these shapes (all handled by ``extract_provinces``):
 1. ``{"data": [ ... ]}``
 2. ``{"data": {"data": [ ... ], "total": ...}}``  (the committed shape)
 3. ``[ ... ]``  (a bare list)
"""
from __future__ import annotations
import json
import os
import hashlib
import shutil
import sys
import tempfile
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

# Ensure repository root is in sys.path
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

import logging
import re
import unicodedata
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

logger = logging.getLogger(__name__)

from pipeline.config import (
    ROOT,
    PRICE_FILE,
    RAW_DIR,
    API_BASE,
    API_TOKEN,
    DEFAULT_API_BASE,
    PRICING_SOURCE_URL,
    PRICE_URL_BY_SOURCE,
    UPSTREAM_URL,
    OUT_DIR,
    PROV_DIR,
    PRODUCT_CANONICAL_MAP,
)
from pipeline.schemas import ProvinceModel, IndexModel, NationalModel
from pipeline.sanity_check import MIN_PROVINCE_COUNT

FETCH_TIMEOUT_SECONDS = 15.0
FETCH_MAX_RETRIES = 3
FETCH_BACKOFF_FACTOR = 2.0
BROWSER_USER_AGENT = (
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
    'AppleWebKit/537.36 (KHTML, like Gecko) '
    'Chrome/131.0.0.0 Safari/537.36'
)


def request_headers() -> Dict[str, str]:
    """Headers for the MyPertamina API or the Indonesian relay.

    The relay token is only sent when the configured base is not the default
    upstream, so a misconfigured environment cannot leak it to MyPertamina.
    """
    headers = {
        'accept': 'application/json, text/plain, */*',
        'user-agent': BROWSER_USER_AGENT,
    }
    if API_TOKEN and API_BASE != DEFAULT_API_BASE:
        headers['x-relay-token'] = API_TOKEN
    return headers


def iso_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace('+00:00','Z')


def slugify(text: str) -> str:
    s = text.lower().strip()
    s = s.replace('prov.', '').replace('provinsi', '')
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"[^a-z0-9\s-]", '', s)
    s = re.sub(r"\s+", '-', s)
    s = re.sub(r"-+", '-', s)
    s = s.strip('-')
    return s or 'unknown'


def assign_province_slugs(provinces: List[Dict[str, Any]]) -> List[str]:
    """Assign deterministic, collision-free slugs for a province list.

    A duplicate name gets a numeric suffix. Every base slug is reserved up
    front, so a generated suffix can never overwrite a real province whose
    name already ends in ``-2`` (L2). Order is preserved.
    """
    bases = [
        slugify(str(province.get('province', '')))
        if isinstance(province, dict)
        else 'unknown'
        for province in provinces
    ]
    reserved = set(bases)
    used: Set[str] = set()
    assigned: List[str] = []

    for base in bases:
        candidate = base
        if candidate in used:
            suffix = 2
            while f'{base}-{suffix}' in used or f'{base}-{suffix}' in reserved:
                suffix += 1
            candidate = f'{base}-{suffix}'
        used.add(candidate)
        assigned.append(candidate)

    return assigned


def load_previous_province_slugs(index_path: Optional[str] = None) -> Optional[Set[str]]:
    """Return the slugs in the currently published index, if one exists."""
    path = index_path or os.path.join(OUT_DIR, 'index.json')
    if not os.path.exists(path):
        return None
    try:
        with open(path, 'r', encoding='utf-8') as handle:
            previous = json.load(handle)
        provinsi = previous.get('provinsi')
        if not isinstance(provinsi, dict):
            raise ValueError('index has no provinsi object')
        return set(provinsi)
    except (OSError, ValueError, TypeError) as exc:
        print(f'Warning: cannot read previous index at {path}: {exc}')
        return None


def validate_province_set(
    provinces: List[Dict[str, Any]],
    previous_slugs: Optional[Set[str]],
    allow_province_drop: bool = False,
) -> None:
    """Refuse to publish a payload that drops a previously published province.

    The upstream feed is trusted only as an additive/update source. Removing a
    province requires an explicit ``--allow-province-drop`` run so a partial
    response cannot silently prune price or history data (M2).
    """
    if allow_province_drop or previous_slugs is None:
        return
    incoming = set(assign_province_slugs(provinces))
    missing = sorted(previous_slugs - incoming)
    if missing:
        raise ValueError(
            'upstream payload is missing previously published provinces: '
            + ', '.join(missing)
            + ' (rerun with --allow-province-drop only if this is intentional)'
        )


def parse_price(raw: Any) -> Tuple[Optional[int], str]:
    # Returns (price_rupiah_or_none, availability)
    if raw is None:
        return None, 'unavailable'
    s = str(raw).strip()
    if s == '' or s.lower() in ('n/a', 'na', 'null'):
        return None, 'unavailable'
    
    # Accept only the formats emitted by the upstream source: an optional
    # currency prefix, digits, and one unambiguous decimal separator.
    s = re.sub(r'(?i)^\s*(rp|idr)\s*', '', s).strip()
    if s.startswith('-') or not re.fullmatch(r'\d[\d.,]*', s):
        return None, 'unknown'
    s = s.strip()
    
    if not any(c.isdigit() for c in s):
        return None, 'unknown'
        
    has_dot = '.' in s
    has_comma = ',' in s
    
    if has_dot and has_comma:
        dot_idx = s.rfind('.')
        comma_idx = s.rfind(',')
        if dot_idx > comma_idx:
            thousands_sep = ','
            decimal_sep = '.'
        else:
            thousands_sep = '.'
            decimal_sep = ','
    elif has_dot:
        parts = s.split('.')
        if len(parts) > 2:
            thousands_sep = '.'
            decimal_sep = None
        else:
            last_part = parts[-1]
            if len(last_part) == 3:
                thousands_sep = '.'
                decimal_sep = None
            else:
                thousands_sep = None
                decimal_sep = '.'
    elif has_comma:
        parts = s.split(',')
        if len(parts) > 2:
            thousands_sep = ','
            decimal_sep = None
        else:
            last_part = parts[-1]
            if len(last_part) == 3:
                thousands_sep = ','
                decimal_sep = None
            else:
                thousands_sep = None
                decimal_sep = ','
    else:
        thousands_sep = None
        decimal_sep = None

    if thousands_sep:
        s = s.replace(thousands_sep, '')
        
    if decimal_sep:
        parts = s.split(decimal_sep)
        integer_part = re.sub(r'[^0-9]', '', parts[0])
        decimal_part = re.sub(r'[^0-9]', '', parts[1])
        if not integer_part:
            integer_part = '0'
        try:
            val = int((Decimal(f"{integer_part}.{decimal_part}")
                       .quantize(Decimal('1'), rounding=ROUND_HALF_UP)))
        except (InvalidOperation, ValueError):
            return None, 'unknown'
    else:
        digits = re.sub(r'[^0-9]', '', s)
        if digits == '':
            return None, 'unknown'
        try:
            val = int(digits)
        except ValueError:
            return None, 'unknown'

    if val > 10_000_000:
        return None, 'unknown'
    if val == 0:
        return None, 'unavailable'
    if val < 0:
        return None, 'unknown'
    return val, 'available'


def ensure_dirs() -> None:
    os.makedirs(PROV_DIR, exist_ok=True)
    os.makedirs(RAW_DIR, exist_ok=True)


def build_province_file(prov_obj: Dict[str, Any]) -> Dict[str, Any]:
    province_name = prov_obj.get('province')
    slug = slugify(province_name)
    products = []

    list_price = prov_obj.get('list_price', [])

    # Province-level timestamp: take the latest (max) updatedDate across all
    # products rather than the first one encountered, so the value does not
    # depend on upstream product ordering and is not lost when the first
    # product happens to omit a date.
    update_dates = [
        p.get('updatedDate') for p in list_price if p.get('updatedDate')
    ]
    pertamina_updated_at = max(update_dates) if update_dates else None

    # One observation timestamp for the whole province snapshot (TY-05):
    # products carry it as `observed_at`, the payload as `synced_at`.
    observed_at = iso_now()

    for p in list_price:
        prod_name = p.get('product') or ''
        raw_price = p.get('price')
        updated = p.get('updatedDate')
        price_rupiah, availability = parse_price(raw_price)

        prod_clean = prod_name.strip().upper() if isinstance(prod_name, str) else None
        prod_canonical = PRODUCT_CANONICAL_MAP.get(prod_clean, prod_clean) if prod_clean else 'UNKNOWN'

        prod_item = {
            'product': prod_canonical,
            'price_rupiah': price_rupiah,
            'availability': availability,
            'observed_at': observed_at,
        }

        if updated:
            prod_item['pertamina_updated_at'] = updated
            # The upstream per-product date is when this price took effect.
            prod_item['effective_from'] = updated

        products.append(prod_item)

    payload = {
        'province': province_name,
        'province_slug': slug,
        'pertamina_updated_at': pertamina_updated_at,
        'synced_at': observed_at,
        'products': products,
    }
    return payload


def write_json(path: str, data: Any) -> None:
    try:
        # determine which model to use
        if path.endswith('index.json'):
            IndexModel.model_validate(data)
        elif path.endswith('nasional.json'):
            NationalModel.model_validate(data)
        elif '/provinsi/' in path.replace('\\', '/'):
            ProvinceModel.model_validate(data)
    except Exception as e:
        print('Validation error:', e)
        raise
    # Keep generated byte sizes stable across Windows and Linux checkouts.
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def extract_provinces(src: Any) -> List[Dict[str, Any]]:
    """Normalize the supported ``price.json`` shapes into a province list."""
    if isinstance(src, dict):
        data = src.get('data')
        if isinstance(data, list):
            return data
        if isinstance(data, dict) and isinstance(data.get('data'), list):
            return data['data']
        return []
    if isinstance(src, list):
        return src
    return []


def is_valid_upstream_payload(
    raw_text: str,
    minimum_provinces: int = 1,
    minimum_available_ratio: float = 0.5,
    previous_provinces: Optional[Set[str]] = None,
) -> bool:
    """Validate a fetched upstream payload before it overwrites ``price.json``.

    A hijacked or malformed upstream response must never clobber the trusted
    committed snapshot, so the payload has to parse as JSON and yield at least
    ``minimum_provinces`` provinces, each carrying a non-empty ``list_price``
    array of uniquely named products.

    Prices are judged by parse *outcome*, not raw shape. A value that resolves
    to ``unavailable`` — an empty string, ``null``, or the upstream's ``"0"``
    sentinel — is legitimate data and is accepted. Only values the parser
    cannot classify at all (``unknown``) mark the payload as malformed. As a
    final guard, at least ``minimum_available_ratio`` of all product entries
    must resolve to a concrete price, so an all-zero or mostly-empty response
    cannot replace a healthy snapshot. This mirrors the publication-time ratio
    gate in ``pipeline.sanity_check`` so a payload accepted here also passes
    the post-generation sanity check.

    When ``previous_provinces`` is supplied, every previously published slug
    must still be present. This stops a transient partial feed from pruning
    province data and history.
    """
    try:
        parsed = json.loads(raw_text)
    except (ValueError, TypeError):
        print('Upstream payload rejected: not valid JSON')
        return False
    provinces = extract_provinces(parsed)
    if len(provinces) < minimum_provinces:
        print(
            f'Upstream payload rejected: {len(provinces)} provinces '
            f'(minimum {minimum_provinces})'
        )
        return False
    seen_slugs = set()
    total_prices = 0
    available_prices = 0
    for province in provinces:
        if not isinstance(province, dict):
            print('Upstream payload rejected: province is not an object')
            return False
        name = province.get('province')
        prices = province.get('list_price')
        if not isinstance(name, str) or not name.strip() or not isinstance(prices, list) or not prices:
            print('Upstream payload rejected: invalid province or list_price')
            return False
        slug = slugify(name)
        if slug in seen_slugs:
            print('Upstream payload rejected: duplicate province')
            return False
        seen_slugs.add(slug)
        products = set()
        for product in prices:
            if not isinstance(product, dict) or not isinstance(product.get('product'), str) or not product.get('product').strip():
                print('Upstream payload rejected: invalid product')
                return False
            canonical = PRODUCT_CANONICAL_MAP.get(product['product'].strip().upper(), product['product'].strip().upper())
            if canonical in products:
                print('Upstream payload rejected: duplicate product')
                return False
            products.add(canonical)
            parsed_price, availability = parse_price(product.get('price'))
            if availability == 'unknown':
                print('Upstream payload rejected: invalid price')
                return False
            total_prices += 1
            if parsed_price is not None:
                available_prices += 1
    if total_prices and (available_prices / total_prices) < minimum_available_ratio:
        print('Upstream payload rejected: too few concrete prices')
        return False
    if previous_provinces is not None:
        incoming = set(assign_province_slugs(provinces))
        missing = sorted(previous_provinces - incoming)
        if missing:
            print(
                'Upstream payload rejected: missing previously published '
                f'provinces: {", ".join(missing)}'
            )
            return False
    return True


def get_pricing_source() -> Optional[str]:
    """Read the active MyPertamina pricing source.

    The public price page switches between ``/price`` (NOPROFIT) and
    ``/v2/price`` (PROFIT). If this probe fails, callers fall back to the
    long-standing ``/price`` endpoint so a transient metadata error cannot
    stop the daily refresh.
    """
    import httpx

    try:
        with httpx.Client(
            timeout=FETCH_TIMEOUT_SECONDS,
            headers=request_headers(),
        ) as client:
            resp = client.get(PRICING_SOURCE_URL)
            resp.raise_for_status()
            payload = resp.json()
            return payload.get('data', {}).get('data', {}).get('pricingSource')
    except Exception as exc:  # noqa: BLE001 - metadata probe only
        print('Warning: failed to read pricing source, using default endpoint:', exc)
        return None


def resolve_upstream_url() -> str:
    """Choose the price endpoint the MyPertamina site is currently using."""
    source = get_pricing_source()
    return PRICE_URL_BY_SOURCE.get(source or '', UPSTREAM_URL)


def fetch_upstream() -> Optional[str]:
    """Fetch the upstream payload with bounded retries and backoff.

    Returns the raw response text, or ``None`` if every attempt failed.
    """
    import httpx
    import time

    url = resolve_upstream_url()
    print('Fetching upstream:', url)
    for attempt in range(1, FETCH_MAX_RETRIES + 1):
        try:
            with httpx.Client(
                timeout=FETCH_TIMEOUT_SECONDS,
                headers=request_headers(),
            ) as client:
                resp = client.get(url)
                resp.raise_for_status()
                return resp.text
        except Exception as exc:  # noqa: BLE001 - network boundary
            print(f"Attempt {attempt} failed: {exc}")
            if attempt == FETCH_MAX_RETRIES:
                return None
            sleep_time = FETCH_BACKOFF_FACTOR ** attempt
            print(f"Retrying in {sleep_time} seconds...")
            time.sleep(sleep_time)
    return None


def save_upstream_payload(raw_text: str) -> None:
    """Persist a validated upstream payload to ``raw/`` and ``price.json``."""
    ts = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    os.makedirs(RAW_DIR, exist_ok=True)
    raw_path = os.path.join(RAW_DIR, f'raw-{ts}.json')
    try:
        with open(raw_path, 'w', encoding='utf-8') as f:
            f.write(raw_text)
        with open(PRICE_FILE, 'w', encoding='utf-8') as f:
            f.write(raw_text)
        print('Saved raw payload to', raw_path)
    except OSError as oe:
        print('Failed writing raw file:', oe)


def load_source() -> Optional[Any]:
    """Read and parse the local ``price.json``. Returns None if missing."""
    if not os.path.exists(PRICE_FILE):
        print('price.json not found at', PRICE_FILE)
        return None
    with open(PRICE_FILE, 'r', encoding='utf-8') as f:
        return json.load(f)


def generate_outputs(provinces: List[Dict[str, Any]], output_root: Optional[str] = None,
                     source_status: str = 'fresh', source_snapshot_at: Optional[str] = None,
                     source_fetched_at: Optional[str] = None,
                     source_hash: Optional[str] = None) -> List[Dict[str, Any]]:
    """Normalize provinces and write index, national, and per-province files.

    Returns the list of per-province payloads (the national list).
    """
    index = {
        'api_name': 'Pertamindex API',
        'version': 'v1',
        'author': 'Nasrullah Gunawan',
        'github_repository': 'https://github.com/NatsumeAoii/bensin-api',
        'synced_at': iso_now(),
        'generated_at': iso_now(),
        'source_status': source_status,
        'source_snapshot_at': source_snapshot_at,
        'source_fetched_at': source_fetched_at,
        'source_hash': source_hash,
        'pertamina_updated_at': None,
        'provinsi_count': 0,
        'provinsi': {},
        'endpoints': {
            'all_provinces': '/v1/nasional.json',
            'history_index': '/v1/history/index.json',
            'history_feed': '/v1/history/feed.json',
            'province_history': '/v1/history/provinsi/{slug}.json',
        }
    }

    nasional_list = []
    assigned_slugs = assign_province_slugs(provinces)
    for prov, assigned_slug in zip(provinces, assigned_slugs):
        if not isinstance(prov, dict):
            raise ValueError('upstream province entry is not an object')
        payload = build_province_file(prov)
        base_slug = payload['province_slug']
        if assigned_slug != base_slug:
            logger.warning(
                'Slug collision: %r already seen, renaming to %r',
                base_slug,
                assigned_slug,
            )
        payload['province_slug'] = assigned_slug
        payload.update({
            'generated_at': index['generated_at'],
            'source_status': source_status,
            'source_snapshot_at': source_snapshot_at,
            'source_fetched_at': source_fetched_at,
            'source_hash': source_hash,
        })
        prov_path = f'v1/provinsi/{assigned_slug}.json'
        out_path = os.path.join(output_root or ROOT, prov_path)
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        write_json(out_path, payload)
        file_size = os.path.getsize(out_path)
        products_count = len(payload['products'])
        index['provinsi'][assigned_slug] = {
            'name': payload['province'],
            'slug': assigned_slug,
            'path': '/' + prov_path.replace('\\', '/'),
            'pertamina_updated_at': payload['pertamina_updated_at'],
            'synced_at': payload['synced_at'],
            'products_count': products_count,
            'file_size_bytes': file_size,
        }
        nasional_list.append(payload)
        if index['pertamina_updated_at'] is None and payload['pertamina_updated_at']:
            index['pertamina_updated_at'] = payload['pertamina_updated_at']

    index['provinsi_count'] = len(index['provinsi'])

    nasional_payload = {
        'version': 'v1',
        'synced_at': index['synced_at'],
        'pertamina_updated_at': index['pertamina_updated_at'],
        'provinces': nasional_list,
    }
    nasional_payload.update({key: index[key] for key in ('generated_at', 'source_status', 'source_snapshot_at', 'source_fetched_at', 'source_hash')})
    write_json(os.path.join(output_root or ROOT, 'v1', 'nasional.json'), nasional_payload)
    write_json(os.path.join(output_root or ROOT, 'v1', 'index.json'), index)

    print('Generated v1 files:')
    print(' - v1/index.json')
    print(' - v1/nasional.json')
    print(' - v1/provinsi/*.json')

    return nasional_list


def _replace_tree(staged_v1: str, out_dir: str) -> None:
    """Swap ``staged_v1`` into ``out_dir``, tolerating a cross-device staging dir.

    ``os.replace`` on a directory is only an atomic rename when both paths live
    on the same filesystem. When the staging tree sits on a different device
    (commonly ``/tmp`` tmpfs versus the mounted workspace) the rename fails with
    ``OSError`` errno 18 / ``EXDEV``. In that case fall back to a copy-and-swap
    that keeps the published tree absent-then-complete rather than half-written.
    """
    import errno

    backup = f'{out_dir}.previous'
    if os.path.exists(backup):
        shutil.rmtree(backup)
    if os.path.exists(out_dir):
        os.replace(out_dir, backup)
    try:
        os.replace(staged_v1, out_dir)
    except OSError as exc:
        if exc.errno != errno.EXDEV:
            if os.path.exists(backup):
                os.replace(backup, out_dir)
            raise
        # Cross-device: copy into place instead of renaming.
        try:
            shutil.copytree(staged_v1, out_dir)
        except Exception:
            if os.path.exists(out_dir):
                shutil.rmtree(out_dir, ignore_errors=True)
            if os.path.exists(backup):
                os.replace(backup, out_dir)
            raise
    finally:
        if os.path.exists(backup):
            shutil.rmtree(backup)


def publish_outputs(provinces: List[Dict[str, Any]], source_status: str,
                    source_snapshot_at: Optional[str], source_fetched_at: Optional[str],
                    source_hash: Optional[str],
                    allow_province_drop: bool = False,
                    prune_history: bool = False) -> List[Dict[str, Any]]:
    """Generate and validate a complete tree, then replace the published tree."""
    # Refuse to publish a partial feed before staging anything. The history
    # tree is preserved by default, so a legitimate removal needs an explicit
    # --allow-province-drop (and optionally --prune-history).
    validate_province_set(
        provinces,
        load_previous_province_slugs(os.path.join(OUT_DIR, 'index.json')),
        allow_province_drop=allow_province_drop,
    )

    # Stage inside the destination's parent so the final swap is a same-device
    # rename. TemporaryDirectory still guarantees cleanup on failure.
    out_parent = os.path.dirname(os.path.abspath(OUT_DIR)) or ROOT
    os.makedirs(out_parent, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.bensin-api-stage-', dir=out_parent) as stage:
        staged_v1 = os.path.join(stage, 'v1')
        os.makedirs(staged_v1, exist_ok=True)
        existing_history = os.path.join(OUT_DIR, 'history')
        staged_history = os.path.join(staged_v1, 'history')
        if os.path.isdir(existing_history):
            # Copy every history file. Provinces absent from the current feed
            # keep their history until an explicit prune (M2).
            shutil.copytree(existing_history, staged_history)
        nasional_list = generate_outputs(
            provinces,
            output_root=stage,
            source_status=source_status,
            source_snapshot_at=source_snapshot_at,
            source_fetched_at=source_fetched_at,
            source_hash=source_hash,
        )
        from pipeline.history import update_history
        update_history(nasional_list, output_dir=staged_v1, prune=prune_history)
        from pipeline.generated_tree_check import validate_generated_tree
        validate_generated_tree(staged_v1)

        _replace_tree(staged_v1, OUT_DIR)
        return nasional_list


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument('--fetch', action='store_true', help='Fetch upstream data before normalizing')
    parser.add_argument(
        '--allow-province-drop',
        action='store_true',
        help='Allow the upstream feed to omit previously published provinces',
    )
    parser.add_argument(
        '--prune-history',
        action='store_true',
        help='Delete history for provinces no longer present in the feed',
    )
    args = parser.parse_args()

    # If requested, try to fetch upstream and overwrite local PRICE_FILE — but
    # only if the payload validates, so a bad upstream response can't clobber
    # the trusted committed snapshot.
    source_status = 'fresh'
    source_fetched_at = None
    previous_slugs = load_previous_province_slugs()
    if args.fetch:
        try:
            raw = fetch_upstream()
            if raw is None:
                source_status = 'fallback'
                print('Warning: upstream fetch failed, continuing with existing price.json')
            elif not is_valid_upstream_payload(
                raw,
                minimum_provinces=MIN_PROVINCE_COUNT,
                previous_provinces=None if args.allow_province_drop else previous_slugs,
            ):
                source_status = 'fallback'
                print('Warning: upstream payload invalid, continuing with existing price.json')
            else:
                save_upstream_payload(raw)
                source_fetched_at = iso_now()
        except Exception as e:  # noqa: BLE001 - never let fetch abort generation
            source_status = 'fallback'
            print('Warning: failed fetching upstream, will continue with existing price.json —', e)

    src = load_source()
    if src is None:
        return
    provinces = extract_provinces(src)
    source_snapshot_at = None
    source_hash = None
    try:
        source_snapshot_at = os.path.getmtime(PRICE_FILE)
        source_snapshot_at = datetime.fromtimestamp(source_snapshot_at, timezone.utc).isoformat().replace('+00:00', 'Z')
        with open(PRICE_FILE, 'rb') as source_file:
            source_hash = hashlib.sha256(source_file.read()).hexdigest()
    except OSError:
        pass
    publish_outputs(
        provinces,
        source_status,
        source_snapshot_at,
        source_fetched_at,
        source_hash,
        allow_province_drop=args.allow_province_drop,
        prune_history=args.prune_history,
    )


if __name__ == '__main__':
    main()
