#!/usr/bin/env python3
"""Price history accumulation (change-based / event storage).

This module maintains an append-only price history under ``v1/history/``:
 - v1/history/provinsi/{province_slug}.json  — per-province change events
 - v1/history/index.json                     — list of available history files

It is intentionally isolated from the main ``v1/`` generation. A failure here
must never corrupt or block the primary snapshot output, so the public entry
point ``update_history`` swallows and reports errors rather than raising.

Storage model
-------------
For each product we store one point *only when the price changes* from the last
recorded value. Pertamina prices are step functions that hold flat for weeks,
so this keeps payloads tiny and the chart meaningful (one point per revision).

A point is ``{"date": "YYYY-MM-DD", "price_rupiah": <int>}``. Products that are
unavailable (price ``None``) are not recorded — only concrete prices form the
series, and the next concrete price after a gap is appended as a new change.
"""
from __future__ import annotations

import json
import os
from typing import Any, Dict, List, Optional

from pipeline.config import OUT_DIR
from pipeline.fetch_normalize import iso_now
from pipeline.schemas import HistoryFeedModel, HistoryModel

HISTORY_DIR = os.path.join(OUT_DIR, 'history')
HISTORY_PROV_DIR = os.path.join(HISTORY_DIR, 'provinsi')


def derive_date(synced_at: str) -> str:
    """Derive a ``YYYY-MM-DD`` date key from an ISO 8601 sync timestamp.

    The history is keyed by calendar day: at most one change point per product
    per day, which matches how often real prices can meaningfully differ and
    avoids multiple points from the 6h sync cadence collapsing onto one day.
    Falls back to the raw string's first 10 chars if it is already a date.
    """
    if not synced_at:
        raise ValueError('synced_at is required to derive a history date')
    from datetime import date, datetime
    try:
        parsed = datetime.fromisoformat(synced_at.replace('Z', '+00:00'))
    except ValueError as exc:
        raise ValueError('synced_at must be an ISO 8601 timestamp') from exc
    return date.fromisoformat(parsed.date().isoformat()).isoformat()


