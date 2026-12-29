// Load only the rules needed for this encounter. Classic scripts work offline.
(() => {
  const rt = new URLSearchParams(location.search).get('system') === 'roguetrader';
  if (rt) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'rt.css';
    document.head.append(css);
  }
  for (const name of rt ? ['rt-engine','rt-data','rt-import','void-import','rt-advice','rt-person','rt-void','rt'] : ['battle']) {
    const script = document.createElement('script');
    script.async = false;
    script.src = name + '.js';
    script.onerror = () => {
      document.getElementById('combat').textContent = '战斗模块加载失败，请刷新或检查本地文件是否完整。';
    };
    document.head.append(script);
  }
})();
