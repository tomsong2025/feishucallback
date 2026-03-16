// 飞书卡片回调处理服务 - JSON 文件存储版本
const express = require('express');
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

// 从环境变量读取敏感信息（不要硬编码在代码中！）
const APP_ID = process.env.FEISHU_APP_ID || 'cli_a9164c81c0b89bb6';
const APP_SECRET = process.env.FEISHU_APP_SECRET || process.env.APP_SECRET || '';

if (!APP_SECRET) {
  console.warn('⚠️  警告：FEISHU_APP_SECRET 未设置，请通过环境变量配置');
}

// 数据文件路径
const dataPath = path.join(__dirname, 'submissions.json');

// 加载数据
let submissions = [];
try {
  if (fs.existsSync(dataPath)) {
    submissions = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    console.log('✅ 已加载历史数据:', submissions.length, '条记录');
  }
} catch (e) {
  console.log('⚠️ 无法加载历史数据，将创建新文件');
  submissions = [];
}

// 保存数据
function saveData() {
  fs.writeFileSync(dataPath, JSON.stringify(submissions, null, 2), 'utf8');
}

console.log('✅ 数据文件路径:', dataPath);

app.post('/feishu/callback', async (req, res) => {
  const body = req.body;
  
  try {
    const eventType = body.header?.event_type || body.type;
    const event = body.event || body;
    const action = event.action || body;
    const context = event.context || body;
    const operator = event.operator || body;
    
    console.log('事件类型:', eventType);
    
    // URL 验证
    if (eventType === 'url_verification' || body.type === 'url_verification') {
      res.json({ challenge: body.challenge });
      return;
    }
    
    // 卡片按钮点击（包括表单提交）
    if (eventType === 'card.action.trigger') {
      const userId = operator?.open_id || operator?.user_id;
      const chatId = context?.open_chat_id || context?.chat_id;
      const messageId = context?.open_message_id || context?.message_id;
      
      const formData = action.form_value || {};
      
      console.log('用户:', userId);
      console.log('收到数据:', formData);
      
      if (!userId || !messageId) {
        console.log('⚠️ 缺少用户 ID 或消息 ID');
        res.json({ code: 0, msg: 'success' });
        return;
      }
      
      // 检查是否已提交
      const existing = submissions.find(s => s.user_id === userId && s.message_id === messageId);
      
      if (existing) {
        console.log('⚠️ 用户已提交过，拒绝重复提交');
        console.log('提交时间:', new Date(existing.submit_time).toLocaleString());
        
        if (chatId) {
          await sendAlreadySubmittedMessage(chatId, existing.submit_time);
        }
        
        res.json({ code: 0, msg: 'success' });
        return;
      }
      
      // 记录提交
      const record = {
        id: submissions.length + 1,
        user_id: userId,
        message_id: messageId,
        chat_id: chatId || '',
        form_data: formData,
        submit_time: Date.now()
      };
      
      submissions.push(record);
      saveData();
      console.log('✅ 已记录到文件 (共', submissions.length, '条)');
      
      if (chatId) {
        // 1. 发送感谢消息
        await sendThankYouMessage(chatId, formData);
        
        // 2. 更新卡片
        if (messageId) {
          await updateCardToSubmitted(messageId, formData);
        }
      }
      
      res.json({ code: 0, msg: 'success' });
      return;
    }
    
    res.json({ code: 0, msg: 'success' });
  } catch (error) {
    console.error('处理失败:', error);
    res.status(500).json({ code: 500, msg: error.message });
  }
});

// 发送感谢消息
async function sendThankYouMessage(chatId, data) {
  try {
    const token = await getTenantAccessToken();
    
    const dataText = Object.entries(data)
      .map(([key, value]) => `${key}: ${value}`)
      .join('\n');
    
    const message = {
      "receive_id": chatId,
      "msg_type": "text",
      "content": JSON.stringify({
        "text": `✅ 提交成功！\n\n你的选择：\n${dataText}\n\n时间：${new Date().toLocaleString()}\n\n🔒 已记录，无法重复提交`
      })
    };
    
    await fetch('https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=chat_id', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(message)
    });
    
    console.log('已发送感谢消息');
  } catch (error) {
    console.error('发送消息失败:', error);
  }
}

// 发送已提交提示
async function sendAlreadySubmittedMessage(chatId, submitTime) {
  try {
    const token = await getTenantAccessToken();
    
    const timeStr = new Date(submitTime).toLocaleString('zh-CN');
    
    const message = {
      "receive_id": chatId,
      "msg_type": "text",
      "content": JSON.stringify({
        "text": `⚠️ 你已经提交过了！\n\n提交时间：${timeStr}\n\n每个用户只能提交一次，请勿重复提交。`
      })
    };
    
    await fetch('https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=chat_id', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(message)
    });
    
    console.log('已发送重复提交提示');
  } catch (error) {
    console.error('发送消息失败:', error);
  }
}

// 更新卡片为"已提交"状态
async function updateCardToSubmitted(messageId, data) {
  try {
    const token = await getTenantAccessToken();
    
    const choice = data.choice || data.user_choice || Object.values(data)[0] || '已提交';
    
    const submittedCard = {
      "config": { "wide_screen_mode": true },
      "header": {
        "template": "green",
        "title": { "content": "✅ 已提交", "tag": "plain_text" }
      },
      "elements": [
        {
          "tag": "div",
          "text": {
            "content": `✅ 感谢你的提交！\n\n你的选择：**${choice}**\n\n🔒 已记录，无法重复提交。`,
            "tag": "lark_md"
          }
        }
      ]
    };
    
    const response = await fetch(`https://open.feishu.cn/open-apis/im/v1/messages/${messageId}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        content: JSON.stringify(submittedCard)
      })
    });
    
    const result = await response.json();
    console.log('更新卡片结果:', result.code === 0 ? '成功' : '失败');
    return result;
  } catch (error) {
    console.error('更新卡片失败:', error);
    return null;
  }
}

// 获取 Token
async function getTenantAccessToken() {
  try {
    const response = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app_id: APP_ID, app_secret: APP_SECRET })
    });
    const result = await response.json();
    if (result.code === 0) {
      return result.tenant_access_token;
    }
    throw new Error(result.msg);
  } catch (error) {
    console.error('获取 Token 失败:', error);
    throw error;
  }
}

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// 查看所有提交记录
app.get('/submissions', (req, res) => {
  res.json({
    count: submissions.length,
    submissions: submissions.map(s => ({
      ...s,
      submit_time: new Date(s.submit_time).toLocaleString()
    }))
  });
});

// 统计信息
app.get('/stats', (req, res) => {
  const now = Date.now();
  const today = submissions.filter(s => now - s.submit_time < 86400000).length;
  const uniqueUsers = new Set(submissions.map(s => s.user_id)).size;
  
  res.json({
    total_submissions: submissions.length,
    today_submissions: today,
    unique_users: uniqueUsers
  });
});

// 导出数据
app.get('/export', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename=submissions.json');
  res.json(submissions);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('========================================');
  console.log('飞书回调服务已启动（JSON 文件存储）');
  console.log(`监听端口：${PORT}`);
  console.log(`回调地址：http://129.211.2.60/feishu/callback`);
  console.log(`数据文件：${dataPath}`);
  console.log('========================================');
  console.log('API 端点:');
  console.log(`  GET /health - 健康检查`);
  console.log(`  GET /submissions - 查看所有提交`);
  console.log(`  GET /stats - 统计信息`);
  console.log(`  GET /export - 导出数据`);
  console.log('========================================');
});
