"""Small API helper for the local SK (Nộp sáng kiến) test run. Local BE only."""
import json, os, sys, datetime as dt
import requests

sys.stdout.reconfigure(encoding="utf-8")
BE = "http://localhost:8080"
PW = os.environ.get("SK_TEST_PASSWORD", "SkTest@2026")  # mật khẩu chung của tài khoản *.test trên DB local
_tokens = {}


def token(pid):
    if pid not in _tokens:
        r = requests.post(BE + "/auth/token", json={"personalId": pid, "password": PW}, timeout=60)
        r.raise_for_status()
        _tokens[pid] = r.json()["result"]["token"]
    return _tokens[pid]


def call(pid, method, path, body=None, ok=True, **kw):
    r = requests.request(method, BE + path, json=body, headers={"Authorization": "Bearer " + token(pid)}, timeout=120, **kw)
    try:
        data = r.json()
    except Exception:
        data = {"raw": r.text[:300]}
    if ok and r.status_code >= 400:
        raise RuntimeError(f"HTTP {r.status_code} {method} {path}: {json.dumps(data, ensure_ascii=False)[:600]}")
    data["_status"] = r.status_code
    return data


def day(offset):
    return (dt.date.today() + dt.timedelta(days=offset)).isoformat() + "T00:00:00.000Z"
