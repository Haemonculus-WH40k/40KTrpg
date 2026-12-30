// Load only the rules needed for this encounter. Classic scripts work offline.
(() => {
  const system = new URLSearchParams(location.search).get('system');
  if (['onlywar','blackcrusade'].includes(system)) {
    location.replace(system + '.html' + location.search + location.hash);
    return;
  }
  const rt = new URLSearchParams(location.search).get('system') === 'roguetrader';
  for (const file of ['rt','rt-rail','rt-map',...(rt?[]:['dw-squad','dw-horde','dw']),'heraldry']) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = file + '.css';
    document.head.append(css);
  }
  for (const name of rt ? ['rt-engine','rt-data','rt-import','void-import','rt-advice','rt-powers','power-index','rt-person','rt-void','../tables/roguetrader','rt-tools','rt-map','rt-rail','rt'] : [
    'rt-engine','dw-engine','dw-data','dw-import','dw-founding','dw-honour','dw-abilities','dw-squad','dw-horde',
    'dw-powers','power-index','../tables/deathwatch','rt-tools','dw-tools','rt-map','rt-rail','dw-attack','battle','rt'
  ]) {
    const script = document.createElement('script');
    script.async = false;
    script.src = name + '.js';
    script.onerror = () => {
      document.getElementById('combat').textContent = '战斗模块加载失败，请刷新或检查本地文件是否完整。';
    };
    document.head.append(script);
  }
})();
