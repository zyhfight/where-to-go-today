#!/usr/bin/env node
// ============================================================
// 「去哪玩」推荐引擎 - 双数据源（美团 POI + 高德 POI）
// 用法:
//   node recommend.js --scene weekend --lat 30.287 --lng 120.153
//   node recommend.js --type 公园 --lat 30.287 --lng 120.153 --budget 免费
// ============================================================

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PLUGIN_ROOT = process.env.CODEBUDDY_PLUGIN_ROOT || path.join(__dirname, '..');
const CONFIG_PATH = path.join(PLUGIN_ROOT, 'scripts', 'config.json');
const AMAP_JS_PATH = path.join(__dirname, 'amap.js');

// ── 场景 × 关键词映射 ──
const SCENE_KEYWORDS = {
  'weekend': {
    meituan: ['公园', '景点', '博物馆', '古镇', '商圈'],
    amap: ['公园', '博物馆', '风景名胜', '商业步行街']
  },
  'weekday-day': {
    meituan: ['公园', '咖啡馆', '书店', '近郊景点'],
    amap: ['公园广场', '咖啡厅', '书店', '城市广场']
  },
  'evening': {
    meituan: ['电影院', 'KTV', '密室逃脱', '剧本杀', '台球'],
    amap: ['影院', 'KTV', '娱乐休闲', '剧场音乐厅']
  },
  'nightlife': {
    meituan: ['酒吧', 'livehouse', '夜景'],
    amap: ['酒吧', '夜店', '音乐厅', '观光景点']
  },
  'with-kids': {
    meituan: ['动物园', '科技馆', '儿童乐园', '亲子餐厅'],
    amap: ['动物园', '主题公园', '科技馆博物馆', '儿童游乐']
  },
  'bad-weather': {
    meituan: ['电影院', '商场', '美术馆'],
    amap: ['影院', '购物中心', '美术馆', '博物馆']
  },
  'dating': {
    meituan: ['咖啡馆', '电影院', '公园', '小众景点'],
    amap: ['咖啡厅', '影院', '公园广场', '风景名胜区']
  },
  'friends': {
    meituan: ['KTV', '密室逃脱', '台球', '酒吧', '聚餐'],
    amap: ['KTV', '娱乐休闲', '酒吧', '餐饮相关']
  }
};

// ── 活动类型 → 搜索关键词 ──
const TYPE_TO_KEYWORD = {
  '公园': { meituan: '公园', amap: '公园' },
  '博物馆': { meituan: '博物馆', amap: '博物馆' },
  '景点': { meituan: '景点', amap: '风景名胜' },
  '电影院': { meituan: '电影院', amap: '影院' },
  'KTV': { meituan: 'KTV', amap: 'KTV' },
  '密室逃脱': { meituan: '密室逃脱', amap: '娱乐休闲' },
  '剧本杀': { meituan: '剧本杀', amap: '娱乐休闲' },
  '书店': { meituan: '书店', amap: '书店' },
  '酒吧': { meituan: '酒吧', amap: '酒吧' },
  '动物园': { meituan: '动物园', amap: '动物园' },
  '科技馆': { meituan: '科技馆', amap: '科技馆博物馆' },
  '商场': { meituan: '商场', amap: '购物中心' },
  '咖啡馆': { meituan: '咖啡馆', amap: '咖啡厅' },
};

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    }
  }
  return args;
}

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }
  } catch (e) {
    // ignore
  }
  return {};
}

// ── 美团 POI 搜索（通过 run.js search，keyword 搜景点/娱乐）──
// 注意：此处使用美团 POI 搜索，复用 what-to-eat-today 的 run.js 模式
// 由于本插件独立，搜索调用通过 amap.js 统一，此处保留接口供扩展
function searchMeituanPOI(keyword, lat, lng, cityId) {
  // 美团 POI 搜索需要通过美团 API，目前优先使用高德
  // 预留接口，返回空数组
  return [];
}

