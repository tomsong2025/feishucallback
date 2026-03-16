#!/bin/bash
# 飞书回调服务部署脚本

set -e

echo "=========================================="
echo "飞书回调服务部署脚本"
echo "=========================================="

DEPLOY_DIR="/opt/feishu-callback"
SERVICE_NAME="feishu-callback"
PORT=3000

# 1. 创建部署目录
echo "[1/6] 创建部署目录..."
sudo mkdir -p $DEPLOY_DIR
sudo chown $USER:$USER $DEPLOY_DIR

# 2. 检查 Node.js
echo "[2/6] 检查 Node.js..."
if ! command -v node &> /dev/null; then
    echo "❌ Node.js 未安装，请先安装 Node.js 18+"
    exit 1
fi
echo "✅ Node.js 版本：$(node -v)"

# 3. 复制代码
echo "[3/6] 复制代码..."
cp -r ./* $DEPLOY_DIR/

# 4. 安装依赖
echo "[4/6] 安装依赖..."
cd $DEPLOY_DIR
npm install

# 5. 创建 systemd 服务文件
echo "[5/6] 创建 systemd 服务..."
sudo tee /etc/systemd/system/$SERVICE_NAME.service > /dev/null <<EOF
[Unit]
Description=Feishu Callback Service
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$DEPLOY_DIR
ExecStart=$(which node) $DEPLOY_DIR/feishu-callback-server.js
Restart=always
RestartSec=10
Environment=PORT=$PORT
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

# 6. 启动服务
echo "[6/6] 启动服务..."
sudo systemctl daemon-reload
sudo systemctl enable $SERVICE_NAME
sudo systemctl start $SERVICE_NAME

# 检查服务状态
sleep 2
sudo systemctl status $SERVICE_NAME --no-pager

echo ""
echo "=========================================="
echo "✅ 部署完成！"
echo "=========================================="
echo "服务名称：$SERVICE_NAME"
echo "监听端口：$PORT"
echo "回调地址：http://your-server-ip:$PORT/feishu/callback"
echo ""
echo "常用命令："
echo "  sudo systemctl status $SERVICE_NAME    # 查看状态"
echo "  sudo systemctl restart $SERVICE_NAME   # 重启服务"
echo "  sudo systemctl stop $SERVICE_NAME      # 停止服务"
echo "  journalctl -u $SERVICE_NAME -f         # 查看日志"
echo ""
echo "下一步："
echo "  1. 配置 .env 文件（填入飞书应用凭证）"
echo "  2. 重启服务：sudo systemctl restart $SERVICE_NAME"
echo "  3. 在飞书后台配置 Request URL"
echo "=========================================="
