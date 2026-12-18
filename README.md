<div align="center">
  <img src="src-tauri/icons/icon.png" width="96" height="96" alt="尘光 Lumina Particles" />
  <h1>尘光 · Lumina Particles</h1>
  <p><b>拖入任意照片，1 秒化为 10 万颗可交互 3D WebGL 粒子</b></p>
  <p>Transform any photo into 100,000 interactive 3D WebGL particles — 100% local, zero uploads.</p>

  <p>
    <a href="https://lazybot114514.github.io/lumina-particles/"><b>✨ 在线零安装试玩 / Live Demo</b></a>
    &nbsp;&nbsp;|&nbsp;&nbsp;
    <a href="https://github.com/lazybot114514/lumina-particles/releases"><b>📥 下载 Windows (.exe) / Android (.apk)</b></a>
    &nbsp;&nbsp;|&nbsp;&nbsp;
    <a href="#快速开始-quick-start"><b>🚀 本地开发</b></a>
  </p>
</div>

---

## ✨ 实机效果 / Preview

<p align="center">
  <img src="docs/preview-butterfly.png" width="88%" alt="100,000 particles butterfly preview" />
</p>
<p align="center">
  <img src="docs/preview-eclipse.png" width="88%" alt="9:16 portrait eclipse preview" />
</p>

## 🌟 核心特性 / Features

- **极简 1 步体验**：拖入或选择任意本地照片（JPG / PNG / WebP），1 秒生成最高 **15 万颗 GPU 加速 3D 粒子**。
- **100% 本地隐私安全**：所有像素采样、WebGL 渲染与视频录制均在你的设备本地完成，照片绝不上传任何服务器。
- **4 种实时特效模式**：
  - **星尘聚拢**：漫天银河旋涡 2.4 秒聚拢成你的照片；
  - **3D 浮雕**：按明暗与边缘轮廓自动拉出立体景深，支持 360° 拖拽旋转与滚轮缩放；
  - **指尖星海**：鼠标或手指划过即可拨动粒子波纹并自然回弹；
  - **风沙消散**：3D 噪声风场中化作光尘随风飘散。
- **一键导出短视频 & 静帧**：
  - 支持 **`9:16`（抖音/小红书竖屏）**、`1:1`、`16:9` 与全屏画幅切换；
  - 一键自动运镜录制 **8 秒高清短视频**（星尘聚拢 → 3D 环绕 → 流光消散），也支持一键保存高清 PNG 静帧；
  - 快捷键 **`H`** 一键隐藏全部界面按钮，纯净录屏。

---

## 📥 下载使用 / Download

前往本仓库右侧 **[Releases](../../releases)** 页面直接下载：

| 平台 | 文件名 | 说明 |
| :--- | :--- | :--- |
| **Windows 便携版** | `Lumina-Particles-Portable-Windows-x64.exe` | 约 8 MB，Tauri v2 构建，绿色免安装双击即用 |
| **Windows 安装版** | `Lumina-Particles-Setup-Windows-x64.exe` | 标准 Windows 安装向导 |
| **Android** | `Lumina-Particles-Android.apk` | Android 8.0+，Capacitor 原生封装，支持系统分享/保存 |

> 所有安装包均由本仓库 GitHub Actions 公开源码自动构建，可在 `Actions` 标签页完整溯源构建日志。由于开源项目未使用付费商业签名证书，Windows / Android 首次安装时可能会提示“未知发布者”，确认放行即可。

---

## 🚀 快速开始 / Quick Start

```bash
# 安装依赖
npm install

# 启动本地 Web 开发服务
npm run dev

# 构建生产静态包（输出至 dist/）
npm run build
```

### 桌面端与移动端本地构建（可选）
- **Windows (Tauri v2)**：安装 Rust 后运行 `npx @tauri-apps/cli@^2 build`
- **Android (Capacitor)**：安装 JDK 21 与 Android SDK 后运行 `npm run build && npx cap sync android`，在 `android/` 目录执行 `./gradlew assembleRelease`

---

## ⚙️ 如何自动发布 `.exe` 与 `.apk`

本仓库已内置两套 GitHub Actions 自动化流水线：

1. **自动构建并发布 Windows `.exe` + Android `.apk`**（`.github/workflows/release.yml`）：
   - 方式一：推送版本号标签（如 `git tag v1.0.0 && git push origin v1.0.0`），约 5–8 分钟后自动在 **Releases** 页面生成 `.exe` 与 `.apk`。
   - 方式二：直接在 GitHub 仓库顶部点 **Actions → Release Windows (.exe) & Android (.apk) → Run workflow** 一键触发。
2. **免费部署在线网页试玩版**（`.github/workflows/pages.yml`）：
   - 在仓库 **Settings → Pages → Source** 选择 **GitHub Actions**，每次推送到 `main` 分支后自动部署在线 Demo。

---

## 📄 开源协议 / License

[MIT License](LICENSE)