def load_history(path: str) -> Optional[Dict[str, Any]]:
    """Load and validate an existing per-province history file.

    Returns the validated dict, or ``None`` when the file does not exist yet
    (first run for this province). Raises on a corrupt/invalid existing file so
    the caller can decide how to handle it rather than silently overwriting.
    """
    if not os.path.exists(path):
        return None
    with open(path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    # Validate the on-disk contract before we trust and extend it.
    HistoryModel.model_validate(data)
    return data


def merge_history(
    existing: Optional[Dict[str, Any]],
    province: str,
    province_slug: str,
    products: List[Dict[str, Any]],
    date: str,
) -> Dict[str, Any]:
    """Merge today's prices into prior history, appending only real changes.

    Pure function (no I/O) so the accumulation rules are unit-testable.

    Rules:
      - A product's point is appended only if its price differs from the last
        recorded point for that product.
      - A point is dated by the product's upstream ``pertamina_updated_at``
        when present, falling back to the sync date. This keeps a resumed sync
        from inventing a change on the day the job happened to run.
      - Products with ``price_rupiah`` of ``None`` (unavailable) are skipped.
      - If a point already exists for the point date it is not duplicated; an
        existing same-day point is updated to the latest non-null price so the
        most recent sync of the day wins.
      - A stale upstream timestamp older than the last recorded point cannot
        reorder history; the changed value is left out until a later dated
        observation arrives.
      - Unknown/legacy products already in history are preserved untouched.
    """
    result_products: Dict[str, List[Dict[str, Any]]] = {}

    # Start from a deep-ish copy of existing series so we never mutate input.
    if existing is not None:
        for name, points in existing.get('products', {}).items():
            unique = {point['date']: dict(point) for point in points}
            result_products[name] = [unique[key] for key in sorted(unique)]

    for product in products:
        name = product.get('product')
        price = product.get('price_rupiah')
        if not name or price is None:
            continue

        point_date = date
        upstream_date = product.get('pertamina_updated_at')
        if upstream_date:
            try:
                point_date = derive_date(upstream_date)
            except ValueError:
                point_date = date

        series = result_products.setdefault(name, [])

        if point_date in {point.get('date') for point in series}:
            # Same calendar day already recorded — keep one point, latest price.
            next(
                point for point in series if point.get('date') == point_date
            )['price_rupiah'] = price
            series.sort(key=lambda point: point['date'])
            continue

        last_price = series[-1]['price_rupiah'] if series else None
        if last_price == price:
            # No change since last recorded value — nothing to append.
            continue
        if series and point_date < series[-1]['date']:
            # The upstream timestamp predates what is already published. Do not
            # insert out of order or invent a newer date; wait for a fresh event.
            continue

        series.append({'date': point_date, 'price_rupiah': price})

    return {
        'province': province,
        'province_slug': province_slug,
        'products': result_products,
    }


def write_history(path: str, data: Dict[str, Any]) -> None:
    """Validate against HistoryModel then write the history file as UTF-8 JSON.

    Note: this deliberately does NOT reuse ``fetch_normalize.write_json`` —
    that function routes any path containing ``/provinsi/`` through
    ``ProvinceModel`` validation, which would reject history files living at
    ``v1/history/provinsi/<slug>.json``. History owns its own validation gate.
    """
    HistoryModel.model_validate(data)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def _history_entry(slug: str, name: str, point_count: int) -> Dict[str, Any]:
    return {
        'slug': slug,
        'name': name,
        'path': f'/v1/history/provinsi/{slug}.json',
        'point_count': point_count,
    }


def _entry_from_file(path: str, slug: str) -> Optional[Dict[str, Any]]:
    """Build an index entry from an existing valid history file."""
    try:
        data = load_history(path)
    except Exception as exc:  # noqa: BLE001 - a bad file is reported by the caller
        print(f'History: cannot index invalid history file {slug}:', exc)
        return None
    if data is None:
        return None
    point_count = sum(len(points) for points in data.get('products', {}).values())
    return _history_entry(slug, data.get('province', slug), point_count)


def build_history_feed(
    entries: Dict[str, Dict[str, Any]], history_prov_dir: str
) -> Dict[str, Any]:
    """Aggregate every per-province change point into one feed payload.

    ``/perubahan`` otherwise needs the index plus one request per province.
    Every consecutive pair of points in a product series is a change event
    because the storage model only appends when the price changes.
    """
    events: List[Dict[str, Any]] = []
    for slug in sorted(entries):
        path = os.path.join(history_prov_dir, f'{slug}.json')
        try:
            data = load_history(path)
        except Exception as exc:  # noqa: BLE001 - index validation reports this
            print(f'History: cannot build feed entry for {slug}:', exc)
            continue
        if data is None:
            continue
        province = data.get('province') or entries[slug].get('name') or slug
        for product, points in data.get('products', {}).items():
            previous: Optional[int] = None
            for point in points:
                price = int(point['price_rupiah'])
                if previous is not None and price != previous:
                    change = price - previous
                    events.append({
                        'date': point['date'],
                        'province': province,
                        'province_slug': slug,
                        'product': product,
                        'old_price': previous,
                        'new_price': price,
                        'change_absolute': change,
                        'change_percent': round(change / previous * 100, 2),
                    })
                previous = price

    # Newest first; deterministic tie-breaks keep the payload byte-stable.
    events.sort(
        key=lambda event: (
            event['date'],
            event['province_slug'],
            event['product'],
        ),
        reverse=True,
    )
    now = iso_now()
    return {
        'version': 'v1',
        'synced_at': now,
        'generated_at': now,
        'count': len(events),
        'events': events,
    }


def write_history_feed(
    entries: Dict[str, Dict[str, Any]], history_dir: str, history_prov_dir: str
) -> None:
    """Write and validate ``history/feed.json`` from the indexed history files."""
    feed = build_history_feed(entries, history_prov_dir)
    HistoryFeedModel.model_validate(feed)
    os.makedirs(history_dir, exist_ok=True)
    with open(os.path.join(history_dir, 'feed.json'), 'w', encoding='utf-8') as f:
        json.dump(feed, f, ensure_ascii=False, indent=2)


def _load_existing_entries(history_dir: str, history_prov_dir: str) -> Dict[str, Dict[str, Any]]:
    """Seed index entries from the previous index and any existing history files.

    This is the H1 safety net: a province that fails to update must keep its
    previous index entry so the published tree stays internally consistent.
    Files without an index entry are indexed too, so a partially written index
    can recover instead of aborting the whole sync.
    """
    entries: Dict[str, Dict[str, Any]] = {}

    index_path = os.path.join(history_dir, 'index.json')
    if os.path.exists(index_path):
        try:
            with open(index_path, 'r', encoding='utf-8') as f:
                previous = json.load(f)
            for entry in previous.get('provinsi', []):
                slug = entry.get('slug')
                if not slug:
                    continue
                prov_path = os.path.join(history_prov_dir, f'{slug}.json')
                if os.path.exists(prov_path):
                    entries[slug] = {
                        'slug': slug,
                        'name': entry.get('name') or slug,
                        'path': f'/v1/history/provinsi/{slug}.json',
                        'point_count': int(entry.get('point_count', 0)),
                    }
        except Exception as exc:  # noqa: BLE001 - rebuild from files below
            print('History: previous index is unreadable, rebuilding from files:', exc)

    for name in os.listdir(history_prov_dir):
        if not name.endswith('.json'):
            continue
        slug = name.removesuffix('.json')
        if slug in entries:
            continue
        entry = _entry_from_file(os.path.join(history_prov_dir, name), slug)
        if entry is not None:
            entries[slug] = entry

    return entries


def update_history(
    province_payloads: List[Dict[str, Any]],
    output_dir: Optional[str] = None,
    prune: bool = False,
) -> int:
    """Append change-based history for each province. Fault-isolated.

    Accepts the same per-province payloads produced by the main pipeline
    (each with ``province``, ``province_slug``, ``synced_at``, ``products``).
    Returns the number of province history files written. Never raises: any
    failure is reported and the previous index entry is preserved so the
    published tree stays consistent.

    Existing history for provinces absent from ``province_payloads`` is kept
    unless ``prune`` is true. This prevents a partial upstream feed from
    silently deleting history; pruning is an explicit operator action.
    """
    history_dir = os.path.join(output_dir, 'history') if output_dir else HISTORY_DIR
    history_prov_dir = os.path.join(history_dir, 'provinsi')
    os.makedirs(history_prov_dir, exist_ok=True)
    written = 0
    entries = _load_existing_entries(history_dir, history_prov_dir)
    current_slugs = {
        payload.get('province_slug')
        for payload in province_payloads
        if isinstance(payload, dict) and payload.get('province_slug')
    }

    for payload in province_payloads:
        slug = payload.get('province_slug')
        province = payload.get('province')
        synced_at = payload.get('synced_at')
        if not slug or not province or not synced_at:
            print('History: skipping payload with missing fields:', slug)
            continue

        prov_path = os.path.join(history_prov_dir, f'{slug}.json')
        try:
            date = derive_date(synced_at)
            try:
                existing = load_history(prov_path)
            except Exception as exc:  # noqa: BLE001 - rebuild a corrupt legacy file
                print(
                    f'History: existing file for {slug} is invalid, rebuilding '
                    f'from the current snapshot: {exc}'
                )
                existing = None
            merged = merge_history(
                existing, province, slug, payload.get('products', []), date
            )
            # Lifecycle stamps (TY-05): when this snapshot was observed and
            # when this history file was generated.
            merged['synced_at'] = synced_at
            merged['generated_at'] = iso_now()
            write_history(prov_path, merged)
            written += 1
            point_count = sum(len(v) for v in merged['products'].values())
            entries[slug] = _history_entry(slug, province, point_count)
        except Exception as exc:  # noqa: BLE001 - boundary: isolate per-province
            print(f'History: failed to update {slug}:', exc)
            # Keep an entry only when the on-disk file is still valid. If the
            # file is missing or corrupt, drop both so the tree stays valid.
            entry = _entry_from_file(prov_path, slug)
            if entry is not None:
                entries[slug] = entry
            else:
                entries.pop(slug, None)
                if os.path.exists(prov_path):
                    try:
                        os.remove(prov_path)
                    except OSError as remove_exc:
                        print(f'History: could not remove invalid file {slug}:', remove_exc)
            continue

    if prune:
        for slug in list(entries):
            if slug not in current_slugs:
                entries.pop(slug, None)
                orphan = os.path.join(history_prov_dir, f'{slug}.json')
                if os.path.exists(orphan):
                    os.remove(orphan)

    # Best-effort history index; failure here is non-critical.
    try:
        index_entries = sorted(entries.values(), key=lambda e: e['slug'])
        index_path = os.path.join(history_dir, 'index.json')
        with open(index_path, 'w', encoding='utf-8') as f:
            json.dump(
                {'count': len(index_entries), 'synced_at': iso_now(), 'provinsi': index_entries},
                f, ensure_ascii=False, indent=2,
            )
    except Exception as exc:  # noqa: BLE001
        print('History: failed to write history index:', exc)

    # Aggregate feed for /perubahan: one request instead of index + 40 files.
    try:
        write_history_feed(entries, history_dir, history_prov_dir)
    except Exception as exc:  # noqa: BLE001 - tree validation reports the gap
        print('History: failed to write history feed:', exc)

    return written
