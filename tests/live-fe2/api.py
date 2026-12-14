"""Gọi API fe2 trực tiếp (dữ liệu hàng loạt, ca lỗi) — ít băng thông hơn giao diện."""
import json, os, urllib.request
B = 'https://api.rushcord.click'
PW = os.environ["LIVE_TEST_PASSWORD"]  # đặt biến môi trường, không ghi mật khẩu vào repo
_tok = {}
def req(p, body=None, who='admin', method=None, raw=False, files=None):
    if who not in _tok and who is not None:
        _tok[who] = req('/auth/token', {'personalId': who, 'password': PW}, who=None)['result']['token']
    h = {'User-Agent': 'curl/8.0'}
    data = None
    if files is not None:
        bnd = 'xXbnd7'; parts = []
        for k, v in files.items():
            if isinstance(v, tuple):
                name, content, ctype = v
                parts.append(f'--{bnd}\r\nContent-Disposition: form-data; name="{k}"; filename="{name}"\r\nContent-Type: {ctype}\r\n\r\n'.encode() + content + b'\r\n')
            else:
                parts.append(f'--{bnd}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n'.encode() + str(v).encode() + b'\r\n')
        data = b''.join(parts) + f'--{bnd}--\r\n'.encode(); h['Content-Type'] = f'multipart/form-data; boundary={bnd}'
    elif body is not None:
        data = json.dumps(body).encode(); h['Content-Type'] = 'application/json'
    if who: h['Authorization'] = 'Bearer ' + _tok[who]
    r = urllib.request.Request(B + p, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(r, timeout=120) as x:
            d = x.read(); return d if raw else (json.loads(d) if d else {})
    except urllib.error.HTTPError as e:
        b = e.read(); 
        try: j = json.loads(b)
        except Exception: j = {'raw': b[:200]}
        j['http'] = e.code; return j
def ok(r): return isinstance(r, dict) and r.get('code') == 1000 and 'http' not in r
def msg(r): return f"HTTP {r.get('http', 200)} {r.get('code')} {r.get('message', '')}"
