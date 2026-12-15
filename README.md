# 墨读 Reader — Android APK 工程（WebView 套壳 + GitHub 云编译）

把 `reader-app` 的前端原型打包成可安装的安卓 APK，无需在本机安装 Android Studio，
用 GitHub Actions 免费云编译即可产出。已针对 OPPO Find N5 内外屏适配。

## 一、技术方案

| 项目 | 选型 | 说明 |
|---|---|---|
| 形态 | WebView 套壳 | 前端 H5 原样打包，开发快、体积最小 |
| JS 桥 | WebViewAssetLoader | 以 `https://appassets.androidplatform.net/assets/` 加载本地页，规避 `file://` 安全与同源问题，localStorage 正常 |
| 编译环境 | JDK 17 + AGP 8.6.1 + Gradle 8.7 | 当前稳定版本基线 |
| 云编译 | GitHub Actions（ubuntu-latest） | 公开仓库免费不限时长；私有仓库每月 2000 分钟额度 |
| ABI | 仅 arm64-v8a | Find N5 及主流机型均为 arm64，体积最小 |
| minSdk / targetSdk | 24 / 35 | 覆盖 Android 7.0 及以上 |

**产物体积预期：约 3–6 MB**（Debug 包，仅 arm64）。

## 二、已实现的关键能力

- ✅ 进度自动记忆 / 书签 / 排版设置本地持久化（localStorage）
- ✅ `<input type="file">` 导入本地 TXT/EPUB（onShowFileChooser）
- ✅ 折叠屏适配：Manifest 声明 `configChanges`，展开/折叠时 WebView 不重建；
  H5 按屏幕宽高比自动切换外屏单栏 / 内屏「常驻目录 + 居中正文」双区布局，切屏阅读位置连续
- ✅ 返回键：阅读页先回书架，书架页退出

## 三、云编译步骤（约 5 分钟）

1. 打开 GitHub，新建一个仓库（建议名 `modu-reader`，可设为 Public 以免费不限时长）。

2. 把本目录 `reader-apk` 下的**全部文件**上传到该仓库（包括隐藏的 `.github` 文件夹）。
   - 网页端：仓库页面 → `Add file` → `Upload files`，把文件拖进去提交。
   - 或命令行：
     ```
     cd reader-apk
     git init
     git remote add origin https://github.com/<你的用户名>/modu-reader.git
     git add .
     git commit -m "init"
     git branch -M main
     git push -u origin main
     ```

3. 推送后自动触发编译。到仓库页面点顶部 `Actions` 标签，
   看到 `Build 墨读 APK` 工作流跑完（绿色对勾，约 3–5 分钟）。

4. 点进这次运行，页面底部 `Artifacts` 区域有 `modu-reader-debug-apk`，
   下载后解压得到 `app-debug.apk`。

5. 把 APK 传到 Find N5 上安装（微信/QQ 传文件，或数据线拷贝后用文件管理器打开）。
   首次安装需在系统设置里允许「安装未知来源应用」。

## 四、无 GitHub 账号？本地编译备选

本机目前没有 Java / Android SDK / Gradle，无法直接编译。两个选择：
- 装 Android Studio（自带 JDK + SDK），打开本工程直接 Run；
- 或注册 GitHub（推荐，最省事，不占本机资源）。

## 五、已知限制 / 后续

- 当前是 **Debug 包**，可正常安装使用；正式发布需配置签名密钥（Release 包）。
- 在线书城/书源、划线批注、全文搜索、TTS 听书尚未加入，可后续迭代。
- TXT/EPUB 的**真实解析**（目前书籍为内置示例数据）需在前端接入解析库，属下一阶段。
- 若 30 天后 Artifact 过期，可在 Actions 里点 `Re-run jobs` 重新生成。

## 六、目录结构

```
reader-apk/
├── .github/workflows/build.yml      # 云编译工作流
├── app/
│   ├── build.gradle                 # 模块构建配置
│   ├── src/main/
│   │   ├── AndroidManifest.xml      # 权限 + configChanges + 折叠屏声明
│   │   ├── java/com/modu/reader/MainActivity.java  # WebView 宿主
│   │   ├── assets/                  # 前端页面（index.html/styles.css/app.js）
│   │   └── res/                     # 主题、图标、字符串
│   └── proguard-rules.pro
├── build.gradle / settings.gradle / gradle.properties
└── gradle/wrapper/gradle-wrapper.properties
```
