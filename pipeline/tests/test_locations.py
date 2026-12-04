import json

import pytest

from pipeline import locations


def test_province_aliases_and_unattributable_labels():
    assert locations.province_slug("Nanggroe Aceh Darussalam (NAD)") == "aceh"
    assert locations.province_slug("Sumatra Utara") == "sumatera-utara"
    assert locations.province_slug("Sumbagut (Aceh & Sumut)") is None
    assert locations.province_display("di-yogyakarta") == "DI Yogyakarta"


def test_clean_address_treats_placeholders_as_missing():
    assert locations.clean_address("  Jl. Merdeka 1 ") == "Jl. Merdeka 1"
    assert locations.clean_address(" - ") is None
    assert locations.clean_address("N/A") is None
    assert locations.clean_address(None) is None


def _raw():
    return {
        "channel": {
            "spbu_total": 1,
            "spbu_ges_total": 1,
            "bright_store_total": 1,
            "bright_cafe_total": 1,
        },
        "statistics": {"spklu_pertamina": "1", "spbklu_pertamina": "0"},
        "lpg_stats": {"Agen": 0, "Outlet": 1},
        "spbu": [
            {
                "no": "14236100",
                "city": "Aceh Barat (Kabupaten)",
                "address": "Jl. Manek Ro",
                "province": "Nanggroe Aceh Darussalam (NAD)",
                "order_seq": 2,
            }
        ],
        "ges": [
            {
                "no_spbu": "14236100",
                "city": "Aceh Barat (Kabupaten)",
                "province": "Nanggroe Aceh Darussalam (NAD)",
                "isSPKLU": 1,
                "isSPBKLU": 0,
                "brand_spklu": "Pertamina",
                "brand_spbklu": None,
            }
        ],
        "lpg": [
            {
                "id": "lpg-1",
                "name": "Outlet LPG",
                "city": "Aceh Barat",
                "province": "Nanggroe Aceh Darussalam (NAD)",
                "address": "Jl. LPG",
                "typeId": "type-1",
                "typeName": "Outlet",
            }
        ],
        "bright_store": [
            {
                "id": 1,
                "location_number_spbu": "SPBU 1",
                "bright_store_outlet": "BRIGHT STORE",
                "bright_store_location": "Jl. Bright",
                "city": "JAKARTA PUSAT",
            }
        ],
        "bright_cafe": [
            {
                "id": 1,
                "bright_cafe_outlet": "BRIGHT CAFE",
                "bright_cafe_location": "SPBU COCO, JAKARTA PUSAT",
            }
        ],
    }


def _prices():
    return {
        "index": {
            "provinsi_count": 1,
            "provinsi": {"aceh": {"name": "Prov. Aceh"}},
            "source_status": "fresh",
            "pertamina_updated_at": "2026-09-02T00:00:00.000Z",
            "synced_at": "2026-12-04T00:00:00.000Z",
        },
        "national": {
            "provinces": [{"products": [{"product": "PERTAMAX"}]}]
        },
        "history": {
            "count": 1,
            "provinsi": [{"slug": "aceh", "point_count": 1}],
        },
    }


def test_build_tree_writes_a_consistent_directory(tmp_path, monkeypatch):
    monkeypatch.setattr(locations, "_load_prices", _prices)
    stats = locations.build_tree(_raw(), str(tmp_path))

    assert stats["spbu"]["total"] == 1
    assert stats["lpg"]["total"] == 1
    assert stats["ev"]["total"] == 1
    assert stats["bright"]["total"] == 2
    locations.validate_tree(str(tmp_path))

    catalog = json.loads((tmp_path / "catalog.json").read_text(encoding="utf-8"))
    summary = json.loads((tmp_path / "ringkasan.json").read_text(encoding="utf-8"))
    assert catalog["version"] == "v1"
    assert summary["totals"]["outlets"] == 5
    assert summary["prices"]["products"] == 1
    assert summary["validation"]["all_ok"] is True
    assert (tmp_path / "bright" / "jakarta-pusat.json").exists()


def test_summary_names_each_upstream_feed(tmp_path, monkeypatch):
    monkeypatch.setattr(locations, "_load_prices", _prices)
    locations.build_tree(_raw(), str(tmp_path))
    summary = json.loads((tmp_path / "ringkasan.json").read_text(encoding="utf-8"))
    source = summary["validation"]["source"]
    for endpoint in (
        "/channel",
        "/spbu",
        "/spbu/ges",
        "/spbu/statistics",
        "/lpg-locations",
        "/lpg-locations/stats",
        "/bright-store",
        "/bright-cafe",
    ):
        assert endpoint in source


def test_validate_raw_rejects_a_truncated_feed():
    raw = _raw()
    raw["spbu"] = []
    with pytest.raises(ValueError, match="SPBU rows"):
        locations.validate_raw(raw, minimum_rows={})


def test_validate_raw_rejects_an_empty_success_feed():
    raw = _raw()
    raw["channel"] = {
        "spbu_total": 0,
        "spbu_ges_total": 0,
        "bright_store_total": 0,
        "bright_cafe_total": 0,
    }
    raw["statistics"] = {"spklu_pertamina": "0", "spbklu_pertamina": "0"}
    raw["lpg_stats"] = {}
    for key in ("spbu", "ges", "lpg", "bright_store", "bright_cafe"):
        raw[key] = []
    with pytest.raises(ValueError, match="below the 3000 minimum"):
        locations.validate_raw(raw)


def test_build_tree_requires_the_price_snapshots(tmp_path, monkeypatch):
    monkeypatch.setattr(
        locations,
        "_load_prices",
        lambda: {"index": {}, "national": {}, "history": {}},
    )
    with pytest.raises(ValueError, match="price snapshots are missing"):
        locations.build_tree(_raw(), str(tmp_path))


def test_publish_keeps_the_previous_tree_when_the_build_fails(tmp_path, monkeypatch):
    target = tmp_path / "lokasi"
    target.mkdir()
    (target / "keep.txt").write_text("keep", encoding="utf-8")

    def fail(_raw, _out):
        raise ValueError("build failed")

    monkeypatch.setattr(locations, "build_tree", fail)
    with pytest.raises(ValueError, match="build failed"):
        locations.publish(_raw(), str(target))

    assert (target / "keep.txt").read_text(encoding="utf-8") == "keep"

class _ForbiddenResponse:
    status_code = 403

    def raise_for_status(self):
        raise AssertionError("403 should be handled before raise_for_status")


class _ForbiddenClient:
    def __init__(self):
        self.calls = 0

    def get(self, path, params=None):
        self.calls += 1
        return _ForbiddenResponse()


def test_get_json_reports_the_indonesia_only_geo_block_without_retrying():
    client = _ForbiddenClient()
    with pytest.raises(PermissionError, match="only allows Indonesian IPs"):
        locations._get_json(client, "/channel")
    assert client.calls == 1
