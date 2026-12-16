import argparse
import json
import time

from DrissionPage import ChromiumOptions, ChromiumPage

PAGE_SIZE = 20  # 接口上限，超过返回 400 参数错误


def parse_args():
    p = argparse.ArgumentParser()
    p.add_argument('--album', default='857798604825093', help='albumId')
    p.add_argument('--pw', default='8888', help='页面数字键盘密码')
    p.add_argument('--out', default='tu.json', help='输出文件名')
    p.add_argument('--headful', action='store_true', help='显示浏览器窗口')
    return p.parse_args()


def api(album, pw, page_index):
    return (f'/api/product/share-album-products?albumId={album}'
            f'&pw={pw}&status=1&pageIndex={page_index}&pageSize={PAGE_SIZE}')


def wait_ready(page, timeout=60):
    for _ in range(timeout):
        if 'Just a moment' not in (page.title or ''):
            return True
        time.sleep(1)
    return False


def unlock(page, pw):
    """在页面数字键盘上点击密码并确定"""
    ok = page.ele('text=确定', timeout=10)
    if not ok:
        print('未出现密码键盘，可能无需密码')
        return
    for ch in pw:
        page.ele(f'tag:button@@text()={ch}', timeout=5).click()
        time.sleep(0.2)
    ok.click()
    time.sleep(3)
    print('已输入密码并确定')


def fetch(page, url, retry=3):
    for i in range(retry):
        text = page.run_js(f'''
            var xhr = new XMLHttpRequest();
            xhr.open('GET', '{url}', false);
            xhr.send();
            return xhr.responseText;
        ''')
        if text and text.lstrip().startswith('{'):
            return json.loads(text)
        print(f'  第{i + 1}次返回非 JSON，等待重试: {repr((text or "")[:120])}')
        time.sleep(2)
    return None


def main():
    args = parse_args()

    co = ChromiumOptions().auto_port()
    co.headless(not args.headful)
    page = ChromiumPage(co)

    page.get(f'https://vip.quantu888.com/share/album?id={args.album}')
    if not wait_ready(page):
        print('挑战未通过，页面标题:', page.title)
        page.quit()
        return 1
    print('已进入页面:', page.title)

    unlock(page, args.pw)

    first = fetch(page, api(args.album, args.pw, 1))
    if not first or first.get('status') != 1:
        print('接口报错:', first)
        page.quit()
        return 1

    total = first['results']['Total']
    items = list(first['results']['Data'])
    pages = (total + PAGE_SIZE - 1) // PAGE_SIZE
    print(f'共 {total} 条，{pages} 页')

    for i in range(2, pages + 1):
        time.sleep(1)
        res = fetch(page, api(args.album, args.pw, i))
        if not res or res.get('status') != 1:
            print(f'第 {i} 页失败，停止')
            break
        items.extend(res['results']['Data'])
        print(f'  第 {i} 页 +{len(res["results"]["Data"])}，累计 {len(items)}')

    with open(args.out, 'w', encoding='utf-8') as f:
        json.dump({'Total': total, 'Data': items}, f, ensure_ascii=False, indent=2)

    print(f'已保存 {args.out}，实际条数:', len(items))
    print('首条示例:', json.dumps(items[0], ensure_ascii=False)[:300] if items else '无')

    page.quit()
    return 0


if __name__ == '__main__':
    import sys
    sys.exit(main())
