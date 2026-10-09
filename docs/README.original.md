# 照集 · 证件照工作台

中文证件照制作网站。照片和中间处理结果只在浏览器内存中使用，不上传服务器，不在浏览器持久化保存。

## 已实现

- 上传 JPG、PNG、WebP、AVIF（最大 30 MB），支持拖放；HEIC 提示转换。
- 一寸 25 × 35 mm、二寸 35 × 49 mm；拖动、缩放、旋转、水平翻转、构图参考线。
- 同源加载的 MediaPipe 人像识别；无法使用图形加速时，自动回退到 TensorFlow.js BodyPix 纯 CPU 模型。
- 白、蓝、红、浅蓝、灰、渐变蓝和自定义底色；擦除、恢复、上一笔撤销及边缘柔化。
- 肤色区域轻柔磨皮、亮度、对比度和冷暖调整；支持原图对比。
- 102 × 76 mm 四寸相纸及自定义尺寸；根据毫米尺寸自动旋转、居中排版。
- 默认 1 mm 边距、1 mm 间距，一寸 6 张、二寸 4 张；支持裁切标记。
- 300 / 600 DPI，导出 JPG、PNG、PDF、单张照片；提供浏览器直接打印。
- JPEG JFIF 和 PNG pHYs 写入实际导出 DPI；PDF 按相纸毫米尺寸写入 MediaBox。

## 打印

默认“4 寸”使用 102 × 76 mm。若相纸标注为 101.6 × 76.2 mm，请使用自定义尺寸。打印时选择相同纸张、实际大小或 100%，关闭适应纸张、页眉页脚和无边距自动放大。打印机可打印区域不同，应按设备设置边距。先试打一页并用尺子确认。

精度的像素数按 `round(mm / 25.4 * DPI)` 计算。增加导出 DPI 不会恢复原图中不存在的细节，页面会提示过低的有效像素密度。

## 开发

基于 React / TypeScript、Vinext 和 Canvas。沿用项目 scripts 中的开发与构建流程；包管理器为 pnpm。

核心照片与导出逻辑位于 `lib/photo-engine.ts`；工作台位于 `app/page.tsx`。

## 模型与许可

- MediaPipe Tasks Vision 0.10.32；SelfieSegmenter float16 v1，资源见 `public/vision`。
- TensorFlow.js 4.22.0，BodyPix 2.2.1；MobileNetV1 0.5 / stride 16 / quant2，资源见 `public/bodypix`。
- 模型与对应代码沿用 Apache 2.0，许可文件随资源保留。
- 示例照片为 AI 生成的虚构成年人物，不代表真实用户。

自动分割在复杂发丝和低对比度边界处可能需要画笔修整。本工具不提供证件审核保证，照片尺寸、背景和修图规则以办理机构要求为准。

## 验证

已通过 TypeScript 检查，验证物理排版边界与旋转、300/600 DPI 的 JPEG/PNG 信息和 CRC、PDF xref 和物理页面尺寸；浏览器中验证本地 CPU 人像识别、换底、自然美化、一寸/二寸切换和生成下载文件。未连接实际打印机。

可选 WebMCP 工具 `read_photo_layout`、`configure_photo_layout` 使用与界面相同的状态。当前浏览器环境未提供 document.modelContext，故此可选接口不能在该环境中实测，不影响正常用户界面。
