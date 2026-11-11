# H5 作品集

React + JavaScript 作品集，配套 FastAPI。本地管理作品并生成发布包，云端独立提供公开浏览和项目体验。

## 文档导航

| 文档 | 用途 |
| --- | --- |
| [PRD.md](PRD.md) | 第一版范围、发布边界和验收 |
| [DESIGN.md](DESIGN.md) | 作品集视觉、容器、字号和横向交互 |
| [CURRENT.md](CURRENT.md) | 当前状态、验证结果和交接 |
| [AGENTS.md](AGENTS.md) | 开发约束和协作规则 |

## 本地预览 Demo

在仓库根目录运行：

```powershell
Set-Location frontend
npm ci
npm run dev
```

打开终端打印的本地地址。运行 `npm run build` 后，前端产物位于 `frontend/dist/`，可用 `npm run preview` 查看。Demo 使用本地作品目录。

构建前请将「星际快递」案例放在 `examples_test/spacexpress/`。构建脚本从该独立案例读取 `index.html` 和 `previews/campaign-chapter2.png`。

| 路径 | 职责与排查入口 |
| --- | --- |
| `frontend/src/main.jsx` | 居中顶栏、滚动栏目状态、首屏拼贴、完整目录和独立项目查看页 |
| `frontend/src/projects.js` | Demo 作品清单与封面路径 |
| `frontend/src/styles.css` | 字体、字号、容器、按钮及动效 |
| `frontend/samples/` | 六个静态样例页 |
| `frontend/scripts/stage-examples.mjs` | 将案例运行文件和样例复制到 Demo 的体验目录 |

## 后续目录

| 路径 | 职责与排查入口 |
| --- | --- |
| `frontend/src/public/` | 首页、完整目录和作品链接 |
| `frontend/src/admin/` | 本地上传、编辑、预览和发布操作 |
| `backend/app/local/` | 本地管理 API 和上传处理 |
| `backend/app/public/` | 云端只读 API 入口 |
| `backend/app/publishing/` | 公开字段导出、静态文件收集和发布包验证 |

实现后在这里维护本地启动、验证、发布命令和实际目录。出现体验页资源加载错误时，从项目入口、静态文件相对路径及发布包内容依次排查。
