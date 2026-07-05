# 「去哪玩」智能出游推荐师

专治「不知道去哪玩」。收集出行偏好 → 搜索附近景点/娱乐 → 综合评分推荐 Top3 → 一键团购下单。

支持 **本地周边游 + 全国游** 双模式，覆盖公园、博物馆、电影院、KTV、密室逃脱等全品类娱乐推荐。

## 🚀 快速开始

```bash
git clone https://github.com/zyhfight/where-to-go-today.git /tmp/wtgt && bash /tmp/wtgt/install.sh
```

然后对 CodeBuddy 说：**「去哪玩」** 或 **「周末去哪」**

## 📦 手动安装

```bash
git clone https://github.com/zyhfight/where-to-go-today.git
cd where-to-go-today
bash install.sh
```

`install.sh` 自动完成：环境检测 → 复制插件 → 注册市场 → 启用插件。

## 🎡 使用方式

### 本地周边推荐

说「去哪玩」或「附近有什么好玩的」即可触发推荐流程。

### 全国游推荐

说「推荐国内游」「去北京玩」「想去成都」即可触发全国游推荐。

### 场景识别

| 说这话 | 推荐场景 |
|--------|---------|
| `周末去哪玩` | 本地周边：公园、博物馆、景点、商圈 |
| `晚上去哪玩` | 本地周边：电影院、KTV、密室逃脱、剧本杀 |
| `带娃去哪玩` | 本地周边：动物园、科技馆、儿童乐园 |
| `下雨去哪玩` | 本地周边：电影院、商场、美术馆（室内）|
| `推荐国内游` | 全国游：北京、成都、西安、杭州、重庆、厦门、苏州、南京 |
| `去北京玩` | 全国游：指定城市搜索 |
| `约会去哪` | 本地周边：咖啡馆、电影院、公园、小众景点 |

## ⚙️ 配置说明

### 高德地图 Web API Key（推荐配置）

本插件优先使用高德地图 POI 数据，免费额度充足，无需企业资质。

1. 访问 [高德开放平台](https://console.amap.com/dev/key/app) 注册并申请 **Web 服务 API** Key
2. 复制配置模板：

```bash
cp scripts/config.example.json scripts/config.json
```

3. 编辑 `scripts/config.json`，填入你的高德 API Key：

```json
{
  "amap": {
    "key": "你的高德Web服务API_Key"
  }
}
```

4. 重启对话即可使用

### 不配置 Key 会怎样？

未配置高德 Key 时，插件会提示配置，暂不推荐。

## 📊 评分算法

| 因子 | 权重 | 说明 |
|------|------|------|
| 评分 | 30% | 高德/美团评分归一化 |
| 距离 | 30% | 越近越高（20000m 为满分基准）|
| 价格匹配 | 20% | 免费/符合预算加分 |
| 场景匹配 | 20% | 符合当前场景加分 |

## 📁 文件说明

```
where-to-go-today/
├── .codebuddy-plugin/plugin.json   # 插件清单
├── agents/where-to-go-today.md     # 专家提示词（核心）
├── scripts/
│   ├── recommend.js                # 推荐引擎（双数据源调度+评分）
│   ├── amap.js                    # 高德地图 Web API 封装
│   ├── config.json                # 配置（含 API Key，不入 git）
│   └── config.example.json        # 配置模板
├── docs/                           # 文档
├── install.sh                      # 一键部署脚本
└── README.md
```

## 🔄 数据源降级策略

```
推荐请求
  ├─ 高德 POI 搜索（主数据源）
  │   ├─ 成功且有结果 → 使用高德数据
  │   ├─ 无结果 → 自动切换美团 POI
  │   └─ 调用失败 → 自动切换美团 POI
  └─ 美团 POI 搜索（备用，预留）
      ├─ 成功 → 使用美团数据（支持团购下单）
      └─ 失败 → 返回错误提示
```

## 🆚 与「今天吃什么」对比

| 维度 | 今天吃什么 | 去哪玩 |
|------|-----------|--------|
| 推荐对象 | 餐厅/外卖 | 景点/娱乐活动 |
| 数据源 | 美团 POI + 美团联盟 | 高德 POI + 美团 POI（预留）|
| 下单 | 支持餐饮团购 | 预留景点门票团购 |
| API 依赖 | 美团设备 Token | 高德 Web API Key（免费）|
| 企业资质 | 需要（美团联盟）| 不需要（高德免费）|

## 📝 开发计划

- [x] v1.0 - 高德 POI 搜索 + 场景识别 + Top3 推荐
- [ ] v1.1 - 接入美团 POI 搜索，实现双数据源
- [ ] v1.2 - 实时活动抓取（展览/音乐会/市集）
- [ ] v2.0 - 天气感知推荐（接入高德天气 API）
- [ ] v2.1 - 景点门票团购下单
- [ ] v3.0 - 多城市支持 + 行程规划

## 📄 License

MIT

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

---

**作者**：zyhfight  
**仓库**：https://github.com/zyhfight/where-to-go-today
