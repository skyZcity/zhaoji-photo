# 照集 · 证件照工作台

完整、可编辑的网站源码。上传人像照片，制作一寸或二寸证件照，换背景、调整构图与肤色，并排版到四寸相纸后下载或打印。

## 1. 本地运行

环境要求：**Node.js 22.13.0 或以上**，使用项目锁定的 **pnpm 11.25.0**。以下命令可在 macOS 终端使用，不需要全局安装 pnpm。

解压后进入包含 `package.json` 的 `zhaoji-photo` 文件夹：

```bash
cd zhaoji-photo
node --version
npx pnpm@11.25.0 install --frozen-lockfile
npx pnpm@11.25.0 dev
```

浏览器打开 **http://localhost:5173**。终端保持运行，按 `Ctrl+C` 结束。若端口已占用，以终端实际显示的地址为准。

第一次安装依赖需要联网。抠图模型、权重和 WASM 已放在项目的 `public/` 中，运行时从本网站加载，无需配置第三方抠图 API Key。正常证件照功能不需要数据库或登录。

这是需要本地开发服务器的网站项目，请通过上述地址访问；不能通过双击源码文件启动。如果没有 `node` 或 `npx` 命令，请先安装满足版本要求的 Node.js，再重新打开终端。

如果电脑已有 pnpm 11.25.0，也可以直接使用 `pnpm install --frozen-lockfile` 和 `pnpm dev`。不要同时维护 npm、Yarn 等其他包管理器生成的锁文件。

## 2. 构建与运行构建结果

```bash
npx pnpm@11.25.0 build
npx pnpm@11.25.0 start
```

`build` 生成 `dist/`。`start` 使用本地 Wrangler 运行构建结果，访问终端显示的地址，通常是 `http://127.0.0.1:8787`。这个命令只在本机启动服务，不会发布网站。

项目基于 React、TypeScript、Vinext / Vite 和浏览器 Canvas；保留了原项目的 Worker 构建结构。部署到其他平台时，需要为该平台配置兼容的运行方式，不能假定整份源码可直接当作普通静态 HTML 上传。

## 3. 使用方法

1. 上传 JPG、PNG、WebP 或 AVIF，单张不超过 30 MB。HEIC 请先转成 JPG 或 PNG。
2. 选择一寸或二寸，拖动照片调整构图；可缩放、旋转、翻转并显示参考线。
3. 选择背景颜色，等待本地人像识别；必要时使用擦除、恢复画笔修整边缘。
4. 调整轻柔磨皮、亮度、对比度与冷暖，或使用自然美化预设。
5. 选择相纸大小、间距、边距和裁切标记，确认排版预览。
6. 以 300 或 600 DPI 导出单张照片或排版文件，支持 JPG、PNG、PDF，也可直接打印。若浏览器未自动保存，点击页面上的“文件已准备好 · 点击保存到本机”。

照片和处理结果在浏览器内存中处理，不通过业务接口上传，也不持久保存在浏览器中；刷新或关闭页面会清除当前照片，请及时保存需要的结果。

## 4. 尺寸与打印

| 项目 | 本项目默认值 |
| --- | --- |
| 一寸照片 | 25 × 35 mm |
| 二寸照片 | 35 × 49 mm |
| 四寸相纸 | 102 × 76 mm，可自定义 |
| 默认边距 / 间距 | 1 mm / 1 mm |
| 默认排版数量 | 一寸 6 张；二寸旋转排版 4 张 |
| 导出精度 | 300 或 600 DPI |

若实际相纸为 101.6 × 76.2 mm，请在页面填写对应的自定义尺寸。打印时选择相同的纸张和“实际大小 / 100%”，关闭“适应纸张”、页眉页脚以及无边距自动放大；根据打印机的可打印范围设置边距。建议先试打一页并用尺子检查尺寸。

像素数按 `round(mm / 25.4 * DPI)` 计算。JPG 写入 JFIF 密度，PNG 写入 pHYs 密度，PDF 使用毫米换算后的物理页面尺寸。提高 DPI 不会恢复原照片中不存在的细节。

## 5. 主要代码位置

| 路径 | 用途 |
| --- | --- |
| `app/page.tsx` | 中文工作台界面、交互和状态 |
| `app/globals.css` | 页面样式与响应式布局 |
| `app/layout.tsx` | 页面语言、标题和布局 |
| `lib/photo-engine.ts` | 人像分割、图片处理、毫米排版与文件导出 |
| `components/ui/` | UI 组件 |
| `public/vision/` | MediaPipe 模型、WASM 和许可证 |
| `public/bodypix/` | BodyPix CPU 备用模型、权重和许可证 |
| `public/demo-portrait.png` | AI 生成的虚构成年人物示例图 |
| `build/` | 构建插件和 Worker 源码，必须保留 |
| `scripts/` | 开发、构建和运行脚本 |
| `pnpm-lock.yaml` | 锁定依赖版本，安装时应保留 |
| `EXPORT_MANIFEST.json` | 导出版本、文件列表及 SHA-256 校验值 |

## 6. 模型与许可

主要视觉依赖为 MediaPipe Tasks Vision 0.10.32、TensorFlow.js 4.22.0 和 BodyPix 2.2.1。使用 SelfieSegmenter float16 v1；不支持图形加速时回退到 MobileNetV1 0.5 / stride 16 / quant2 的 BodyPix CPU 模型。CPU 分割可能需要更长时间。

模型和对应代码沿用 Apache 2.0，相关许可文件位于 `public/vision/LICENSE`、`public/bodypix/LICENSE`。保留了原项目中的其他第三方许可与署名。示例照片为虚构成年人，不是真实用户的证件照。

## 7. 导出说明

这份导出来自已完成网站的 Git 版本 `bc7666ff3e0f9386f624d337a19a1c430a79de28`。保留应用代码、完整模型资源、依赖版本与原有构建结构，并只对导出副本进行了以下整理：

- 将 `install:ci` 改为跨平台的 `pnpm install --frozen-lockfile`，避免调用原本依赖 Linux 工具的安装入口。
- 保留构建需要的 `.openai/hosting.json`，移除原在线项目的身份字段；数据库和存储绑定仍为空。
- 增加本说明和导出清单。原 README 保存在 `docs/README.original.md`。
- 将 `*.tsbuildinfo` 加入忽略规则，排除已生成的 TypeScript 缓存。

压缩包不包含 `node_modules/`、Git 历史、构建产物、机器运行状态、日志、环境密钥文件。安装依赖后即可继续开发。不要删除 `build/` 或 `.openai/hosting.json`；开发和构建配置会读取它们。未打包 `.sites-runtime/`，干净解压后的项目会自动使用 portable 运行模式。

本次导出没有修改已发布网站。已有功能完成了 TypeScript、排版与导出元数据检查，以及浏览器中的人像分割、换底与图片下载验证。导出副本的构建核验记录见 `EXPORT_MANIFEST.json`。当前没有在 macOS 实机上执行安装，也没有连接实体打印机验证。

自动分割在复杂发丝、低对比度背景处可能需要画笔修整。证件用途允许的尺寸、背景和修图范围，请按办理机构要求选择；本工具不保证任何机构的审核结果。可选 WebMCP 接口在未提供 `document.modelContext` 的浏览器中不启用，不影响普通页面功能。
