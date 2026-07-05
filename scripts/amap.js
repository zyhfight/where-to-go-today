#!/usr/bin/env node
// ============================================================
// 高德地图 Web API 封装 - POI 搜索
// 用法:
//   node amap.js search-around --key YOUR_KEY --location lng,lat --keywords 公园
//   node amap.js search-text --key YOUR_KEY --keywords 博物馆 --city 杭州
//   node amap.js geocode --key YOUR_KEY --address 杭州市西湖区
// ============================================================

const https = require('https');

const AMAP_API_BASE = 'https://restapi.amap.com/v3/place';

// ── 工具：发送 GET 请求 ──
function amapGet(path, params) {
  return new Promise((resolve, reject) => {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    const url = `${AMAP_API_BASE}/${path}?${qs}`;
    
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`解析响应失败: ${e.message}`));
        }
      });
    }).on('error', reject);
  });
}

// ── 周边搜索 ──
async function searchAround(opts) {
  const { key, location, keywords, types, radius = 10000, offset = 20, page = 1 } = opts;
  
  const params = {
    key,
    location,
    radius,
    offset,
    page,
    extensions: 'base',
    output: 'json'
  };
  
  if (keywords) params.keywords = keywords;
  if (types) params.types = types;
  
  const data = await amapGet('around', params);
  
  if (data.status !== '1') {
    return { ok: false, error: data.info || '搜索失败', raw: data };
  }
  
  const results = (data.pois || []).map(poi => ({
    id: poi.id,
    name: poi.name,
    type: poi.type,
    typecode: poi.typecode,
    address: poi.address,
    location: poi.location,
    distance: parseInt(poi.distance || '0', 10),
    tel: poi.tel,
    rating: '', // base 模式不返回评分，需要 extensions=all
    cost: '',
    photos: poi.photos || []
  }));
  
  return { ok: true, count: parseInt(data.count || '0', 10), results };
}

// ── 关键字搜索 ──
async function searchText(opts) {
  const { key, keywords, types, city, citylimit = 'false', offset = 20, page = 1 } = opts;
  
  const params = {
    key,
    keywords,
    offset,
    page,
    extensions: 'base',
    output: 'json'
  };
  
  if (city) {
    params.city = city;
    params.citylimit = citylimit;
  }
  
  const data = await amapGet('text', params);
  
  if (data.status !== '1') {
    return { ok: false, error: data.info || '搜索失败', raw: data };
  }
  
  const results = (data.pois || []).map(poi => ({
    id: poi.id,
    name: poi.name,
    type: poi.type,
    typecode: poi.typecode,
    address: poi.address,
    location: poi.location,
    distance: parseInt(poi.distance || '0', 10),
    tel: poi.tel,
    rating: '',
    cost: '',
    photos: poi.photos || []
  }));
  
  return { ok: true, count: parseInt(data.count || '0', 10), results };
}

// ── 地理编码（地址 → 坐标）──
async function geocode(opts) {
  const { key, address, city } = opts;
  
  const params = {
    key,
    address,
    output: 'json'
  };
  
  if (city) params.city = city;
  
  return new Promise((resolve, reject) => {
    const qs = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const url = `https://restapi.amap.com/v3/geocode/geo?${qs}`;
    
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.status !== '1') {
            resolve({ ok: false, error: json.info });
            return;
          }
          const geo = json.geocodes?.[0];
          if (geo) {
            resolve({ ok: true, location: geo.location, formattedAddress: geo.formatted_address });
          } else {
            resolve({ ok: false, error: '未找到该地址' });
          }
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

// ── 批量获取详情（extensions=all，获取评分/人均）──
async function enrichWithDetails(key, pois) {
  // 高德 API 对批量详情有限制，此处只获取前 10 条的详情
  const top = pois.slice(0, 10);
  for (const poi of top) {
    try {
      const params = { key, id: poi.id, extensions: 'all' };
      const data = await amapGet('detail', params);
      if (data.status === '1' && data.pois?.[0]) {
        const detail = data.pois[0];
        poi.rating = detail.biz_ext?.rating || '';
        poi.cost = detail.biz_ext?.cost || '';
        poi.opening_hours = detail.opening_hours || '';
        if (detail.photos && detail.photos.length > 0) {
          poi.photos = detail.photos;
        }
      }
    } catch (e) {
      // 忽略单个详情获取失败
    }
  }
  return pois;
}

// ── CLI 入口 ──
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  
  if (!command || command === '--help' || command === '-h') {
    console.log(`
用法:
  node amap.js search-around --key KEY --location lng,lat [--keywords 公园] [--radius 10000]
  node amap.js search-text --key KEY --keywords 博物馆 [--city 杭州]
  node amap.js geocode --key KEY --address 杭州市西湖区
  node amap.js search-around --key KEY --location lng,lat --keywords 公园 | node -e "require('./amap.js').enrichWithDetails"

环境变量:
  AMAP_KEY - 高德 Web 服务 API Key（可替代 --key 参数）
    `);
    process.exit(0);
  }
  
  // 解析参数
  const opts = {};
  for (let i = 1; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith('--')) {
        opts[key] = next;
        i++;
      } else {
        opts[key] = true;
      }
    }
  }
  
  // 从环境变量或参数获取 Key
  opts.key = opts.key || process.env.AMAP_KEY;
  if (!opts.key) {
    console.error(JSON.stringify({ ok: false, error: '未提供高德 API Key，请使用 --key 参数或设置 AMAP_KEY 环境变量' }));
    process.exit(1);
  }
  
  try {
    let result;
    
    switch (command) {
      case 'search-around':
        if (!opts.location) {
          console.error(JSON.stringify({ ok: false, error: '周边搜索需要 --location 参数（格式：lng,lat）' }));
          process.exit(1);
        }
        result = await searchAround(opts);
        break;
        
      case 'search-text':
        if (!opts.keywords) {
          console.error(JSON.stringify({ ok: false, error: '关键字搜索需要 --keywords 参数' }));
          process.exit(1);
        }
        result = await searchText(opts);
        break;
        
      case 'geocode':
        if (!opts.address) {
          console.error(JSON.stringify({ ok: false, error: '地理编码需要 --address 参数' }));
          process.exit(1);
        }
        result = await geocode(opts);
        break;
        
      default:
        console.error(JSON.stringify({ ok: false, error: `未知命令: ${command}` }));
        process.exit(1);
    }
    
    // 如果是周边搜索或关键字搜索，尝试补充详情（评分/人均）
    // 除非指定了 --no-details 参数
    if ((command === 'search-around' || command === 'search-text') && result.ok && result.results && !opts.noDetails) {
      const withDetails = await enrichWithDetails(opts.key, result.results);
      result.results = withDetails;
    }
    
    console.log(JSON.stringify(result, null, 2));
    
  } catch (e) {
    console.error(JSON.stringify({ ok: false, error: e.message }));
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch(e => {
    console.error(JSON.stringify({ ok: false, error: e.message }));
    process.exit(1);
  });
}

module.exports = { searchAround, searchText, geocode, enrichWithDetails };
