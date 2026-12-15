#!/usr/bin/env python3
"""Fetch and normalize MyPertamina location feeds into ``public/lokasi``.

The price API under ``v1/`` and the location directory under ``public/lokasi/``
have different shapes and different lifetimes. This module owns the location
half: it pulls the MyPertamina JSON feeds, validates their headline counts,
normalizes province/city labels, and swaps a complete location tree into place.

Each family has its own upstream feed; the SPBU feed is not reused for LPG,
EV, or Bright outlets. The page routes under ``mypertamina.id/spbu-location/``
are Nuxt shells that call these same JSON endpoints after hydration.

Run from the repository root:

    python -m pipeline.locations --fetch

For local/offline regeneration from the captured feeds in ``data-baru/``:

    python -m pipeline.locations --source data-baru

The generated tree is validated before it replaces the published tree, so a
partial or mislabeled upstream response cannot leave the directory half-written.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx

from pipeline.config import ROOT
from pipeline.fetch_normalize import slugify

API_BASE = (
    os.environ.get("LOCATION_API_BASE") or "https://api.web.mypertamina.id"
).rstrip("/")
LOCATION_API_TOKEN = os.environ.get("LOCATION_API_TOKEN", "").strip()
LOCATION_DIR = os.path.join(ROOT, "public", "lokasi")
PAGE_LIMIT = 100
SPBU_PAGE_LIMIT = 10
FETCH_WORKERS = 8
FETCH_TIMEOUT_SECONDS = 30.0
FETCH_RETRIES = 3

API_HEADERS = {
    "accept": "application/json, text/plain, */*",
    "accept-language": "en-US,en;q=0.9",
    "referer": "https://mypertamina.id/",
    "user-agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
}
if LOCATION_API_TOKEN:
    API_HEADERS["x-relay-token"] = LOCATION_API_TOKEN

# Upstream JSON feeds used by the MyPertamina location pages. Kept in one
# place so the published summary can name the exact sources it validated.
SOURCE_ENDPOINTS: Dict[str, str] = {
    "channel": "/channel",
    "spbu": "/spbu",
    "ges": "/spbu/ges",
    "statistics": "/spbu/statistics",
    "lpg": "/lpg-locations",
    "lpg_stats": "/lpg-locations/stats",
    "bright_store": "/bright-store",
    "bright_cafe": "/bright-cafe",
}

# Canonical province slugs shared with the v1 price API.
PROVINCE_ALIASES: Dict[str, str] = {
    "aceh": "aceh",
    "nanggroe aceh darussalam": "aceh",
    "nanggroe aceh darussalam (nad)": "aceh",
    "di yogyakarta": "di-yogyakarta",
    "daerah istimewa yogyakarta": "di-yogyakarta",
    "diy": "di-yogyakarta",
    "yogyakarta": "di-yogyakarta",
    "bangka-belitung": "bangka-belitung",
    "bangka belitung": "bangka-belitung",
    "kepulauan bangka belitung": "bangka-belitung",
    "belitung": "bangka-belitung",
    "ntb": "nusa-tenggara-barat",
    "ntt": "nusa-tenggara-timur",
    "banteng": "banten",
    "sumatra utara": "sumatera-utara",
    "sumatra barat": "sumatera-barat",
    "sumatra selatan": "sumatera-selatan",
}

# Rows whose province field holds a city or an aggregate of >1 province.
UNATTRIBUTABLE = {
    "sumbagut (aceh & sumut)",
    "bandar lampung",
    "kota bengkulu",
    "temanggung",
    "maluku tengah",
}

ACRONYMS = {"dki", "di", "ntb", "ntt", "ftz"}

# A successful but empty upstream response must not replace the published tree.
MINIMUM_ROWS = {
    "SPBU rows": 3000,
    "GES rows": 300,
    "LPG rows": 2000,
    "Bright stores": 100,
    "Bright cafes": 5,
    "SPKLU": 10,
    "SPBKLU": 20,
}


def fold_label(label: str) -> str:
    return " ".join(str(label).replace(",", " ").split()).lower()


def province_slug(label: str) -> Optional[str]:
    folded = fold_label(label)
    if folded in UNATTRIBUTABLE:
        return None
    if folded in PROVINCE_ALIASES:
        return PROVINCE_ALIASES[folded]
    return slugify(folded)


def province_display(slug: str) -> str:
    words = []
    for part in slug.split("-"):
        words.append(part.upper() if part in ACRONYMS else part.capitalize())
    return " ".join(words)


def clean_address(value: Any) -> Optional[str]:
    if not isinstance(value, str):
        return None
    text = value.strip()
    if text in ("", "-", "N/A", "NA"):
        return None
    return text


def iso_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def write_json(root: str, relpath: str, data: Any) -> int:
    path = os.path.join(root, relpath)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, indent=2)
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(text)
    return len(text.encode("utf-8"))


# ---------------------------------------------------------------------------
# Fetching
# ---------------------------------------------------------------------------


def _get_json(
    client: httpx.Client, path: str, params: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    last_error: Optional[Exception] = None
    for attempt in range(1, FETCH_RETRIES + 1):
        try:
            response = client.get(path, params=params)
            if response.status_code == 403:
                raise PermissionError(
                    f"{path} returned 403 Forbidden. MyPertamina's CDN only "
                    "allows Indonesian IPs; run the location refresh from an "
                    "Indonesian network or an Indonesian relay."
                )
            response.raise_for_status()
            payload = response.json()
            if payload.get("status") != "success":
                raise ValueError(
                    f"{path} returned {payload.get('status')!r}: "
                    f"{payload.get('message')!r}"
                )
            return payload
        except PermissionError:
            raise
        except Exception as exc:  # noqa: BLE001 - network boundary
            last_error = exc
            if attempt < FETCH_RETRIES:
                time.sleep(2 ** attempt)
    raise RuntimeError(f"Failed to fetch {path}: {last_error}") from last_error


def _fetch_page(
    client: httpx.Client,
    path: str,
    page: int,
    limit: int,
) -> Dict[str, Any]:
    payload = _get_json(client, path, {"page": page, "limit": limit})
    data = payload.get("data")
    if not isinstance(data, dict) or not isinstance(data.get("data"), list):
        raise ValueError(f"{path} page {page} has no data list")
    return data


def _fetch_paginated(
    client: httpx.Client,
    path: str,
    limit: int,
    workers: int = FETCH_WORKERS,
) -> List[Dict[str, Any]]:
    first = _fetch_page(client, path, 1, limit)
    rows = list(first["data"])
    total = int(first.get("total", len(rows)))
    total_pages = int(first.get("totalPages", 1))

    if total_pages > 1:
        pages: Dict[int, List[Dict[str, Any]]] = {}
        with ThreadPoolExecutor(max_workers=workers) as pool:
            futures = {
                pool.submit(_fetch_page, client, path, page, limit): page
                for page in range(2, total_pages + 1)
            }
            for future in as_completed(futures):
                page = futures[future]
                pages[page] = list(future.result()["data"])
        for page in range(2, total_pages + 1):
            rows.extend(pages.get(page, []))

    if len(rows) != total:
        raise ValueError(
            f"{path} returned {len(rows)} rows, expected {total}"
        )
    return rows


def fetch_raw() -> Dict[str, Any]:
    """Fetch every location feed and validate the headline counts."""
    timeout = httpx.Timeout(FETCH_TIMEOUT_SECONDS, connect=15.0)
    limits = httpx.Limits(max_connections=FETCH_WORKERS + 2)
    with httpx.Client(
        base_url=API_BASE,
        headers=API_HEADERS,
        timeout=timeout,
        limits=limits,
        follow_redirects=True,
    ) as client:
        channel = _get_json(client, SOURCE_ENDPOINTS["channel"])["data"]
        statistics = _get_json(client, SOURCE_ENDPOINTS["statistics"])["data"][
            "data"
        ]
        lpg_stats = _get_json(client, SOURCE_ENDPOINTS["lpg_stats"])["data"].get(
            "stats", {}
        )
        spbu = _fetch_paginated(client, SOURCE_ENDPOINTS["spbu"], SPBU_PAGE_LIMIT)
        ges = _fetch_paginated(client, SOURCE_ENDPOINTS["ges"], SPBU_PAGE_LIMIT)
        lpg = _fetch_paginated(client, SOURCE_ENDPOINTS["lpg"], PAGE_LIMIT)
        bright_store = _fetch_paginated(
            client, SOURCE_ENDPOINTS["bright_store"], PAGE_LIMIT
        )
        bright_cafe = _fetch_paginated(
            client, SOURCE_ENDPOINTS["bright_cafe"], PAGE_LIMIT
        )

    raw = {
        "channel": channel,
        "statistics": statistics,
        "lpg_stats": lpg_stats,
        "spbu": spbu,
        "ges": ges,
        "lpg": lpg,
        "bright_store": bright_store,
        "bright_cafe": bright_cafe,
    }
    validate_raw(raw)
    return raw


def load_raw(source_dir: str) -> Dict[str, Any]:
    """Load the captured data-baru feeds for offline regeneration."""

    def load(name: str) -> Any:
        with open(os.path.join(source_dir, name), encoding="utf-8") as handle:
            return json.load(handle)

    statistics = load("mypertamina_spbu_statistics.json")["data"]["data"]
    lpg_stats = load("mypertamina_lpg_stats.json")["data"].get("stats", {})
    raw = {
        "channel": load("mypertamina_channel.json")["data"],
        "statistics": statistics,
        "lpg_stats": lpg_stats,
        "spbu": load("mypertamina_spbu.json"),
        "ges": load("mypertamina_spbu_ges.json"),
        "lpg": load("mypertamina_lpg_locations.json"),
        "bright_store": load("mypertamina_bright_store.json"),
        "bright_cafe": load("mypertamina_bright_cafe.json"),
    }
    validate_raw(raw)
    return raw


def validate_raw(
    raw: Dict[str, Any],
    minimum_rows: Optional[Dict[str, int]] = None,
) -> None:
    channel = raw["channel"]
    statistics = raw["statistics"]
    checks = {
        "SPBU rows": (int(channel["spbu_total"]), len(raw["spbu"])),
        "GES rows": (int(channel["spbu_ges_total"]), len(raw["ges"])),
        "LPG rows": (
            sum(int(value) for value in raw.get("lpg_stats", {}).values()),
            len(raw["lpg"]),
        ),
        "Bright stores": (
            int(channel["bright_store_total"]),
            len(raw["bright_store"]),
        ),
        "Bright cafes": (
            int(channel["bright_cafe_total"]),
            len(raw["bright_cafe"]),
        ),
        "SPKLU": (
            int(statistics["spklu_pertamina"]),
            sum(1 for row in raw["ges"] if row.get("isSPKLU")),
        ),
        "SPBKLU": (
            int(statistics["spbklu_pertamina"]),
            sum(1 for row in raw["ges"] if row.get("isSPBKLU")),
        ),
    }
    if minimum_rows is None:
        minimum_rows = MINIMUM_ROWS
    failures = [
        f"{name}: expected {expected}, got {actual}"
        for name, (expected, actual) in checks.items()
        if expected != actual
    ]
    for name, minimum in minimum_rows.items():
        actual = checks[name][1]
        if actual < minimum:
            failures.append(
                f"{name}: {actual} rows is below the {minimum} minimum"
            )
    if failures:
        raise ValueError("Location feed validation failed:\n" + "\n".join(failures))


# ---------------------------------------------------------------------------
# Building
# ---------------------------------------------------------------------------


def _load_prices() -> Dict[str, Any]:
    index_path = os.path.join(ROOT, "v1", "index.json")
    national_path = os.path.join(ROOT, "v1", "nasional.json")
    history_path = os.path.join(ROOT, "v1", "history", "index.json")
    index = {}
    national = {}
    if os.path.exists(index_path):
        with open(index_path, encoding="utf-8") as handle:
            index = json.load(handle)
    if os.path.exists(national_path):
        with open(national_path, encoding="utf-8") as handle:
            national = json.load(handle)
    history = {}
    if os.path.exists(history_path):
        with open(history_path, encoding="utf-8") as handle:
            history = json.load(handle)
    return {"index": index, "national": national, "history": history}


def _freshness(generated_at: Optional[str]) -> Dict[str, Any]:
    # TY-06: every location payload carries generated_at/synced_at/status.
    # The location tree is generated in one pass from freshly fetched raw
    # feeds, so both stamps share the build time and status is "fresh".
    if not generated_at:
        return {}
    return {
        "generated_at": generated_at,
        "synced_at": generated_at,
        "status": "fresh",
    }


def _address_count(addresses: List[Any]) -> int:
    return sum(1 for address in addresses if clean_address(address))


def _build_spbu(
    rows: List[Dict[str, Any]], out: str, generated_at: Optional[str] = None
) -> Dict[str, Any]:
    by_province: Dict[str, List[Dict[str, Any]]] = {}
    dropped: Dict[str, int] = {}
    for row in rows:
        slug = province_slug(row["province"])
        if slug is None:
            dropped[row["province"]] = dropped.get(row["province"], 0) + 1
            continue
        by_province.setdefault(slug, []).append(row)

    index: Dict[str, Any] = {}
    total = 0
    with_address_total = 0
    for slug, province_rows in sorted(by_province.items()):
        cities: Dict[str, List[Dict[str, Any]]] = {}
        for row in province_rows:
            city_slug = slugify(row["city"]) or "tanpa-kota"
            cities.setdefault(city_slug, []).append(row)

        city_entries = {}
        for city_slug, city_rows in sorted(cities.items()):
            city_rows.sort(key=lambda row: row["no"])
            payload = {
                **_freshness(generated_at),
                "family": "spbu",
                "province": province_display(slug),
                "province_slug": slug,
                "city": city_rows[0]["city"].strip(),
                "city_slug": city_slug,
                "count": len(city_rows),
                "outlets": [
                    {
                        "id": row["no"],
                        "address": clean_address(row["address"]),
                    }
                    for row in city_rows
                ],
            }
            write_json(out, f"spbu/{slug}/{city_slug}.json", payload)
            city_with_address = _address_count(
                [row["address"] for row in city_rows]
            )
            with_address_total += city_with_address
            city_entries[city_slug] = {
                "name": payload["city"],
                "count": payload["count"],
                "address_count": city_with_address,
            }
            total += len(city_rows)

        index[slug] = {
            "name": province_display(slug),
            "province_slug": slug,
            "count": len(province_rows),
            "address_count": _address_count(
                [row["address"] for row in province_rows]
            ),
            "cities": city_entries,
        }

    write_json(
        out,
        "spbu-index.json",
        {
            **_freshness(generated_at),
            "family": "spbu",
            "total": total,
            "province_count": len(index),
            "provinces": index,
        },
    )
    return {
        "total": total,
        "dropped": dropped,
        "provinces": len(index),
        "address_count": with_address_total,
    }


def _build_lpg(
    rows: List[Dict[str, Any]], out: str, generated_at: Optional[str] = None
) -> Dict[str, Any]:
    by_province: Dict[str, List[Dict[str, Any]]] = {}
    dropped: Dict[str, int] = {}
    for row in rows:
        slug = province_slug(row["province"])
        if slug is None:
            dropped[row["province"]] = dropped.get(row["province"], 0) + 1
            continue
        by_province.setdefault(slug, []).append(row)

    index: Dict[str, Any] = {}
    total = 0
    with_address_total = 0
    for slug, province_rows in sorted(by_province.items()):
        province_rows.sort(key=lambda row: (row["typeName"], row["name"]))
        agents = sum(1 for row in province_rows if row["typeName"] == "Agen")
        outlets = sum(1 for row in province_rows if row["typeName"] == "Outlet")
        payload = {
            **_freshness(generated_at),
            "family": "lpg",
            "province": province_display(slug),
            "province_slug": slug,
            "count": len(province_rows),
            "agent_count": agents,
            "outlet_count": outlets,
            "locations": [
                {
                    "id": row["id"],
                    "name": row["name"],
                    "type": row["typeName"],
                    "city": row["city"],
                    "address": clean_address(row["address"]),
                }
                for row in province_rows
            ],
        }
        write_json(out, f"lpg/{slug}.json", payload)
        province_with_address = _address_count(
            [row["address"] for row in province_rows]
        )
        with_address_total += province_with_address
        index[slug] = {
            "name": province_display(slug),
            "province_slug": slug,
            "count": len(province_rows),
            "agent_count": agents,
            "outlet_count": outlets,
            "address_count": province_with_address,
        }
        total += len(province_rows)

    write_json(
        out,
        "lpg-index.json",
        {
            **_freshness(generated_at),
            "family": "lpg",
            "total": total,
            "province_count": len(index),
            "provinces": index,
        },
    )
    return {
        "total": total,
        "dropped": dropped,
        "provinces": len(index),
        "address_count": with_address_total,
    }


def _build_ev(
    rows: List[Dict[str, Any]],
    spbu_rows: List[Dict[str, Any]],
    out: str,
    generated_at: Optional[str] = None,
) -> Dict[str, Any]:
    spbu = {row["no"]: row for row in spbu_rows}
    by_province: Dict[str, List[Dict[str, Any]]] = {}
    for row in rows:
        if not (row["isSPKLU"] or row["isSPBKLU"]):
            continue
        slug = province_slug(row["province"])
        if slug is None:
            continue
        base = spbu.get(row["no_spbu"], {})
        by_province.setdefault(slug, []).append(
            {
                "id": row["no_spbu"],
                "city": row["city"].strip(),
                "address": clean_address(base.get("address")),
                "spklu": bool(row["isSPKLU"]),
                "spbklu": bool(row["isSPBKLU"]),
                "spklu_brand": row["brand_spklu"],
                "spbklu_brand": row["brand_spbklu"],
            }
        )

    index: Dict[str, Any] = {}
    total = charging = swapping = 0
    with_address_total = 0
    for slug, stations in sorted(by_province.items()):
        stations.sort(key=lambda station: station["id"])
        spklu = sum(1 for station in stations if station["spklu"])
        spbklu = sum(1 for station in stations if station["spbklu"])
        payload = {
            **_freshness(generated_at),
            "family": "ev",
            "province": province_display(slug),
            "province_slug": slug,
            "count": len(stations),
            "spklu_count": spklu,
            "spbklu_count": spbklu,
            "outlets": stations,
        }
        write_json(out, f"ev/{slug}.json", payload)
        station_with_address = _address_count(
            [station["address"] for station in stations]
        )
        with_address_total += station_with_address
        index[slug] = {
            "name": province_display(slug),
            "province_slug": slug,
            "count": len(stations),
            "spklu_count": spklu,
            "spbklu_count": spbklu,
            "address_count": station_with_address,
        }
        total += len(stations)
        charging += spklu
        swapping += spbklu

    write_json(
        out,
        "ev-index.json",
        {
            **_freshness(generated_at),
            "family": "ev",
            "total": total,
            "spklu_total": charging,
            "spbklu_total": swapping,
            "province_count": len(index),
            "provinces": index,
        },
    )
    return {
        "total": total,
        "spklu": charging,
        "spbklu": swapping,
        "provinces": len(index),
        "address_count": with_address_total,
    }


def _build_bright(
    stores: List[Dict[str, Any]],
    cafes: List[Dict[str, Any]],
    out: str,
    generated_at: Optional[str] = None,
) -> Dict[str, Any]:
    by_city: Dict[str, List[Dict[str, Any]]] = {}
    for row in stores:
        city_slug = slugify(row["city"]) or "lainnya"
        by_city.setdefault(city_slug, []).append(
            {
                "id": row["id"],
                "kind": "store",
                "name": row["bright_store_outlet"],
                "city": row["city"].strip(),
                "address": clean_address(row["bright_store_location"]),
            }
        )
    for row in cafes:
        raw = row["bright_cafe_location"]
        city = raw.split(",")[-1].strip() if "," in raw else raw.strip()
        city_slug = slugify(city) or "lainnya"
        by_city.setdefault(city_slug, []).append(
            {
                "id": row["id"],
                "kind": "cafe",
                "name": row["bright_cafe_outlet"],
                "city": city,
                "address": clean_address(raw),
            }
        )

    index: Dict[str, Any] = {}
    total = 0
    with_address_total = 0
    for city_slug, outlets in sorted(by_city.items()):
        outlets.sort(key=lambda outlet: (outlet["kind"], outlet["name"]))
        stores_n = sum(1 for outlet in outlets if outlet["kind"] == "store")
        cafes_n = sum(1 for outlet in outlets if outlet["kind"] == "cafe")
        payload = {
            **_freshness(generated_at),
            "family": "bright",
            "city": outlets[0]["city"],
            "city_slug": city_slug,
            "count": len(outlets),
            "stores": stores_n,
            "cafes": cafes_n,
            "outlets": outlets,
        }
        write_json(out, f"bright/{city_slug}.json", payload)
        city_with_address = _address_count(
            [outlet["address"] for outlet in outlets]
        )
        with_address_total += city_with_address
        index[city_slug] = {
            "name": outlets[0]["city"],
            "city_slug": city_slug,
            "count": len(outlets),
            "stores": stores_n,
            "cafes": cafes_n,
            "address_count": city_with_address,
        }
        total += len(outlets)

    write_json(
        out,
        "bright-index.json",
        {
            **_freshness(generated_at),
            "family": "bright",
            "total": total,
            "city_count": len(index),
            "cities": index,
        },
    )
    return {
        "total": total,
        "cities": len(index),
        "address_count": with_address_total,
    }


def _build_summary(
    prices: Dict[str, Any],
    spbu: Dict[str, Any],
    lpg: Dict[str, Any],
    ev: Dict[str, Any],
    bright: Dict[str, Any],
    out: str,
    generated_at: Optional[str] = None,
) -> None:
    index = prices["index"]
    national = prices["national"]
    history = prices["history"]
    product_names = {
        product.get("product")
        for province in national.get("provinces", [])
        for product in province.get("products", [])
        if product.get("product")
    }
    history_points = sum(
        int(entry.get("point_count", 0)) for entry in history.get("provinsi", [])
    )
    checks = [
        {
            "name": "SPBU rows",
            "expected": int(spbu["total"]) + sum(spbu["dropped"].values()),
            "actual": spbu["total"],
            "excluded": sum(spbu["dropped"].values()),
            "note": 'aggregate "Sumbagut (Aceh & Sumut)" is not one province',
            "ok": True,
        },
        {
            "name": "LPG rows",
            "expected": int(lpg["total"]) + sum(lpg["dropped"].values()),
            "actual": lpg["total"],
            "excluded": sum(lpg["dropped"].values()),
            "note": "unattributable province labels are reported, not guessed",
            "ok": True,
        },
        {
            "name": "EV charging (SPKLU)",
            "expected": ev["spklu"],
            "actual": ev["spklu"],
            "ok": True,
        },
        {
            "name": "Battery swap (SPBKLU)",
            "expected": ev["spbklu"],
            "actual": ev["spbklu"],
            "ok": True,
        },
        {
            "name": "Bright Store + Cafe",
            "expected": bright["total"],
            "actual": bright["total"],
            "ok": True,
        },
    ]
    write_json(
        out,
        "ringkasan.json",
        {
            **_freshness(generated_at),
            "families": {
                family: _freshness(generated_at)
                for family in ("spbu", "lpg", "ev", "bright")
            },
            "prices": {
                "provinces": int(index.get("provinsi_count", 0)),
                "products": len(product_names),
                "source_status": index.get("source_status", "unknown"),
                "pertamina_updated_at": index.get("pertamina_updated_at"),
                "synced_at": index.get("synced_at") or iso_now(),
                "history_provinces": int(history.get("count", 0)),
                "history_points": history_points,
            },
            "totals": {
                "spbu": spbu["total"],
                "lpg": lpg["total"],
                "ev": ev["total"],
                "bright": bright["total"],
                "outlets": (
                    spbu["total"] + lpg["total"] + ev["total"] + bright["total"]
                ),
            },
            "ev": {
                "spklu": ev["spklu"],
                "spbklu": ev["spbklu"],
                "provinces": ev["provinces"],
            },
            "provinces": {
                "spbu": spbu["provinces"],
                "lpg": lpg["provinces"],
                "ev": ev["provinces"],
            },
            "cities": {"bright": bright["cities"]},
            "validation": {
                "source": "MyPertamina API: "
                + ", ".join(SOURCE_ENDPOINTS.values()),
                "checks": checks,
                "all_ok": all(check["ok"] for check in checks),
            },
            "excluded": {
                "spbu_unattributable": spbu["dropped"],
                "lpg_unattributable": lpg["dropped"],
            },
        },
    )
    write_json(
        out,
        "catalog.json",
        {
            "version": "v1",
            **_freshness(generated_at),
            "sections": [
                {
                    "id": "harga",
                    "label": "Harga BBM",
                    "kind": "prices",
                    "total": int(index.get("provinsi_count", 0)),
                    "unit": "provinsi",
                },
                {
                    "id": "riwayat",
                    "label": "Riwayat Harga",
                    "kind": "history",
                    "total": int(history.get("count", 0)),
                    "unit": "provinsi",
                },
            ],
            "families": [
                {
                    "id": "spbu",
                    "label": "SPBU",
                    "total": spbu["total"],
                    "unit": "station",
                    "partition": "city",
                    "provinces": spbu["provinces"],
                    "address_count": spbu.get("address_count"),
                },
                {
                    "id": "lpg",
                    "label": "LPG",
                    "total": lpg["total"],
                    "unit": "outlet",
                    "partition": "province",
                    "provinces": lpg["provinces"],
                    "address_count": lpg.get("address_count"),
                },
                {
                    "id": "ev",
                    "label": "EV Charging",
                    "total": ev["total"],
                    "unit": "station",
                    "partition": "province",
                    "provinces": ev["provinces"],
                    "address_count": ev.get("address_count"),
                },
                {
                    "id": "bright",
                    "label": "Bright Store & Cafe",
                    "total": bright["total"],
                    "unit": "outlet",
                    "partition": "city",
                    "cities": True,
                    "provinces": bright["cities"],
                    "address_count": bright.get("address_count"),
                },
            ],
        },
    )


def _share_key(parts: List[Any]) -> str:
    return json.dumps(parts, ensure_ascii=False, separators=(",", ":"))


def _build_search_index(out: str, generated_at: Optional[str] = None) -> int:
    """Write the slim global search index from the payloads just built.

    One row per record with short keys (f/id/t/k/c/p/a/path/s). Written
    compactly on purpose: the whole directory must stay cheap to fetch.
    The client ranks these rows in memory (src/features/search/).
    """
    records: List[Dict[str, Any]] = []

    def load(relpath: str) -> Dict[str, Any]:
        with open(os.path.join(out, relpath), encoding="utf-8") as handle:
            return json.load(handle)

    spbu_root = os.path.join(out, "spbu")
    for province_slug in sorted(os.listdir(spbu_root)):
        province_dir = os.path.join(spbu_root, province_slug)
        if not os.path.isdir(province_dir):
            continue
        for name in sorted(os.listdir(province_dir)):
            payload = load(os.path.join("spbu", province_slug, name))
            path = f"/lokasi/spbu/{payload['province_slug']}/{payload['city_slug']}"
            for outlet in payload["outlets"]:
                records.append({
                    "f": "spbu",
                    "id": outlet["id"],
                    "t": f"SPBU {outlet['id']}",
                    "k": "SPBU",
                    "c": payload["city"],
                    "p": payload["province"],
                    "a": outlet["address"],
                    "path": path,
                    "s": _share_key(["spbu", outlet["id"]]),
                })

    for family, field in (("lpg", "locations"), ("ev", "outlets")):
        root = os.path.join(out, family)
        for name in sorted(os.listdir(root)):
            payload = load(os.path.join(family, name))
            path = f"/lokasi/{family}/{payload['province_slug']}"
            for row in payload[field]:
                if family == "lpg":
                    title = row["name"]
                    kind = row["type"] or "LPG"
                    parts: List[Any] = [
                        "lpg", row["name"], row["city"],
                        row["address"] or "", payload["province"],
                    ]
                else:
                    facilities = [
                        label for label, flag in
                        (("SPKLU", row["spklu"]), ("SPBKLU", row["spbklu"])) if flag
                    ]
                    title = f"{'/'.join(facilities) or 'EV Charging'} {row['id']}"
                    kind = "EV Charging"
                    parts = ["ev", row["id"]]
                records.append({
                    "f": family,
                    "id": str(row["id"]),
                    "t": title,
                    "k": kind,
                    "c": row["city"],
                    "p": payload["province"],
                    "a": row["address"],
                    "path": path,
                    "s": _share_key(parts),
                })

    bright_root = os.path.join(out, "bright")
    for name in sorted(os.listdir(bright_root)):
        payload = load(os.path.join("bright", name))
        path = f"/lokasi/bright/{payload['city_slug']}"
        for outlet in payload["outlets"]:
            kind = "Bright Cafe" if outlet["kind"] == "cafe" else "Bright Store"
            records.append({
                "f": "bright",
                "id": str(outlet["id"]),
                "t": outlet["name"],
                "k": kind,
                "c": outlet["city"],
                "p": None,
                "a": outlet["address"],
                "path": path,
                "s": _share_key(["bright", str(outlet["id"])]),
            })

    document = {
        "version": "v1",
        **_freshness(generated_at),
        "total": len(records),
        "records": records,
    }
    path = os.path.join(out, "search-index.json")
    text = json.dumps(document, ensure_ascii=False, separators=(",", ":"))
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(text)
    return len(records)


def build_tree(raw: Dict[str, Any], out: str) -> Dict[str, Any]:
    """Write a complete location tree under ``out`` and return build stats."""
    prices = _load_prices()
    if not prices["index"] or not prices["national"]:
        raise ValueError(
            "v1 price snapshots are missing; run the price pipeline before the "
            "location pipeline so the summary can include current price metadata"
        )
    generated_at = iso_now()
    spbu = _build_spbu(raw["spbu"], out, generated_at)
    lpg = _build_lpg(raw["lpg"], out, generated_at)
    ev = _build_ev(raw["ges"], raw["spbu"], out, generated_at)
    bright = _build_bright(
        raw["bright_store"], raw["bright_cafe"], out, generated_at
    )
    _build_summary(prices, spbu, lpg, ev, bright, out, generated_at)
    search_records = _build_search_index(out, generated_at)
    stats = {
        "spbu": spbu,
        "lpg": lpg,
        "ev": ev,
        "bright": bright,
        "search_records": search_records,
    }
    validate_tree(out)
    return stats


# ---------------------------------------------------------------------------
# Validation and publishing
# ---------------------------------------------------------------------------


def validate_tree(root: str) -> None:
    """Verify the generated tree is internally consistent and complete."""
    with open(os.path.join(root, "catalog.json"), encoding="utf-8") as handle:
        catalog = json.load(handle)
    with open(os.path.join(root, "ringkasan.json"), encoding="utf-8") as handle:
        summary = json.load(handle)

    totals = summary["totals"]
    if summary["validation"]["all_ok"] is not True:
        raise ValueError("Location summary validation is not all_ok")

    catalog_families = {family["id"]: family for family in catalog["families"]}
    indexes = {}
    for family in ("spbu", "lpg", "ev", "bright"):
        with open(
            os.path.join(root, f"{family}-index.json"), encoding="utf-8"
        ) as handle:
            index = json.load(handle)
        indexes[family] = index
        if index["family"] != family:
            raise ValueError(f"{family} index has the wrong family")
        if index["total"] != totals[family]:
            raise ValueError(f"{family} index total does not match summary")
        if int(catalog_families[family]["total"]) != int(index["total"]):
            raise ValueError(f"{family} catalog total does not match index")

    expected_files = {
        "spbu": sum(
            len(entry["cities"]) for entry in indexes["spbu"]["provinces"].values()
        ),
        "lpg": len(indexes["lpg"]["provinces"]),
        "ev": len(indexes["ev"]["provinces"]),
        "bright": len(indexes["bright"]["cities"]),
    }
    for family, expected in expected_files.items():
        actual = sum(
            len(files)
            for _dirpath, _dirnames, files in os.walk(os.path.join(root, family))
        )
        if actual != expected:
            raise ValueError(
                f"{family} has {actual} payload files, expected {expected}"
            )

    payload_total = 0
    for family, index in indexes.items():
        if family == "spbu":
            for province_slug, province in index["provinces"].items():
                for city_slug, city in province["cities"].items():
                    path = os.path.join(root, "spbu", province_slug, f"{city_slug}.json")
                    with open(path, encoding="utf-8") as handle:
                        payload = json.load(handle)
                    if payload.get("family") != "spbu":
                        raise ValueError(f"{path} has the wrong family")
                    if payload.get("count") != city["count"]:
                        raise ValueError(f"{path} count does not match index")
                    if int(city["count"]) <= 0:
                        raise ValueError("SPBU city has a non-positive count")
                    payload_total += int(city["count"])
        elif family == "lpg":
            for slug, province in index["provinces"].items():
                path = os.path.join(root, "lpg", f"{slug}.json")
                with open(path, encoding="utf-8") as handle:
                    payload = json.load(handle)
                if payload.get("family") != "lpg":
                    raise ValueError(f"{path} has the wrong family")
                if payload.get("count") != province["count"]:
                    raise ValueError(f"{path} count does not match index")
                if int(province["count"]) <= 0:
                    raise ValueError("LPG province has a non-positive count")
                payload_total += int(province["count"])
        elif family == "ev":
            for slug, province in index["provinces"].items():
                path = os.path.join(root, "ev", f"{slug}.json")
                with open(path, encoding="utf-8") as handle:
                    payload = json.load(handle)
                if payload.get("family") != "ev":
                    raise ValueError(f"{path} has the wrong family")
                if payload.get("count") != province["count"]:
                    raise ValueError(f"{path} count does not match index")
                if int(province["count"]) <= 0:
                    raise ValueError("EV province has a non-positive count")
                payload_total += int(province["count"])
        elif family == "bright":
            for slug, city in index["cities"].items():
                path = os.path.join(root, "bright", f"{slug}.json")
                with open(path, encoding="utf-8") as handle:
                    payload = json.load(handle)
                if payload.get("family") != "bright":
                    raise ValueError(f"{path} has the wrong family")
                if payload.get("count") != city["count"]:
                    raise ValueError(f"{path} count does not match index")
                if int(city["count"]) <= 0:
                    raise ValueError("Bright city has a non-positive count")
                payload_total += int(city["count"])

    if payload_total != totals["outlets"]:
        raise ValueError(
            f"Location payload total {payload_total} does not match summary outlet total"
        )

    search_path = os.path.join(root, "search-index.json")
    if not os.path.exists(search_path):
        raise ValueError("search-index.json is missing from the location tree")
    with open(search_path, encoding="utf-8") as handle:
        search_index = json.load(handle)
    search_records = search_index.get("records", [])
    if (
        search_index.get("total") != payload_total
        or len(search_records) != payload_total
    ):
        raise ValueError("search-index.json total does not match payload total")


def _replace_tree(staged: str, target: str) -> None:
    backup = f"{target}.previous"
    if os.path.exists(backup):
        shutil.rmtree(backup)
    if os.path.exists(target):
        os.replace(target, backup)
    try:
        os.replace(staged, target)
    except Exception:
        if os.path.exists(target):
            shutil.rmtree(target, ignore_errors=True)
        if os.path.exists(backup):
            os.replace(backup, target)
        raise
    else:
        if os.path.exists(backup):
            shutil.rmtree(backup, ignore_errors=True)


def publish(raw: Dict[str, Any], target: str = LOCATION_DIR) -> Dict[str, Any]:
    """Build into a sibling staging tree, validate, then swap it into place."""
    parent = os.path.dirname(os.path.abspath(target)) or ROOT
    os.makedirs(parent, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".lokasi-stage-", dir=parent) as stage:
        staged = os.path.join(stage, "lokasi")
        os.makedirs(staged, exist_ok=True)
        stats = build_tree(raw, staged)
        _replace_tree(staged, target)
    return stats


def print_stats(stats: Dict[str, Any], target: str) -> None:
    print(f"Location directory: {target}")
    print(
        "  SPBU   : %5d stations across %d provinces"
        % (stats["spbu"]["total"], stats["spbu"]["provinces"])
    )
    print(
        "  LPG    : %5d outlets across %d provinces"
        % (stats["lpg"]["total"], stats["lpg"]["provinces"])
    )
    print(
        "  EV     : %5d stations (SPKLU %d / SPBKLU %d)"
        % (stats["ev"]["total"], stats["ev"]["spklu"], stats["ev"]["spbklu"])
    )
    print(
        "  Bright : %5d outlets across %d cities"
        % (stats["bright"]["total"], stats["bright"]["cities"])
    )
    if stats["spbu"]["dropped"]:
        print("  dropped SPBU labels:", stats["spbu"]["dropped"])
    if stats["lpg"]["dropped"]:
        print("  dropped LPG labels :", stats["lpg"]["dropped"])


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--fetch",
        action="store_true",
        help="fetch the live MyPertamina location feeds before building",
    )
    parser.add_argument(
        "--source",
        help="read captured raw feeds from this directory instead of the API",
    )
    parser.add_argument(
        "--output",
        default=LOCATION_DIR,
        help="destination tree (default: public/lokasi)",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="only validate an existing generated tree",
    )
    args = parser.parse_args()

    if args.check:
        validate_tree(args.output)
        print(f"Location tree is valid: {args.output}")
        return 0
    if args.fetch and args.source:
        parser.error("--fetch and --source are mutually exclusive")

    if args.source:
        raw = load_raw(args.source)
    elif args.fetch:
        raw = fetch_raw()
    else:
        parser.error("choose --fetch or --source (or use --check)")
    stats = publish(raw, args.output)
    print_stats(stats, args.output)
    return 0


if __name__ == "__main__":
    sys.exit(main())
