# 飞书卡片回调服务

飞书交互式卡片回调处理服务，支持 Form 表单提交、防重复提交、数据持久化存储。

## 功能特性

- ✅ **Form 表单处理** - 支持飞书 Form 容器表单提交
- ✅ **按钮式卡片** - 支持普通按钮交互
- ✅ **防重复提交** - 每个用户对每张卡片只能提交一次
- ✅ **数据持久化** - JSON 文件存储，重启不丢失
- ✅ **卡片自动更新** - 提交后卡片变为"已提交"状态
- ✅ **统计导出** - 查看统计数据，导出提交记录

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 文件，填入你的飞书应用凭证
```

### 3. 启动服务

```bash
node feishu-callback-server.js
```

### 4. 配置飞书后台

1. 登录 [飞书开放平台](https://open.feishu.cn/)
2. 进入应用管理 → 你的应用
3. **事件订阅** → 配置 Request URL
   ```
   Request URL: http://你的服务器 IP/feishu/callback
   验证 Token: feishu_callback_token_2026
   ```
4. **订阅事件**：
   - ✅ 卡片按钮点击 (`card.action.trigger`)
   - ✅ 表单提交 (`form.submit`)
5. **发布应用版本**

## 部署

### 自动部署

```bash
chmod +x deploy.sh
./deploy.sh
```

### 手动部署

```bash
# 1. 上传代码到服务器
scp -r * user@your-server:/opt/feishu-callback

# 2. 安装依赖
cd /opt/feishu-callback
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env

# 4. 启动服务
node feishu-callback-server.js &

# 或使用 PM2
pm2 start feishu-callback-server.js --name feishu-callback
pm2 save
pm2 startup
```

### Nginx 配置

```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    location /feishu/callback {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        client_max_body_size 10M;
    }
    
    location / {
        proxy_pass http://127.0.0.1:3000;
    }
}
```

## API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/feishu/callback` | POST | 飞书回调入口 |
| `/health` | GET | 健康检查 |
| `/submissions` | GET | 查看所有提交记录 |
| `/stats` | GET | 统计信息 |
| `/export` | GET | 导出数据（JSON） |

## 使用示例

### 发送评价卡片

```javascript
const card = {
  "config": { "update_multi": true },
  "i18n_header": {
    "zh_cn": {
      "title": { "content": "【服务评价】", "tag": "plain_text" },
      "template": "yellow"
    }
  },
  "i18n_elements": {
    "zh_cn": [
      { "tag": "markdown", "content": "请评价我们的服务：" },
      {
        "tag": "form",
        "name": "eval_form",
        "elements": [
          {
            "tag": "column_set",
            "columns": [
              {
                "tag": "column",
                "weight": 1,
                "elements": [{ "tag": "markdown", "content": "**整体评分**" }]
              },
              {
                "tag": "column",
                "weight": 2,
                "elements": [
                  {
                    "tag": "select_static",
                    "placeholder": { "content": "请选择", "tag": "plain_text" },
                    "options": [
                      { "text": { "content": "⭐⭐⭐⭐⭐" }, "value": "5" },
                      { "text": { "content": "⭐⭐⭐⭐" }, "value": "4" },
                      { "text": { "content": "⭐⭐⭐" }, "value": "3" }
                    ],
                    "name": "rating"
                  }
                ]
              }
            ]
          },
          {
            "tag": "column_set",
            "columns": [
              {
                "tag": "column",
                "elements": [
                  {
                    "tag": "button",
                    "text": { "content": "提交", "tag": "plain_text" },
                    "type": "primary",
                    "form_action_type": "submit",
                    "name": "btn_submit"
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
};
```

### 查看提交数据

```bash
# 查看所有提交
curl http://localhost:3000/submissions

# 查看统计
curl http://localhost:3000/stats

# 导出数据
curl http://localhost:3000/export -o submissions.json
```

## 数据结构

### 提交记录

```json
{
  "id": 1,
  "user_id": "ou_xxxxx",
  "message_id": "om_xxxxx",
  "chat_id": "oc_xxxxx",
  "form_data": {
    "rating": "5"
  },
  "submit_time": 1773668000000
}
```

### 统计信息

```json
{
  "total_submissions": 100,
  "today_submissions": 15,
  "unique_users": 50
}
```

## 配置说明

### 环境变量 (.env)

```bash
# 飞书应用凭证
FEISHU_APP_ID=cli_xxxxxxxxxxxxx
FEISHU_APP_SECRET=xxxxxxxxxxxxxxxxxxxxx

# 服务配置
PORT=3000
VERIFY_TOKEN=feishu_callback_token_2026

# 数据文件路径
DATA_FILE=submissions.json
```

## 故障排查

### 日志查看

```bash
# 实时查看日志
tail -f /var/log/feishu-callback.log

# 查看最近 100 行
tail -n 100 /var/log/feishu-callback.log
```

### 常见问题

**1. 签名验证失败**
- 确认飞书后台的验证 Token 与 `.env` 中一致
- 确认系统时间准确

**2. 收不到回调**
- 检查飞书后台 Request URL 是否正确
- 检查服务器防火墙/安全组是否开放端口
- 查看飞书后台事件订阅日志

**3. 卡片不更新**
- Form 容器卡片可能不支持原地更新
- 使用发送新卡片的方式替代

## 许可证

MIT

## 作者

Tom Song

## 更新日志

### v1.0.0 (2026-03-16)
- ✅ 初始版本
- ✅ Form 表单处理
- ✅ 防重复提交
- ✅ JSON 文件存储
- ✅ 卡片自动更新
