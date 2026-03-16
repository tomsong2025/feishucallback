#!/bin/bash
# GitHub 推送脚本
# 使用方法：./push-to-github.sh YOUR_GITHUB_TOKEN

set -e

REPO_URL="https://github.com/tomsong2025/feishucallback.git"
TOKEN=$1

if [ -z "$TOKEN" ]; then
    echo "❌ 请提供 GitHub Token"
    echo ""
    echo "使用方法："
    echo "  ./push-to-github.sh ghp_xxxxxxxxxxxx"
    echo ""
    echo "获取 Token 步骤："
    echo "  1. 访问 https://github.com/settings/tokens"
    echo "  2. 点击 'Generate new token (classic)'"
    echo "  3. 勾选 'repo' 权限"
    echo "  4. 生成并复制 Token"
    exit 1
fi

echo "=========================================="
echo "推送到 GitHub"
echo "=========================================="
echo "仓库：$REPO_URL"
echo ""

cd /root/.openclaw/workspace/feishucallback

# 设置远程仓库（带 Token）
git remote set-url origin "https://${TOKEN}@github.com/tomsong2025/feishucallback.git"

echo "开始推送..."
git push -u origin main

echo ""
echo "=========================================="
echo "✅ 推送成功！"
echo "=========================================="
echo "仓库地址：https://github.com/tomsong2025/feishucallback"
echo ""