// ── 高德 POI 搜索（主数据源）──
// mode: 'around'（周边搜索，需 location+radius）| 'text'（关键字搜索，可指定 city）
function searchAmapPOI(keywords, lat, lng, config, opts = {}) {
  if (!config.amap || !config.amap.key) {
    return { ok: false, error: 'AMAP_KEY_NOT_CONFIGURED', results: [] };
  }

  const results = [];
  const radius = opts.radius || 10000;
  const city = opts.city || ''; // 城市名/城市编码（全国搜索时用）

  for (const kw of keywords) {
    try {
      let result;
      if (city) {
        // 全国/跨城搜索：用 text 搜索，限定城市
        result = spawnSync('node', [
          AMAP_JS_PATH,
          'search-text',
          '--key', config.amap.key,
          '--keywords', kw,
          '--city', city
        ], { encoding: 'utf-8', timeout: 10000 });
      } else {
        // 本地周边搜索：用 around 搜索
        result = spawnSync('node', [
          AMAP_JS_PATH,
          'search-around',
          '--key', config.amap.key,
          '--location', `${lng},${lat}`,
          '--keywords', kw,
          '--radius', String(radius)
        ], { encoding: 'utf-8', timeout: 10000 });
      }

      if (result.status === 0 && result.stdout) {
        const parsed = JSON.parse(result.stdout);
        if (parsed.ok && parsed.results) {
          results.push(...parsed.results);
        }
      }
    } catch (e) {
      // 单个关键词失败，继续
    }
  }

  return { ok: true, source: 'amap', results };
}

// ── 评分算法 ──
function scoreItem(item, lat, lng, opts = {}) {
  const R = 6371000;
  const toRad = (d) => d * Math.PI / 180;
  let dist = item.distance || 0;
  if (!item.distance && item.location) {
    const [lng2, lat2] = item.location.split(',').map(Number);
    const dLat = toRad(lat2 - lat);
    const dLng = toRad(lng2 - lng);
    const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat)) * Math.cos(toRad(lat2)) * Math.sin(dLng/2)**2;
    dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }

  const rating = parseFloat(item.rating || item.biz_ext_rating || 0);
  const priceMatch = computePriceMatch(item, opts.budget);
  const sceneMatch = computeSceneMatch(item, opts.scene);

  const score = 0.3 * (rating / 5)
              + 0.3 * Math.max(0, 1 - dist / 20000)
              + 0.2 * priceMatch
              + 0.2 * sceneMatch;

  return { ...item, _score: score, _dist: dist };
}

function computePriceMatch(item, budget) {
  const cost = parseInt(item.cost || item.biz_ext_cost || 0, 10);
  if (!budget || budget === '不限') return 0.5;
  if (budget === '免费') return cost === 0 ? 1 : 0.1;
  const maxBudget = parseInt(budget, 10);
  if (isNaN(maxBudget)) return 0.5;
  if (cost === 0) return 0.8;
  if (cost <= maxBudget) return 1;
  if (cost <= maxBudget * 1.5) return 0.5;
  return 0.1;
}

function computeSceneMatch(item, scene) {
  if (!scene) return 0.5;
  const type = (item.type || '').toLowerCase();
  const name = (item.name || '').toLowerCase();

  const sceneKeywords = {
    'weekend': ['公园', '博物馆', '景点', '广场', '古镇'],
    'evening': ['影院', 'ktv', '密室', '剧本', '台球', '酒吧'],
    'with-kids': ['动物园', '科技馆', '儿童', '亲子', '乐园'],
    'bad-weather': ['影院', '商场', '美术馆', '博物馆', '购物中心'],
  };

  const keywords = sceneKeywords[scene] || [];
  for (const kw of keywords) {
    if (type.includes(kw) || name.includes(kw)) return 1;
  }
  return 0.3;
}

