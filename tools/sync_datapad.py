"""Publish the single-file DH 1e build, keeping its standalone file:// mode."""
from pathlib import Path
import argparse

ROOT = Path(__file__).resolve().parents[1]
# This is inline so that the offline download has no additional dependencies.
BRIDGE = """
<script id="archive-bridge">
(() => {
  const standalone = location.protocol === 'file:' && !location.pathname.includes('/40KTrpg/');
  if (!standalone) {
    const rail = document.getElementById('rail');
    const links = document.createElement('div');
    links.style.cssText = 'display:flex;justify-content:space-around;font-size:13px;padding:2px 0 12px';
    links.innerHTML = '<a href="index.html">‹ 首页</a><a href="darkheresy/index.html" target="_blank" rel="noopener">规则书</a><a href="tables/index.html?system=darkheresy" target="_blank" rel="noopener">规则速查</a>';
    const insert = () => { if (!links.isConnected) rail.prepend(links); };
    insert();
    new MutationObserver(insert).observe(rail, {childList: true});
  }
  if (location.protocol !== 'file:') {
    const explain = event => {
      const pdf = event.target.closest('a[href^="PDF原文/"]');
      if (!pdf) return;
      event.preventDefault();
      const filename = pdf.getAttribute('href').split('#')[0].slice(6);
      alert('英文原书需在本地打开。请下载首页「离线资源」中的审判庭数据板，在 HTML 旁的「PDF原文」文件夹中放入 ' + filename + '，再从本地数据板点击页码。');
    };
    document.addEventListener('click', explain);
    document.addEventListener('auxclick', explain);
  }
  const key = new URLSearchParams(location.search).get('ref');
  if (['powers', 'hits', 'psy', 'warp'].includes(key)) openReference(key);
})();
</script>
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Path to the generated forthefalsegod.html")
    args = parser.parse_args()
    payload = args.source.read_bytes()
    if b'id="archive-bridge"' in payload or b'id="rail"' not in payload or not payload.rstrip().endswith(b"</body></html>"):
        parser.error("Expected an original standalone data pad build.")
    before, end = payload.rsplit(b"</body>", 1)
    (ROOT / "forthefalsegod.html").write_bytes(before + BRIDGE.encode() + b"</body>" + end)


if __name__ == "__main__":
    main()
