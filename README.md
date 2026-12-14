# 共创孢子 · CoSpore

致敬《孢子 (Spore)》的多人共创进化小游戏（手机微信 & 电脑全端适配）。

## 核心玩法
- **三阶段进化**：原始细胞池 → 陆地生物（四大地貌 + 中央公共安全区与 5 阶全服创世奇观）→ 部落阶段（繁育小屋自动孵族人、社交图腾、尖刺哨塔、部落奇观、4 座邻邦朋友部落）。
- **可视化生物进化编辑器 + AI 孢子百科**：支持手动拼装部位，也支持一键复制 Prompt 给任意 AI（DeepSeek / 豆包 / ChatGPT / Claude / Gemini）生成或魔改新物种，投放进共享生态世界。

## Vercel 一键部署与云端存档
1. 将本仓库导入 [Vercel](https://vercel.com/new) 并点击 **Deploy**（零配置即可直接运行）。
2. 如需 10 位朋友永久共享孢子百科存档：在 Vercel 项目页点击 **Storage → Create Database → Upstash Redis** 并绑定到项目，重新部署一次即可自动生效（代码自动识别 `UPSTASH_REDIS_REST_URL` / `KV_REST_API_URL`）。