// ── 主流程 ──
function main() {
  const args = parseArgs(process.argv);
  const config = loadConfig();

  const scene = args.scene || 'weekend';
  const lat = parseFloat(args.lat || '30.287459');
  const lng = parseFloat(args.lng || '120.153576');
  const type = args.type || '';
  const budget = args.budget || '不限';
  const transport = args.transport || '无所谓';
  const city = args.city || ''; // 指定搜索城市（全国游时用）

  // 确定搜索半径（仅本地周边搜索有效）
  let radius = 10000;
  if (transport === '步行可达') radius = 2000;
  else if (transport === '骑车') radius = 5000;
  else if (transport === '开车') radius = 20000;

  // 生成关键词
  let keywords = { meituan: [], amap: [] };
  if (type && TYPE_TO_KEYWORD[type]) {
    keywords.meituan = [TYPE_TO_KEYWORD[type].meituan];
    keywords.amap = [TYPE_TO_KEYWORD[type].amap];
  } else if (SCENE_KEYWORDS[scene]) {
    keywords = SCENE_KEYWORDS[scene];
  } else {
    keywords = { meituan: ['公园', '景点'], amap: ['公园', '风景名胜'] };
  }

  // 优先使用高德数据源（根据是否指定 city 决定搜索模式）
  const amapResult = searchAmapPOI(keywords.amap, lat, lng, config, { radius, budget, city });

  let allResults = [];
  let source = 'amap';

  if (amapResult.ok && amapResult.results.length > 0) {
    allResults = amapResult.results;
    source = 'amap';
  } else {
    // 高德失败或无结果，尝试美团（预留）
    const mtResult = searchMeituanPOI(keywords.meituan, lat, lng);
    if (mtResult.length > 0) {
      allResults = mtResult;
      source = 'meituan';
    }
  }

  if (allResults.length === 0) {
    console.log(JSON.stringify({
      ok: false,
      error: amapResult.error || 'NO_RESULTS',
      results: [],
      message: amapResult.error === 'AMAP_KEY_NOT_CONFIGURED'
        ? '高德 API Key 未配置，请在 scripts/config.json 中填入高德 Web 服务 Key'
        : (city ? `未找到${city}的相关结果，请换个关键词重试` : '附近未找到合适结果，请调整偏好后重试')
    }));
    process.exit(0);
  }

  // 评分 + 排序 + 去重
  const scored = allResults.map(item => scoreItem(item, lat, lng, { budget, scene }));
  const seen = new Set();
  const unique = scored.filter(item => {
    const key = item.name + (item.address || '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const top3 = unique.sort((a, b) => b._score - a._score).slice(0, 3);

  // 生成推荐理由
  const formatted = top3.map(item => ({
    name: item.name,
    type: item.type ? item.type.split(';')[0] : '景点',
    address: item.address || '',
    location: item.location || '',
    distance: Math.round(item._dist),
    distanceText: item._dist < 1000 ? `${Math.round(item._dist)}m` : `${(item._dist/1000).toFixed(1)}km`,
    rating: item.rating || item.biz_ext_rating || '暂无',
    priceText: item.cost ? `人均 ¥${item.cost}` : (item.price_text || '免费/未知'),
    imageUrl: (item.photos && item.photos[0]) ? item.photos[0].url : '',
    reason: generateReason(item, budget),
    source,
    city: city || '',
    _score: Math.round(item._score * 100) / 100
  }));

  console.log(JSON.stringify({
    ok: true,
    scene,
    source,
    city: city || '本地',
    keywords: keywords.amap.join(', '),
    total: allResults.length,
    recommendations: formatted
  }, null, 2));
}

function generateReason(item, budget) {
  const reasons = [];
  const rating = parseFloat(item.rating || item.biz_ext_rating || 0);
  if (rating >= 4.5) reasons.push('高评分');
  if (item._dist < 2000) reasons.push('距离近');
  if (item._dist < 500) reasons.push('步行可达');
  const cost = parseInt(item.cost || item.biz_ext_cost || 0, 10);
  if (cost === 0) reasons.push(' free');
  if (budget !== '不限' && cost > 0 && cost <= parseInt(budget, 10)) reasons.push('价格合适');
  if (reasons.length === 0) reasons.push('综合推荐');
  return reasons.join(' · ').replace(' free', '免费');
}

main();
