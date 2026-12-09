"""Phase 2 (run once): polite, read-only GETs of public irarm.com pages into SOURCE_DIR/recovered/raw. Resumable."""
import sys, os, time, re, hashlib, urllib.request, urllib.error, datetime
ROOT = '/home/rebuildly/data/sites/irarm.com/recovered'
UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0'
last = [0.0]
def get(url, dest):
    if any(p in url for p in ('/cart/', '/checkout/', '/my-account/')): raise SystemExit('refused ' + url)
    if os.path.exists(dest) and os.path.getsize(dest) > 0: return 'cached', dest
    wait = 1.05 - (time.time() - last[0])
    if wait > 0: time.sleep(wait)
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*', 'Accept-Language': 'en'})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            body = r.read(); status = r.status; ctype = r.headers.get('Content-Type', '')
    except urllib.error.HTTPError as e:
        body = b''; status = e.code; ctype = ''
    except Exception as e:
        body = b''; status = type(e).__name__; ctype = ''
    last[0] = time.time()
    if body:
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        open(dest, 'wb').write(body)
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')
    with open(ROOT + '/SOURCES.md', 'a') as f: f.write(f'| {stamp} | {status} | {len(body)} | {url} | {os.path.relpath(dest, ROOT) if body else ""} |\n')
    return status, dest
if __name__ == '__main__':
    if not os.path.exists(ROOT + '/SOURCES.md'):
        open(ROOT + '/SOURCES.md', 'w').write('# Addresses fetched in Phase 2\n\nGET only, one request a second, public pages only.\n\n| Time | Status | Bytes | Address | Saved as |\n| --- | --- | --- | --- | --- |\n')
    for line in sys.stdin:
        line = line.strip()
        if not line: continue
        url, _, dest = line.partition('\t')
        print(*get(url, os.path.join(ROOT, dest)), url, flush=True)
