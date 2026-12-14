# AI-Stream-Chat (A1 实时流式 AI 聊天系统)

基于 WebSocket 构建的文字版“电话”AI 对话系统，支持流式输出、用户插话打断、断点记录、空闲检测及多会话标签。

## 功能特性
- AI 主动发起会话
- 逐字流式输出
- 用户插话实时打断，记录打断位置和断点内容
- 结合断点与上下文继续回复
- 8 秒沉默自动询问
- 深色模式、多会话标签、时间戳、打字指示器

## 运行方法
```bash
npm install
node server.js
```

## 运行演示
![demo](demo.gif)

## AI 交流记录
![AI交流1](ai_chat_1.png)
![AI交流2](ai_chat_2.png)
![AI交流3](ai_chat_3.png)