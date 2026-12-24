"""Download run-local, checksum-pinned dependencies for native/check.sh."""
import base64
import hashlib
import io
import os
from pathlib import Path
import tarfile
from urllib.request import Request, urlopen


CACHE = Path(os.environ["FORKLIFT_LAB"]).resolve()
CACHE.mkdir(parents=True, exist_ok=True)


def fetch(url, digest, *, archive=False, select=None, span=None):
    # Gitiles generates fresh tar timestamps. Verify the ordered file names
    # and contents that we use, independent of the archive's timestamps.
    path = CACHE / digest
    if path.is_file():
        data = path.read_bytes()
    else:
        request = Request(url)
        if span:
            start, length = span
            request.add_header("Range", f"bytes={start}-{start + length - 1}")
        print(f"Fetching {url} {request.get_header('Range', '')}", flush=True)
        with urlopen(request, timeout=90) as response:
            if span and response.status != 206:
                raise RuntimeError(f"HTTP range support required for {url}. Set ANDROID_JAR to use local resources.")
            data = response.read()
        if url.endswith("?format=TEXT"):
            data = base64.b64decode(data)
    payload = data
    if archive:
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as bundle:
            payload = {entry.name: bundle.extractfile(entry).read() for entry in bundle
                       if entry.isfile() and select(entry.name)}
        checked = b"".join(name.encode() + b"\0" + hashlib.sha256(payload[name]).digest()
                           for name in sorted(payload))
    else:
        checked = data
    if hashlib.sha256(checked).hexdigest() != digest:
        raise ValueError(f"Checksum mismatch for {url}. Check the source and cache file {path}.")
    if not path.exists():
        path.write_bytes(data)
    return payload
