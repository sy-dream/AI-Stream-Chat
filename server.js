const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

// 创建 HTTP 服务器，托管前端页面
const server = http.createServer((req, res) => {
    const filePath = path.join(__dirname, req.url === '/' ? 'index.html' : req.url);
    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('Not Found');
            return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(data);
    });
});

const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
    console.log('🔗 新客户端已连接');

    let streamTimer = null;      // 当前流式输出的定时器
    let currentFullReply = '';   // 当前这轮AI完整回复文本
    let sentLength = 0;          // 已经发送的字符长度（用来记录打断位置）
    let idleTimer = null;        // 沉默检测定时器

    // 主动发起对话 + 开启沉默检测
    function startAIGreeting() {
        sendStream('你好！这里是文字版AI电话，我已经准备好了，请随时说话，或者在我说话时随时打断我！');
    }

    // 重置沉默检测器（8秒不说话就主动问）
    function resetIdleTimer() {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
            sendStream('喂？你还在吗？怎么没有声音了呀？');
        }, 8000);
    }

    // 核心：慢速流式发送一段话
    function sendStream(text) {
        // 如果上一段还没说完，先打断它并通知前端
        if (streamTimer) {
            clearInterval(streamTimer);
            const interruptedPart = currentFullReply.slice(0, sentLength);
            ws.send(JSON.stringify({
                type: 'interrupted',
                breakpoint: interruptedPart,
                index: sentLength
            }));
        }

        currentFullReply = text;
        sentLength = 0;

        // 通知前端：AI开始打字了
        ws.send(JSON.stringify({ type: 'typing_start' }));

        // 每 90 毫秒蹦一个字，足够用户插话打断
        streamTimer = setInterval(() => {
            if (sentLength < currentFullReply.length) {
                ws.send(JSON.stringify({
                    type: 'chunk',
                    content: currentFullReply[sentLength]
                }));
                sentLength++;
            } else {
                clearInterval(streamTimer);
                streamTimer = null;
                ws.send(JSON.stringify({ type: 'typing_end' }));
            }
        }, 90);
    }

    // 连接建立后，AI先开口
    startAIGreeting();
    resetIdleTimer();

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);

            if (data.type === 'user_message') {
                resetIdleTimer(); // 用户说话了，重新计时

                // 如果AI正在说话，记录打断位置并强制中断
                if (streamTimer) {
                    clearInterval(streamTimer);
                    const interruptedPart = currentFullReply.slice(0, sentLength);
                    ws.send(JSON.stringify({
                        type: 'interrupted',
                        breakpoint: interruptedPart,
                        index: sentLength
                    }));
                    streamTimer = null;

                    // 结合上下文与打断位置，生成新回复
                    const newReply = `好的，我听到你打断我并说了：“${data.text}”。刚才我的话断在了“${interruptedPart}”这里，现在我顺着你的新话题继续聊！`;
                    sendStream(newReply);
                } else {
                    // 正常回复
                    const normalReply = `收到你的消息：“${data.text}”。这是来自 AI 的流式回复，你可以随时打断我哦！`;
                    sendStream(normalReply);
                }
            }
        } catch (e) {
            console.error('消息解析失败:', e);
        }
    });

    ws.on('close', () => {
        console.log('❌ 客户端已断开');
        if (streamTimer) clearInterval(streamTimer);
        if (idleTimer) clearTimeout(idleTimer);
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`🚀 服务器已启动：http://localhost:${PORT}`);
});