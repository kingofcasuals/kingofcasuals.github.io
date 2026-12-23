"""Make a disposable HTTP preview with two inert, non-deployed popup controls."""
from pathlib import Path
import shutil
import sys

def prepare(source, destination):
    source=Path(source).resolve()
    destination=Path(destination).resolve()
    if not source.is_dir() or destination.exists() or destination.is_relative_to(source) or source.is_relative_to(destination):
        raise ValueError("Use an existing artifact and a new, separate preview directory")
    size=(source/'index.html').stat().st_size
    start=b'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Native fragment control</title></head><body><a href="#native-target">Open native fragment control</a><h1 id="native-target">Native fragment control</h1>'
    end=b'</body></html>'
    small=start+end
    if size<len(small)+7:
        raise ValueError("Guide is smaller than the inert control")
    large=start+b'<!--'+b'x'*(size-len(small)-7)+b'-->'+end
    assert len(large)==size
    names=('__fixture_native_small__.html','__fixture_guide_size_control__.html')
    if any((source/name).exists() for name in names):
        raise ValueError("Test-only paths unexpectedly exist in the source artifact")
    shutil.copytree(source,destination)
    for name,data in zip(names,(small,large)):
        (destination/name).write_bytes(data)
    print(f"Same-server popup control sizes: {len(small)} and {len(large)}; guide: {size} bytes")
if __name__=='__main__':
    if len(sys.argv)!=3:
        raise SystemExit("Usage: prepare_native_popup_preview.py ARTIFACT NEW_TEST_PREVIEW")
    prepare(*sys.argv[1:])
