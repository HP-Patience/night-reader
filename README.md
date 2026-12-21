<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="夜读 Night Reader：把亮白网页变成低眩光深色阅读空间">
</p>

<p align="center">
  <strong>在 Chrome 里打开任意白底网页，夜读会自动切换成低眩光深色界面；照片、视频与画布仍保持自然色彩。</strong><br>
  支持当前网站单独启停、亮度调节、快捷键和原生深色页面自动跳过，加载扩展后即可使用。
</p>

<p align="center">
  <a href="https://github.com/HP-Patience/night-reader/stargazers"><img src="https://img.shields.io/github/stars/HP-Patience/night-reader?style=flat-square&logo=github&label=stars&color=f2c879" alt="GitHub stars"></a>
  <a href="https://github.com/HP-Patience/night-reader/forks"><img src="https://img.shields.io/github/forks/HP-Patience/night-reader?style=flat-square&logo=github&label=forks&color=78c6a3" alt="GitHub forks"></a>
  <a href="https://github.com/HP-Patience/night-reader/issues"><img src="https://img.shields.io/github/issues/HP-Patience/night-reader?style=flat-square&label=issues&color=8e9bad" alt="GitHub issues"></a>
  <a href="https://github.com/HP-Patience/night-reader/commits/main"><img src="https://img.shields.io/github/last-commit/HP-Patience/night-reader?style=flat-square&label=last%20commit&color=8e9bad" alt="Last commit"></a>
  <a href="./manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-78c6a3?style=flat-square&logo=googlechrome&logoColor=white" alt="Chrome Manifest V3"></a>
</p>

## 一眼看效果

下面是用原创虚构示例页截取的真实 Chrome 运行效果。背景、导航、正文和栏位一起切换到深色，原创插画保留自然色彩；示例不包含第三方页面、照片、人物或商标。

<p align="center">
  <img src="./assets/screenshots/privacy-demo.png" width="100%" alt="原创虚构阅读页在夜读扩展下显示为深色模式，包含本地生成的夜间书桌插画">
</p>

控制面板可以快速切换当前网站、调节亮度，并决定是否跳过已经采用深色设计的页面。

<p align="center">
  <img src="./assets/screenshots/control-panel.png" width="356" alt="夜读扩展控制面板，包含当前网站开关、亮度滑杆和全局设置">
</p>

## 为什么用它

很多网页默认使用纯白背景，在夜间阅读时会产生明显眩光。夜读不要求网站提供深色主题，也不只是粗暴地把整页像素反色：

- 对页面整体应用夜间滤镜，正文、导航和表单一起变暗
- 对 `img`、`video`、`canvas` 做独立补偿，避免照片和图表被反色
- 检测网页原本是否已采用深色设计，减少重复处理
- 按域名记住暂停状态，同一个设置在刷新后仍然有效
- 所有偏好存储在 `chrome.storage.local`，不发送到服务器

## 功能

| 功能 | 说明 |
| --- | --- |
| 自动夜间模式 | 打开普通网页后自动生效，无需逐页操作 |
| 当前网站启停 | 遇到不兼容的网站，可以只暂停当前域名 |
| 网页排除列表 | 在「所有网站」下排除当前网页及其子路径，不影响同站其他路径 |
| 亮度调节 | 70% 到 100% 实时调整，默认 92% |
| 深色页面跳过 | 已经适配夜间的网站不会被再次反转 |
| 图片反色 | 默认保护图片、视频和画布的原色，也可让它们跟随网页反色 |
| 键盘快捷键 | Windows / Linux：`Alt+Shift+D`；macOS：`Command+Shift+D` |
| 检查更新 | 手动查询 GitHub Release，有新版时提供安装包下载 |
| 本地隐私 | 无账号、无统计；设置只保存在本地 |

## 安装

从 [GitHub Release](https://github.com/HP-Patience/night-reader/releases/latest) 下载 `night-reader-v*.zip` 并解压。也可以用 Git 获取源码：

```bash
git clone https://github.com/HP-Patience/night-reader.git
```

1. 在 Chrome 地址栏打开 `chrome://extensions/`
2. 打开右上角“开发者模式”
3. 点击“加载已解压的扩展程序”
4. 选择仓库目录 `night-reader`
5. 固定工具栏中的月亮图标，打开任意网页即可使用

如果 GitHub 下载的是 ZIP 包，请先解压，再选择解压后的 `night-reader` 文件夹。

## 使用

点击扩展图标后：

- 顶部的“当前网站”开关控制当前域名
- 拖动“亮度”调整夜间模式明暗
- “所有网站”可以全局暂停或恢复
- 展开「所有网站」下的「网页排除列表」，可排除当前 HTTP/HTTPS 网页及其子路径，也可移除已保存的规则。例如排除 `/news` 会同时跳过 `/news/article`，但不会跳过 `/newsroom`；列表不保存查询参数或锚点。
- “跳过深色页面”控制原生深色网站检测
- “图片反色”默认开启，补偿网页反色，让图片、视频和画布保持接近原色。关闭后，它们会跟随网页反色，文字和背景仍保持夜间模式。

扩展对 `http://`、`https://` 和允许访问的 `file://` 页面生效。

### 更新扩展

在弹窗底部点「检查更新」。发现新版时，点「下载更新」获取 GitHub Release 安装包。Chrome 不允许通过 ZIP 自动更新已解压扩展：解压后用新版文件覆盖原扩展目录，然后在 `chrome://extensions/` 点击原条目上的「重新加载」。保留原目录和扩展条目可保留本地设置，无需卸载旧版。

## 工作原理

```text
页面加载
  → 读取本地设置
  → 判断域名是否暂停
  → 检测页面是否本身就是深色
  → 注入夜间滤镜
  → 对图片、视频与画布进行色彩补偿
```

核心实现保持零构建步骤，修改文件后直接在 `chrome://extensions/` 中点击“重新加载”即可调试。

## 兼容与边界

- 适用于 Chrome 及使用 Chromium 内核并支持 Manifest V3 的浏览器
- `chrome://`、Chrome 应用商店等受保护页面不允许扩展注入
- 部分依赖 CSS 背景图、特殊混合模式或复杂 WebGL 的页面可能出现色彩偏差，可在弹窗中暂停当前网站
- 使用 `file://` 页面前，需要在扩展详情中开启“允许访问文件网址”

## 项目结构

```text
night-reader/
├── manifest.json          # Manifest V3 配置
├── background.js          # 安装初始化与快捷键
├── content.js             # 页面注入、状态管理和深色检测
├── night-mode.css         # 夜间滤镜与媒体保护
├── popup.html             # 扩展控制面板
├── popup.css
├── popup.js
├── icons/                 # 16 / 32 / 48 / 128 图标
└── assets/
    ├── readme/            # README 首屏视觉
    └── screenshots/       # 原创演示截图
```

## 隐私

夜读不收集浏览记录、页面内容或使用统计。只有手动点击「检查更新」时才会请求项目的公开 GitHub Releases API，不会发送当前网址或本地设置。扩展设置保存在浏览器本地，可以通过卸载扩展清除。

## 参与贡献

遇到兼容问题时，欢迎提交 Issue，并附上：

- 页面 URL 或可复现的页面类型
- Chrome 版本和操作系统
- 开启前后的截图
- 控制台中的相关报错

提交代码前请至少完成一次 `chrome://extensions/` 重新加载，并在白底文章页、深色网站和包含图片的页面各测试一次。
