#!/bin/bash
# ============================================================
# 「去哪玩」专家 - 一键部署脚本
# 用法: bash install.sh
# ============================================================
set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}   🎡 「去哪玩」专家 - 一键部署         ${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""

# ── 1. 检测环境 ──
echo -e "${YELLOW}[1/5] 检测环境...${NC}"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PLUGIN_SRC="$SCRIPT_DIR"
PLUGIN_DIR="/root/.codebuddy/plugins/marketplaces/experts/plugins/where-to-go-today"
MARKET_DIR="/root/.codebuddy/plugins/marketplaces/experts/plugins"
MARKET_FILE="/root/.codebuddy/plugins/marketplaces/experts/.codebuddy-plugin/marketplace.json"
SETTINGS_FILE="/root/.codebuddy/settings.json"

if [ ! -d "$PLUGIN_SRC" ]; then
    echo -e "${RED}❌ 未找到插件源文件: $PLUGIN_SRC${NC}"
    echo "   请确保 install.sh 与 where-to-go-today/ 在同一目录"
    exit 1
fi

if [ ! -f "$PLUGIN_SRC/.codebuddy-plugin/plugin.json" ]; then
    echo -e "${RED}❌ 插件包不完整，缺少 plugin.json${NC}"
    exit 1
fi

echo -e "${GREEN}   ✓ 插件源文件完整${NC}"

# ── 2. 复制插件文件 ──
echo -e "${YELLOW}[2/5] 安装插件文件...${NC}"

mkdir -p "$MARKET_DIR"
mkdir -p "$(dirname "$MARKET_FILE")"

if [ -d "$PLUGIN_DIR" ]; then
    echo "   覆盖已有安装..."
    rm -rf "$PLUGIN_DIR"
fi

cp -r "$PLUGIN_SRC" "$PLUGIN_DIR"
echo -e "${GREEN}   ✓ 插件已安装到 $PLUGIN_DIR${NC}"

# ── 3. 注册到市场 ──
echo -e "${YELLOW}[3/5] 注册到专家市场...${NC}"

if [ ! -f "$MARKET_FILE" ]; then
    echo '{"name":"experts","description":"Expert marketplace","plugins":[]}' > "$MARKET_FILE"
fi

# 检查是否已注册
if grep -q '"where-to-go-today"' "$MARKET_FILE" 2>/dev/null; then
    echo -e "${GREEN}   ✓ 市场已注册${NC}"
else
    python3 -c "
import json
with open('$MARKET_FILE', 'r') as f:
    data = json.load(f)
data['plugins'].append({'name': 'where-to-go-today', 'source': './plugins/where-to-go-today'})
with open('$MARKET_FILE', 'w') as f:
    json.dump(data, f, ensure_ascii=False)
" 2>/dev/null || {
    echo -e "${RED}   ⚠  Python 不可用，请手动注册插件${NC}"
}
    echo -e "${GREEN}   ✓ 已注册到市场${NC}"
fi

# ── 4. 启用插件 ──
echo -e "${YELLOW}[4/5] 启用插件...${NC}"

if [ ! -f "$SETTINGS_FILE" ]; then
    echo '{"enabledPlugins":{}}' > "$SETTINGS_FILE"
fi

if grep -q '"where-to-go-today@experts"' "$SETTINGS_FILE" 2>/dev/null; then
    echo -e "${GREEN}   ✓ 插件已启用${NC}"
else
    python3 -c "
import json
with open('$SETTINGS_FILE', 'r') as f:
    data = json.load(f)
if 'enabledPlugins' not in data:
    data['enabledPlugins'] = {}
data['enabledPlugins']['where-to-go-today@experts'] = True
with open('$SETTINGS_FILE', 'w') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
" 2>/dev/null || {
    echo -e "${RED}   ⚠  Python 不可用，请手动启用插件${NC}"
}
    echo -e "${GREEN}   ✓ 插件已启用${NC}"
fi

# ── 5. 配置提示 ──
echo -e "${YELLOW}[5/5] 配置检查...${NC}"

CONFIG_EXAMPLE="$PLUGIN_DIR/scripts/config.example.json"
CONFIG_FILE="$PLUGIN_DIR/scripts/config.json"

if [ ! -f "$CONFIG_FILE" ]; then
    echo -e "${YELLOW}   ⚠ 未检测到配置文件${NC}"
    echo ""
    echo "   使用前请配置："
    echo "   1. 高德地图 Web API Key（免费申请：https://console.amap.com/dev/key/app）"
    echo "   2. 复制配置模板："
    echo "      cp $CONFIG_EXAMPLE $CONFIG_FILE"
    echo "   3. 编辑 $CONFIG_FILE，填入你的高德 API Key"
    echo ""
else
    echo -e "${GREEN}   ✓ 配置文件已存在${NC}"
fi

# ── 完成 ──
echo ""
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}   ✅ 部署完成！${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "   使用方式："
echo "   在 CodeBuddy 中说「去哪玩」即可"
echo ""
echo "   试试这些："
echo "   · 周末去哪玩"
echo "   · 附近有什么好玩的"
echo "   · 推荐今天的出游计划"
echo "   · 带娃去哪玩"
echo ""
