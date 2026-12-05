#!/usr/bin/env python3
"""Fail when the sync workflow changed files outside generated paths.

``git status --porcelain -z`` is NUL-delimited, so paths containing spaces and
rename records are parsed without the ambiguity of the old ``awk '{print $2}'``
pipeline. Both sides of a rename are checked: removing a non-generated tracked
file through a rename is still an unexpected change.
"""
from __future__ import annotations

import subprocess
import sys
from typing import Iterable, List

ALLOWED_FILES = {"price.json"}
ALLOWED_PREFIXES = ("v1/", "public/lokasi/")


def is_allowed(path: str) -> bool:
    normalized = path.replace("\\", "/")
    if normalized in ALLOWED_FILES:
        return True
    return any(normalized.startswith(prefix) for prefix in ALLOWED_PREFIXES)


def iter_changed_paths(porcelain_z: bytes) -> Iterable[str]:
    """Yield every path in a ``git status --porcelain -z`` stream.

    Rename and copy records are followed by the original path as a second
    NUL-delimited field; both are yielded so the caller can validate them.
    """
    fields = porcelain_z.split(b"\0")
    index = 0
    while index < len(fields):
        entry = fields[index]
        index += 1
        if not entry:
            continue
        text = entry.decode("utf-8", "surrogateescape")
        if len(text) < 4:
            continue
        status = text[:2]
        yield text[3:]
        if ("R" in status or "C" in status) and index < len(fields):
            original = fields[index]
            index += 1
            if original:
                yield original.decode("utf-8", "surrogateescape")


def unexpected_paths(porcelain_z: bytes) -> List[str]:
    return sorted({path for path in iter_changed_paths(porcelain_z) if not is_allowed(path)})


def main() -> int:
    data = subprocess.check_output(["git", "status", "--porcelain", "-z"])
    unexpected = unexpected_paths(data)
    if unexpected:
        print("Unexpected files changed:")
        for path in unexpected:
            print(path)
        return 1
    print("Only generated paths changed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
