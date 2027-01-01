/**
 * Bilingual strings. English is the default on a first visit; the visitor's
 * choice is remembered in localStorage and applied before the first paint.
 */
const STORAGE_KEY = 'pondside.lang';

export const LANGS = [
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'zh', label: '中文', short: '中文' },
];

const STRINGS = {
  en: {
    'app.title': 'Pondside',
    'app.subtitle': 'A quiet edge of water, in late afternoon',
    'boot.enter': 'Enter the garden',
    'boot.hint': 'Drag to look around · scroll to move closer · tap a plant to discover it',
    'boot.loading': 'Growing the garden…',

    'hud.guide': 'Field guide',
    'hud.guideShort': 'Guide',
    'hud.tour': 'Cinematic tour',
    'hud.tourShort': 'Tour',
    'hud.wander': 'Walk',
    'hud.wanderShort': 'Walk',
    'hud.orbit': 'Orbit',
    'hud.orbitShort': 'Orbit',
    'hud.time': 'Light',
    'hud.language': 'Language',
    'hud.close': 'Close',
    'hud.resume': 'Back to the garden',
    'hud.progress': 'Found',

    'guide.title': 'Field guide',
    'guide.subtitle': 'Every species you have found at the pond',
    'guide.empty': 'Nothing found yet. Tap a plant in the garden to add it here.',
    'guide.unknown': 'Not yet found',
    'guide.reset': 'Clear my finds',
    'guide.habitat': 'Habitat',
    'guide.family': 'Family',
    'guide.note': 'Note',
    'guide.latin': 'Latin name',
    'guide.found': 'Added to your guide',

    'card.discover': 'New discovery',
    'card.close': 'Close',
    'card.hint': 'Tap the plant again to find another.',

    'tour.start': 'Cinematic tour',
    'tour.skip': 'Skip tour',
    'tour.pause': 'Pause',
    'tour.resume': 'Resume',
    'tour.captions': {
      1: { title: 'The approach', body: 'Late light comes low over the meadow, and the pond catches it first.' },
      2: { title: 'Among the reeds', body: 'Reeds and bulrushes hold the shallow water in a green cage.' },
      3: { title: 'The lilies', body: 'Water-lily pads float like green coins, their flowers closing as the day cools.' },
      4: { title: 'Under the willow', body: 'Hosta and fern take the shade at the foot of the old willow.' },
      5: { title: 'The wild bank', body: 'Strawberries, mint and loosestrife fill the drier ground between the clumps.' },
      6: { title: 'Golden hour', body: 'The sun drops, the water turns to amber, and the garden belongs to the evening.' },
    },

    'hint.orbit': 'Drag to orbit the pond · scroll or pinch to zoom · right-drag to pan · V to walk · tap a plant to discover it',
    'hint.wander': 'WASD to move · drag to look around · Shift to hurry · V to return to orbit',

    'walk.on': 'Walking — drag to look, W A S D to move',
    'walk.off': 'Orbit — drag to turn around the pond',

    'loading.failed': 'The garden could not start. Try a browser with WebGL enabled.',
    'error.webgl': 'Graphics paused — restoring…',
  },
  zh: {
    'app.title': '池畔',
    'app.subtitle': '午后的水边，一处安静的角落',
    'boot.enter': '走进花园',
    'boot.hint': '拖动环视 · 滚轮靠近 · 点击植物即可发现',
    'boot.loading': '正在生长…',

    'hud.guide': '植物图鉴',
    'hud.guideShort': '图鉴',
    'hud.tour': '电影巡游',
    'hud.tourShort': '巡游',
    'hud.wander': '漫步',
    'hud.wanderShort': '漫步',
    'hud.orbit': '环视',
    'hud.orbitShort': '环视',
    'hud.time': '光线',
    'hud.language': '语言',
    'hud.close': '关闭',
    'hud.resume': '回到花园',
    'hud.progress': '已发现',

    'guide.title': '植物图鉴',
    'guide.subtitle': '你在池边找到的每一种植物',
    'guide.empty': '还没有发现任何植物。在花园里点击一株，它就会出现在这里。',
    'guide.unknown': '尚未发现',
    'guide.reset': '清空我的记录',
    'guide.habitat': '生境',
    'guide.family': '科',
    'guide.note': '笔记',
    'guide.latin': '学名',
    'guide.found': '已收入图鉴',

    'card.discover': '新发现',
    'card.close': '关闭',
    'card.hint': '再点一次可以发现别的植物。',

    'tour.start': '电影巡游',
    'tour.skip': '跳过巡游',
    'tour.pause': '暂停',
    'tour.resume': '继续',
    'tour.captions': {
      1: { title: '走近', body: '午后的光低低掠过草地，池塘最先接住它。' },
      2: { title: '芦苇之间', body: '芦苇与水烛把浅水围成一只绿色的笼子。' },
      3: { title: '睡莲', body: '睡莲的叶子像浮在水面上的绿币，天色转凉时花就合上了。' },
      4: { title: '柳荫之下', body: '玉簪与蕨类占据老柳树脚下的一片阴凉。' },
      5: { title: '野生的岸', body: '草莓、薄荷与千屈菜填满了干燥处的一道道缝隙。' },
      6: { title: '金色时刻', body: '太阳落下，水面转为琥珀色，花园属于这个傍晚。' },
    },

    'hint.orbit': '拖动环视池塘 · 滚轮或双指缩放 · 右键拖动平移 · 按 V 漫步 · 点击植物即可发现',
    'hint.wander': 'WASD 移动 · 拖动环顾 · Shift 加速 · 按 V 返回环视',

    'walk.on': '漫步中 — 拖动环顾，W A S D 移动',
    'walk.off': '环视 — 拖动可绕着池塘转动',

    'loading.failed': '花园无法启动，请使用支持 WebGL 的浏览器。',
    'error.webgl': '图形已暂停 — 正在恢复…',
  },
};

export class I18n {
  constructor() {
    this.listeners = new Set();
    this.lang = this.load();
  }

  load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'zh') return saved;
    } catch (e) { /* private mode — fall through to the default */ }
    return 'en'; // first visit is English
  }

  persist() {
    try { localStorage.setItem(STORAGE_KEY, this.lang); } catch (e) { /* ignore */ }
  }

  setLang(lang) {
    if (lang !== 'en' && lang !== 'zh') return;
    if (lang === this.lang) return;
    this.lang = lang;
    this.persist();
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    this.listeners.forEach((fn) => fn(lang));
  }

  toggle() {
    this.setLang(this.lang === 'en' ? 'zh' : 'en');
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /**
   * Look up a string. Handles flat keys ('hud.guide'), grouped flat keys
   * ('tour.captions.1' where 'tour.captions' is one table entry) and fully
   * nested paths. Falls back to English, then to the key itself.
   */
  t(key) {
    const has = (o, k) => o && typeof o === 'object'
      && Object.prototype.hasOwnProperty.call(o, k);

    const lookup = (table) => {
      if (!table) return undefined;
      const parts = key.split('.');
      for (let i = parts.length; i > 0; i--) {
        const flat = parts.slice(0, i).join('.');
        if (!has(table, flat)) continue;
        let cur = table[flat];
        for (const p of parts.slice(i)) {
          if (!has(cur, p)) return undefined;
          cur = cur[p];
        }
        return cur;
      }
      return undefined;
    };

    const primary = lookup(STRINGS[this.lang]);
    if (primary !== undefined) return primary;
    const fallback = lookup(STRINGS.en);
    return fallback !== undefined ? fallback : key;
  }
}
