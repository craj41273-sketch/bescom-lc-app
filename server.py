#!/usr/bin/env python3
"""Local test server for the Line Clear demo (stdlib only)."""
import json, os, threading
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs

BASE = os.path.dirname(os.path.abspath(__file__))
STORE = os.path.join(BASE, 'data', 'store.json')

BES = '1310E0574 — MELUR_66'
WID = '1103E0468 — WIDIA_66'
KPT = '2201K0421 — HOSKOTE_220'

def seed():
    return {
        'operators': [
            {'name': 'Ravi Kumar', 'userid': 'BES-10482', 'panel': 'BESCOM', 'station': BES},
            {'name': 'Anjina Reddy', 'userid': 'BES-10491', 'panel': 'BESCOM', 'station': BES},
            {'name': 'Narayanaswamachari G.R', 'userid': 'BES-10503', 'panel': 'BESCOM', 'station': BES},
            {'name': 'Dhakshiyani M', 'userid': 'BES-10617', 'panel': 'BESCOM', 'station': WID},
            {'name': 'Raghu Mb', 'userid': 'BES-10624', 'panel': 'BESCOM', 'station': WID},
            {'name': 'Ananya Rao', 'userid': 'KPT-20841', 'panel': 'KPTCL', 'station': KPT},
            {'name': 'Prakash Gowda', 'userid': 'KPT-20855', 'panel': 'KPTCL', 'station': KPT},
        ],
        'feeders': [
            {'name': 'F01-MELUR MAIN', 'panel': 'BESCOM', 'station': BES, 'state': 'Charged'},
            {'name': 'F02-JAYANAGAR', 'panel': 'BESCOM', 'station': BES, 'state': 'To be charged'},
            {'name': 'F03-INDIRANAGAR', 'panel': 'BESCOM', 'station': BES, 'state': 'Charged'},
            {'name': 'F04-MALLESHWARAM', 'panel': 'BESCOM', 'station': BES, 'state': 'LC pending'},
            {'name': 'F05-WHITEFIELD', 'panel': 'BESCOM', 'station': WID, 'state': 'To be charged'},
            {'name': 'F06-HEBBAL', 'panel': 'BESCOM', 'station': WID, 'state': 'LC pending'},
            {'name': 'K01-HOSKOTE 220KV', 'panel': 'KPTCL', 'station': KPT, 'state': 'Charged'},
        ],
        'requests': [
            {'id': 'BES-LCLT-2026-001', 'type': 'LC / LT', 'feeder': 'F02-JAYANAGAR',
             'operator': 'Ravi Kumar', 'station': BES, 'requested': '24/12/2026, 09:15 AM',
             'status': 'Awaiting KPTCL', 'provided': ''},
            {'id': 'BES-LCLT-2026-002', 'type': 'LT', 'feeder': 'F05-WHITEFIELD',
             'operator': 'Anjina Reddy', 'station': BES, 'requested': '24/12/2026, 10:40 AM',
             'status': 'Awaiting KPTCL', 'provided': ''},
            {'id': 'BES-LCLT-2026-003', 'type': 'LC', 'feeder': 'F03-INDIRANAGAR',
             'operator': 'Ravi Kumar', 'station': BES, 'requested': '22/12/2026, 02:20 PM',
             'status': 'Provided', 'provided': '22/12/2026, 04:10 PM'},
        ],
    }

def load():
    os.makedirs(os.path.dirname(STORE), exist_ok=True)
    if not os.path.exists(STORE):
        save(seed())
    with open(STORE, encoding='utf-8') as f:
        return json.load(f)

def save(data):
    tmp = STORE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    os.replace(tmp, STORE)

def now():
    return datetime.now().strftime('%d/%m/%Y, %I:%M %p')

def first(form, key):
    return (form.get(key, [''])[0] or '').strip()

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE, **kwargs)

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/health':
            body = b'{"ok": true}'
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if path == '/api/state':
            body = json.dumps(load(), ensure_ascii=False).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def do_POST(self):
        length = int(self.headers.get('Content-Length', '0'))
        form = parse_qs(self.rfile.read(length).decode('utf-8', 'replace'))
        path = self.path.split('?')[0]
        data = load()
        redirect = '/admin.html'

        if path == '/api/operators':
            name, uid, panel, station = (first(form, k) for k in ('opname', 'opid', 'oppanel', 'opstation'))
            if name and uid and panel and station:
                item = {'name': name, 'userid': uid, 'panel': panel, 'station': station}
                idx = first(form, 'index')
                if idx.isdigit() and int(idx) < len(data['operators']):
                    data['operators'][int(idx)] = item
                else:
                    data['operators'].append(item)
                save(data)
        elif path == '/api/feeders':
            name, station, panel, state = (first(form, k) for k in ('fdname', 'fdstation', 'fdpanel', 'fdstate'))
            if name and station and panel and state:
                item = {'name': name, 'station': station, 'panel': panel, 'state': state}
                idx = first(form, 'index')
                if idx.isdigit() and int(idx) < len(data['feeders']):
                    data['feeders'][int(idx)] = item
                else:
                    data['feeders'].append(item)
                save(data)
        elif path == '/api/requests':
            req_type, feeder, operator, station, reqdate, reason = (
                first(form, k) for k in ('reqtype', 'feeder', 'reqby', 'station', 'reqdate', 'reason'))
            if req_type and feeder and operator and station and reqdate and reason:
                num = 1 + max([int(r['id'].rsplit('-', 1)[-1]) for r in data['requests'] if r['id'].rsplit('-', 1)[-1].isdigit()] or [0])
                data['requests'].append({
                    'id': f'BES-LCLT-2026-{num:03d}', 'type': req_type, 'feeder': feeder,
                    'operator': operator, 'station': station, 'requested': now(),
                    'reason': reason, 'status': 'Awaiting KPTCL', 'provided': '',
                })
                save(data)
            redirect = '/bescom-request.html'
        elif path == '/api/provide':
            rid = first(form, 'id')
            for r in data['requests']:
                if r['id'] == rid and r['status'] == 'Awaiting KPTCL':
                    r['status'] = 'Provided'
                    r['provided'] = now()
                    save(data)
                    break
            redirect = '/kptcl-provide.html'
        elif path == '/api/reset':
            save(seed())

        self.send_response(303)
        self.send_header('Location', redirect)
        self.send_header('Content-Length', '0')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()

if __name__ == '__main__':
    port = int(os.environ.get('PORT', '8000'))
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
