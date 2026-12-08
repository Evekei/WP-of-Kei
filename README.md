# H5 作品集

React + JavaScript 前端与 FastAPI 本地后端。当前实现本地作品集和项目管理，后续由本地资料导出独立托管的静态公开版。

## 文档导航

| 文档 | 用途 |
| --- | --- |
| [PRD.md](PRD.md) | 本地和公开版的阶段范围、发布边界与验收 |
| [DESIGN.md](DESIGN.md) | 作品集视觉、布局和交互 |
| [CURRENT.md](CURRENT.md) | 当前状态、验证结果和交接 |
| [AGENTS.md](AGENTS.md) | 开发约束和协作规则 |

## 启动本地作品集

需要 Python 3.10+ 和 Node.js 22.12+。在仓库根目录运行以下命令：

```powershell
python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
npm --prefix frontend run build
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

打开 [本地作品集](http://127.0.0.1:8000)，点击右上角的「管理项目」进入独立管理页，也可以直接打开 [项目管理](http://127.0.0.1:8000/manage)。默认资料、上传文件和运行日志保存在仓库根目录的 `.portfolio-data/`。备份或迁移时先关闭本地后端，再复制该目录。可通过 `PORTFOLIO_DATA_DIR` 指定其他数据目录。

本地构建前，将「末班地铁」放在 `examples_test/Subway game/`，将其封面放在 `frontend/public/covers/subway.jpg`，并将「星际快递」放在 `examples_test/spacexpress/`。星际快递需包含 `index.html` 和 `previews/campaign-chapter2.png`。这些游戏文件由 Git 忽略，备份时请另行保存。后端首次运行时导入两个案例和六个样例作为初始项目。

开发时可用 `python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir backend` 启动后端，让 Python 代码变更自动生效。在另一个终端执行 `npm.cmd --prefix frontend run dev`，打开 `http://127.0.0.1:8005`。前端开发和构建预览（`npm.cmd --prefix frontend run preview`）默认使用 8005 端口。Vite 将 `/api` 请求转发到本机 8000 端口。使用上面的普通启动命令时，修改后端代码后需重启服务。提交前运行 `python scripts/check-source-lines.py` 和 `npm --prefix frontend run build`。

## 管理和运行项目

前端开发与预览固定使用 8005，端口被占用时会提示错误。已有前端服务运行时直接打开 `http://127.0.0.1:8005`。页面提示 API 未连接时，确认后端已按上述命令在 8000 启动。

管理页滚动时，「返回作品集」固定在顶部，项目列表和操作栏也保持可见。宽屏在右侧保存、隐藏或删除项目，也可从下方目录跳到基本资料、简介、运行与关键文件或项目文件。窄屏可从顶部使用这些入口。

1. 点击「新建项目」，填写名称、简介、排序和精选顺序，按需填写项目文件夹的绝对路径。保存后可上传封面、照片和 Word 等附件，单文件上限 25 MB。
2. 仅展示的项目选择「仅展示」。可运行的项目选择 EXE、脚本或 Docker Compose。EXE 和脚本填写相对于项目目录的文件路径，支持 `.exe`、`.py`、`.ps1`。Compose 使用项目目录中的 `compose.yaml` 等标准配置文件，需本机 Docker 运行环境已启动。
3. Web 项目填写本机访问地址，例如 `http://127.0.0.1:3000`。进入项目详情先看静态资料，点击「运行」才启动。服务端口就绪后会在浏览器新标签页自动打开，并保留「打开项目」链接供再次访问或在浏览器拦截新标签页时使用。启动失败可查看详情反馈和 `.portfolio-data/logs/`。
4. 在「项目文件」上传封面、照片和附件，在「运行与关键文件」上传公开试用成品。两处都可拖放或点击选择。试用支持 ZIP 和可独立运行的 HTML（`.html` 或 `.htm`）。ZIP 内的试用入口填写包内相对路径，例如 `index.html`，然后点击「保存修改」。单文件 HTML 本身就是入口。

本地详情页可通过「运行」打开已上传的试用成品。ZIP 默认使用包根目录的 `index.html`，自定义入口使用保存的包内路径。已配置的直接运行链接、本地启动方式或内置体验优先。完整项目可以只配置本机项目目录和启动方式，独立使用「运行」。静态公开版继续通过「试用」展示导出的成品。

