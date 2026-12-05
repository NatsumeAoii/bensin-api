"""Tests for the atomic publish/swap step of ``publish_outputs``.

Covers the cross-device regression: when the staging tree and the published
``v1/`` live on different filesystems, ``os.replace`` raises ``OSError`` with
errno 18 (``EXDEV``). The pipeline must not abort or leave a half-published
tree in that case.
"""
import errno
import json
import os

import pytest

import pipeline.fetch_normalize as fn


def _write(path, text):
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write(text)


def _make_staged(root, name='staged.json', text='new'):
    staged = os.path.join(root, 'v1')
    os.makedirs(staged, exist_ok=True)
    _write(os.path.join(staged, name), text)
    return staged


def test_replace_tree_same_device_swaps_contents(tmp_path):
    out = tmp_path / 'v1'
    out.mkdir()
    _write(str(out / 'old.json'), 'old')

    stage = tmp_path / 'stage'
    stage.mkdir()
    staged = _make_staged(str(stage))

    fn._replace_tree(staged, str(out))

    assert not (out / 'old.json').exists()
    assert (out / 'staged.json').read_text(encoding='utf-8') == 'new'
    assert not os.path.exists(f'{out}.previous')


def test_replace_tree_falls_back_when_staging_is_on_another_device(tmp_path, monkeypatch):
    """A staged->out rename that raises EXDEV must copy instead of failing."""
    out = tmp_path / 'v1'
    out.mkdir()
    _write(str(out / 'old.json'), 'old')

    stage = tmp_path / 'stage'
    stage.mkdir()
    staged = _make_staged(str(stage))

    real_replace = os.replace

    def fake_replace(source, destination):
        if os.path.abspath(source) == os.path.abspath(staged):
            raise OSError(errno.EXDEV, 'Invalid cross-device link')
        return real_replace(source, destination)

    monkeypatch.setattr(os, 'replace', fake_replace)

    fn._replace_tree(staged, str(out))

    assert not (out / 'old.json').exists()
    assert (out / 'staged.json').read_text(encoding='utf-8') == 'new'
    assert not os.path.exists(f'{out}.previous')


def test_replace_tree_restores_previous_tree_when_copy_fails(tmp_path, monkeypatch):
    """If the cross-device copy fails, the previous tree is put back."""
    out = tmp_path / 'v1'
    out.mkdir()
    _write(str(out / 'old.json'), 'old')

    stage = tmp_path / 'stage'
    stage.mkdir()
    staged = _make_staged(str(stage))

    real_replace = os.replace

    def fake_replace(source, destination):
        if os.path.abspath(source) == os.path.abspath(staged):
            raise OSError(errno.EXDEV, 'Invalid cross-device link')
        return real_replace(source, destination)

    def broken_copytree(*args, **kwargs):
        raise OSError('disk full')

    monkeypatch.setattr(os, 'replace', fake_replace)
    monkeypatch.setattr(fn.shutil, 'copytree', broken_copytree)

    with pytest.raises(OSError):
        fn._replace_tree(staged, str(out))

    # Previous published tree is restored intact.
    assert (out / 'old.json').read_text(encoding='utf-8') == 'old'


def test_replace_tree_propagates_unexpected_errors_and_restores(tmp_path, monkeypatch):
    """A non-EXDEV rename failure must surface, with the old tree restored."""
    out = tmp_path / 'v1'
    out.mkdir()
    _write(str(out / 'old.json'), 'old')

    stage = tmp_path / 'stage'
    stage.mkdir()
    staged = _make_staged(str(stage))

    real_replace = os.replace

    def fake_replace(source, destination):
        if os.path.abspath(source) == os.path.abspath(staged):
            raise OSError(errno.EACCES, 'permission denied')
        return real_replace(source, destination)

    monkeypatch.setattr(os, 'replace', fake_replace)

    with pytest.raises(OSError) as excinfo:
        fn._replace_tree(staged, str(out))

    assert excinfo.value.errno == errno.EACCES
    assert (out / 'old.json').read_text(encoding='utf-8') == 'old'


def test_publish_outputs_rejects_partial_province_feed(tmp_path, monkeypatch):
    """M2: publishing must stop before staging when a province disappears."""
    out = tmp_path / 'v1'
    out.mkdir()
    _write(str(out / 'index.json'), json.dumps({
        'provinsi': {
            'aceh': {'slug': 'aceh'},
            'bali': {'slug': 'bali'},
        }
    }))
    monkeypatch.setattr(fn, 'OUT_DIR', str(out))
    monkeypatch.setattr(fn, 'ROOT', str(tmp_path))

    with pytest.raises(ValueError, match='missing previously published provinces'):
        fn.publish_outputs(
            [{'province': 'Prov. Aceh', 'list_price': [
                {'product': 'PERTAMAX', 'price': '12600'}
            ]}],
            'fresh',
            None,
            None,
            None,
        )


def test_publish_outputs_stages_next_to_destination(tmp_path, monkeypatch):
    """Staging must sit beside OUT_DIR so the final rename stays same-device."""
    out = tmp_path / 'v1'
    monkeypatch.setattr(fn, 'OUT_DIR', str(out))
    monkeypatch.setattr(fn, 'ROOT', str(tmp_path))

    observed = {}

    def fake_temporary_directory(prefix=None, dir=None):
        observed['dir'] = dir

        class _Ctx:
            def __enter__(self_inner):
                path = tmp_path / 'stage'
                path.mkdir(exist_ok=True)
                return str(path)

            def __exit__(self_inner, *exc):
                return False

        return _Ctx()

    monkeypatch.setattr(fn.tempfile, 'TemporaryDirectory', fake_temporary_directory)
    monkeypatch.setattr(fn, 'generate_outputs', lambda *a, **k: [])
    monkeypatch.setattr('pipeline.history.update_history', lambda *a, **k: 0)
    monkeypatch.setattr('pipeline.generated_tree_check.validate_generated_tree', lambda *a, **k: None)
    monkeypatch.setattr(fn, '_replace_tree', lambda staged, dest: None)

    fn.publish_outputs([], 'fresh', None, None, None)

    assert observed['dir'] == str(tmp_path)
