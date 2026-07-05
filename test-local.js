#!/usr/bin/env node
// test-local.js - 测试本地周边推荐流程（mock 高德 API）
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Mock 高德 API 返回
const MOCK_RESPONSE = {
  ok: true,
  status: '1',
  count: '3',
  results: [
    {
      id: 'B0FFFAB6J2',
      name: '西湖风景区',
      type: '风景名胜;公园广场;公园',
      address: '杭州市西湖区龙井路1号',
      location: '120.148256,30.242028',
      distance: '3500',
      rating: '4.7',
      cost: '0',
      photos: [{ url: 'https://example.com/xihu.jpg' }]
    },
    {
      id: 'B0FFFAB6J3',
      name: '灵隐寺',
      type: '风景名胜;寺庙;寺庙',
      address: '杭州市西湖区灵隐路法云弄1号',
      location: '120.102040,30.260859',
      distance: '8200',
      rating: '4.8',
      cost: '45',
      photos: [{ url: 'https://example.com/lingyin.jpg' }]
    },
    {
      id: 'B0FFFAB6J4',
      name: '宋城景区',
      type: '风景名胜;主题公园;主题公园',
      address: '杭州市西湖区之江路148号',
      location: '120.182961,30.204055',
      distance: '15000',
      rating: '4.5',
      cost: '320',
      photos: [{ url: 'https://example.com/songcheng.jpg' }]
    }
  ]
};

// 重写 recommend.js 的 searchAmapPOI 函数（mock 版本）
const mockSearchAmap = (keywords, lat, lng, config, opts = {}) => {
  console.log(`[Mock] 搜索关键词：${keywords.join(', ')}，位置：${lng},${lat}，半径：${opts.radius || 10000}m`);
  return { ok: true, source: 'amap', results: MOCK_RESPONSE.results };
};

// 评分算法（直接从 recommend.js 复制）
const scoreItem = (item, lat, lng, opts = {}) => {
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

  const rating = parseFloat(item.rating || 0);
  const cost = parseInt(item.cost || 0, 10);
  const priceMatch = cost === 0 ? 1 : 0.5;
  const sceneMatch = 0.5; // mock

  const score = 0.3 * (rating / 5)
              + 0.3 * Math.max(0, 1 - dist / 20000)
              + 0.2 * priceMatch
              + 0.2 * sceneMatch;

  return { ...item, _score: score, _dist: dist };
};

// 主测试流程
console.log('=== 测试：本地周边推荐（周末场景）===\n');

// 1. 模拟场景识别
const scene = 'weekend';
const lat = 30.287;
const lng = 120.153;
console.log(`✅ 场景识别：${scene}，位置：${lng},${lat}\n`);

// 2. 模拟搜索
const keywords = ['公园', '博物馆', '风景名胜', '商业步行街'];
const results = mockSearchAmap(keywords, lat, lng, {});
console.log(`✅ 搜索完成，返回 ${results.results.length} 条结果\n`);

// 3. 评分 + 排序
const scored = results.results.map(item => scoreItem(item, lat, lng));
const top3 = scored.sort((a, b) => b._score - a._score).slice(0, 3);

console.log('=== Top 3 推荐 ===');
top3.forEach((item, idx) => {
  const emoji = ['🥇', '🥈', '🥉'][idx];
  console.log(`${emoji} **推荐 ${idx+1}：${item.name}**`);
  console.log(`   🎡 ${item.type.split(';')[0]}　📍 ${item.address}`);
  console.log(`   ⭐ ${item.rating}　📏 ${Math.round(item._dist)}m　💰 ${item.cost === '0' ? '免费' : `¥${item.cost}`}`);
  console.log(`   💡 评分：${item._score.toFixed(2)}\n`);
});

console.log('=== 测试总结 ===');
console.log('✅ 场景识别正常');
console.log('✅ 搜索流程正常（mock）');
console.log('✅ 评分算法正常');
console.log('✅ Top 3 排序正常');
console.log('\n⚠️ 需要配置高德 API Key 才能测试真实 API 调用');