简介使用 Tiptap 所见即所得编辑器。选中文字可设置字号、文字颜色、粗体或斜体，也可设置小标题和列表。已创建的项目可在正文中粘贴、拖入或选择照片。点击「保存修改」后，详情页按相同格式展示；现有简介打开后可继续编辑。正文内的照片也可在「项目文件」里替换。

简介顶部复用 [Tiptap UI Components](https://github.com/ueberdosis/tiptap-ui-components/tree/799929bea4804c73767562b69f8acc2acdb8ac86) 的 Simple Editor 工具栏组件及图标。上游 MIT 许可证随源码保存在 `frontend/src/tiptap-ui/LICENSE`。

在「运行与关键文件」填写「直接运行链接」并保存后，详情页的「运行」会在新标签页打开该 HTTP 或 HTTPS 地址。清空链接并保存即可恢复原来的运行方式。

## 本地素材存储

上传后，封面和照片在对应框内显示缩略图，附件和试用成品在各自框内显示文件名。点击缩略图选择新文件，或把新文件拖到缩略图上，可替换该图。点击照片框上方的上传区，或把文件拖到框内的空白处，可继续添加照片。

默认使用作品集旁边的 `../Work presentation assets`，首次上传时自动建目录。可通过 `PORTFOLIO_ASSET_DIR` 指定其他目录，旧设置 `PORTFOLIO_ASSET_REPO` 仍可读取。

在本地管理页拖放、选择或移除素材，修改即时写入本地存储。封面和试用成品分别保存到 `cover/<项目ID>/` 和 `demo/<项目ID>/`。文件名使用上传 ID，管理页显示原文件名。替换和移除会更新当前引用，旧文件保留在本地目录。照片、普通附件及项目资料保存在 SQLite，早期存在 SQLite 的封面和 ZIP 仍可读。备份或迁移时一并保存数据库与素材目录。

## 导出静态 H5

在管理页操作栏勾选「隐藏项目」并保存，该项目及其文件会从后续离线 HTML 导出中排除，项目仍可在本地查看和编辑。取消勾选并保存后，下次导出会重新收录该项目。

「末班地铁」与「星际快递」固定仅供本地使用。静态导出始终排除这两个项目及其游戏和素材。

安装本地后端和前端依赖后，在仓库根目录运行 `python static-release/export.py`。脚本读取当前 SQLite 和素材目录，导出未隐藏的作品及它们当前引用的素材、内置体验和已上传的试用成品。导出时可以关闭 FastAPI。内置体验沿用上述样例构建输入。

用 `python -m http.server 8080 --bind 127.0.0.1 --directory static-release/site` 预览，然后访问 `http://127.0.0.1:8080/`。重新导出会替换 `site/`。

将 `static-release/site/` 的**内容**复制到独立的 GitHub 发布仓库根目录，使 `index.html` 位于仓库根目录。Cloudflare Pages 选择该仓库的 `main` 分支，框架预设选 None，构建命令留空，输出目录设为 `.`。发布包只需要静态托管。

## 目录和排查入口

- 作品集界面使用[小米 MiSans](https://hyperos.mi.com/font/zh/)；官方原版可变字体位于 `frontend/src/assets/MiSansVF.ttf`，许可协议随构建输出到 `fonts/MiSans-license.pdf`。

| 路径 | 职责 |
| --- | --- |
| `frontend/src/main.jsx` | 首页、精选拼贴、完整目录和页面入口 |
| `frontend/src/ManageProjects.jsx` | 独立管理页、项目表单与上传 |
| `frontend/src/ProjectView.jsx` | 静态资料、附件和按需运行 |
| `frontend/src/projects.json` | 首次初始化的项目清单 |
| `frontend/scripts/stage-examples.mjs` | 准备内置体验的静态文件 |
| `backend/main.py` | 本地 HTTP API 和已构建前端 |
| `backend/storage.py` | 项目和上传文件的 SQLite 持久化 |
| `backend/launcher.py` | EXE、脚本、Compose 启动及状态 |
| `static-release/` | 静态导出脚本、构建配置与独立站点成品 `site/` |
