# CreatorMind

CreatorMind 是面向知识型内容创作的工作台，将素材检索、AI 写作、证据核查、图解制作和社区交流放在同一个项目中。用户可以直接使用共享素材，也可以上传自己的资料，再将生成结果编辑、保存和导出。

典型流程：**选择素材 → 检索资料 → 生成文章 → 核查与编辑 → 保存作品 → 制作图解或导读 → 分享到广场**。

## 功能介绍

| 模块 | 主要功能 |
| --- | --- |
| 创作工作台 | 统一访问各创作模块，查看最近资料；侧边导航支持收起和展开 |
| 素材库 | 上传文字型 PDF、Markdown、TXT、PNG、JPEG、WebP，查看原文件及索引状态，重试、重建索引和删除素材 |
| 共享素材 | 内置 **104 条、13 个分类**的知识卡，展示完整介绍、来源链接和许可信息；所有登录用户可直接使用，无需先导入 |
| 联合检索 | 在同一个素材选择器中切换“我的素材”和“共享素材”，支持搜索、分类、多选和内容预览；个人素材支持关键词与向量语义检索 |
| 文章创作 | 设置主题、体裁、目标读者、字数和素材范围；通过后台任务完成资料检索、写作和核查；支持任务搜索、状态筛选、进度、完成提醒、取消排队、重试和删除终态任务 |
| 正文编辑 | 富文本编辑、字体字号、颜色高亮、段落和列表排版、撤销重做、专注编辑；支持保存、复制、下载纯文本和导出 HTML |
| 文章助手 | 生成标题、摘要与发布文案；润色、缩写或扩写选中文段；生成知识卡片和自测题 |
| 知识图解 | 从文章或最多 **8 份个人/共享素材**生成流程图、时间线或内容脉络；编辑标题、节点、证据、文字与连线，导出 SVG / PNG |
| 图解画布 | 节点形状独立设置；四边及四角共 8 个手柄调整尺寸，支持拖动、排序、缩放、横竖版、背景字体、撤销重做；保存后可继续编辑 |
| 互动导读 | 围绕已保存文章生成 3–5 张阅读卡，结合素材或联网资料解释内容，支持回查依据、编辑、重新检索、核查与保存 |
| 创作对话 | 多轮对话、Markdown 显示、自动协作，以及编辑、研究、写作、核查角色；可选择联网与素材范围，查看来源、管理会话和长期记忆 |
| 项目与作品 | 按项目组织文章、图解和导读，支持新建项目、改名、作品归类、重新打开编辑和删除作品 |
| 作品与素材广场 | 发布内容快照，直接展示文章或素材正文；支持点赞、收藏、评论、聊天式私信，以及经作者授权的下载和个人库导入 |
| 账号管理 | 普通用户注册、登录、退出、个人资料、头像、修改密码和注销；管理员可搜索、筛选、分页管理账号，查看登录及操作日志 |

“我的素材”包括自行上传、从广场加入和保存的共享卡副本。上传资料不会自动公开，发布到广场不会自动收藏。关闭分享的下载权限后，其他用户仍可浏览和互动，但不能下载或加入个人库；作者自己的分享不显示重复下载、入库按钮。

私有素材、作品、任务、对话和记忆按账号隔离。“全部素材”指当前用户可访问的个人素材和系统共享素材，不包含其他用户未公开的资料。

## 系统架构

```mermaid
flowchart TD
    Web[Vue 3 浏览器前端] -->|HTTP API / Cookie / CSRF| API[FastAPI]
    Web -->|轮询| API
    API --> DB[(PostgreSQL + pgvector)]
    API --> Store[MinIO / S3 原文件存储]
    API --> Redis[(Redis)]
    Redis --> Worker[Celery Worker]
    Worker --> DB
    Worker --> Store
    Worker --> Models[聊天 / Embedding / 视觉模型服务]
    API --> Models
    API --> Search[DDGS 联网搜索]
    API --> Pages[共享素材来源网页]
```

- **前端**负责页面、富文本和 SVG 画布交互，通过 API 读取数据；任务进度和私信使用轮询更新。
- **API 层**处理认证、权限、参数校验、资源管理，以及对话、图解、导读等请求。
- **任务层**使用 Celery 执行文件索引和异步文章创作。Redis 承担消息队列、任务结果后端及认证限流。
- **数据层**将业务记录、作品结构、任务和记忆存入 PostgreSQL，使用 pgvector 保存素材向量；上传原文件存入 MinIO / S3。
- **AI 层**调用 OpenAI-compatible 服务。聊天模型、Embedding 和视觉模型分别配置，不要求来自同一服务商。

### 检索与创作链路

```text
上传文件 → 解析文本 → 分段 → Embedding → PostgreSQL / pgvector
                                      ↓
个人素材 + 共享知识卡及可读取的来源页 → 检索与证据整理
                                      ↓
                    Research → Writer → Verification
                                      ↓
                         人工编辑 → 保存 / 导出
```

个人素材支持关键词和向量检索；共享素材按主题筛选，并按需读取来源页。两类结果合并时保留各自的来源与证据编号。联网启用时，将搜索摘要与素材一起交给模型分析，并区分搜索摘要和网页原文。

Workflow 采用代码控制的状态和工具路由，Pydantic 校验输入输出。模型负责意图识别和内容生成，不能自行指定可执行函数。对话用 `request_id`、创作任务用 `Idempotency-Key` 处理重复请求。

## 技术栈

| 层次 | 技术 |
| --- | --- |
| 前端 | Vue 3、TypeScript、Vite、Vue Router、Pinia、Tailwind CSS |
| 编辑与展示 | Tiptap 富文本、markdown-it、PDF.js、SVG 与 Canvas 导出 |
| 后端 | Python 3.12 / 3.13、FastAPI、Pydantic v2、SQLAlchemy 2 Async、asyncpg、Alembic |
| 数据与任务 | PostgreSQL 16、pgvector、Redis、Celery |
| 文件存储与解析 | MinIO / S3、boto3、pypdf、Pillow |
| AI 与联网 | OpenAI-compatible API、独立 Embedding / 视觉模型、DDGS |
| 测试与工程 | pytest、Vitest、Vue Test Utils、vue-tsc、Ruff、Docker Compose；浏览器验收使用 Playwright |

`backend[agent]` 提供 LangChain / LangGraph 可选依赖；当前主工作流由 `app/agents/workflow.py` 中的代码路由执行，不依赖模型自由规划工具调用。

## 目录结构

```text
Creator-Mind/
├─ backend/
│  ├─ app/
│  │  ├─ agents/          意图识别、工具契约、检索、写作、核查与工作流
│  │  ├─ api/routes/      HTTP API
│  │  ├─ core/            配置、认证安全、CSRF 与错误处理
│  │  ├─ db/              数据库连接
│  │  ├─ models/          业务数据模型
│  │  ├─ retrieval/       文件解析、分段、向量化与引用回查
│  │  ├─ schemas/         请求与响应结构
│  │  ├─ services/        对话、记忆、模型、存储等业务服务
│  │  └─ workers/         Celery 索引和创作任务
│  ├─ alembic/            数据库迁移
│  ├─ tests/              后端测试
│  └─ .env.example        后端配置模板
├─ frontend/
│  ├─ src/views/          各功能页面
│  ├─ src/components/     编辑器、图解、素材选择器等组件
│  ├─ src/stores/         身份与界面状态
│  ├─ src/composables/    草稿恢复与离开提醒
│  ├─ src/utils/          图解排版、导出与编辑工具
│  └─ .env.example        API 与开发代理配置模板
├─ scripts/               Windows 初始化与检查脚本
├─ docs/                  各模块说明
└─ compose.yaml           基础设施与可选全栈容器配置
```

## 如何运行

以下为 **Windows / PowerShell 本地开发**步骤。除特别说明外，从仓库根目录执行命令。

### 1. 准备环境并安装依赖

需要 Git、Docker Desktop（Linux 容器）、Python 3.12 或 3.13、Node.js 22 和 npm。容器镜像分别采用 Python 3.12 与 Node.js 22。

```powershell
git clone https://github.com/howbirdfly/Creator-Mind.git
Set-Location Creator-Mind

# 明确虚拟环境使用的 Python 版本；已有 backend/.venv 时跳过此命令
py -3.12 -m venv backend/.venv

.\scripts\setup.ps1
```

使用 Python 3.13 时，将 `-3.12` 改为 `-3.13`。初始化脚本创建缺失的根目录 `.env` 与 `backend/.env`、生成后端随机认证密钥、安装后端开发依赖并运行前端 `npm ci`；已有配置文件不会被模板覆盖。不要删除或公开已生成的认证密钥。

### 2. 启动基础设施

```powershell
docker compose up -d postgres redis minio
docker compose ps
```

默认端口如下。修改根目录 `.env` 中的端口或凭据时，也要同步修改后端连接配置。

| 服务 | 本机地址 / 端口 |
| --- | --- |
| PostgreSQL | `localhost:5433` |
| Redis | `localhost:6382` |
| MinIO API | `http://localhost:19000` |
| MinIO Console | `http://localhost:19001` |
| 后端 API | `http://127.0.0.1:8000` |
| 前端 | `http://localhost:5173` |

本地基础设施的开发凭据见根目录 `.env.example`，后端对应配置见 `backend/.env.example`。

### 3. 配置模型

编辑 **`backend/.env`**。下面是聊天模型使用 DeepSeek、Embedding 使用本机 Ollama 的配置示例；密钥仅在自己的环境中填写。

```dotenv
CREATORMIND_LLM_BASE_URL=https://api.deepseek.com
CREATORMIND_LLM_MODEL=deepseek-flash
CREATORMIND_LLM_API_KEY=填写自己的模型密钥

CREATORMIND_EMBEDDING_BASE_URL=http://localhost:11434/v1
CREATORMIND_EMBEDDING_MODEL=qwen3-embedding:0.6b
CREATORMIND_EMBEDDING_API_KEY=
CREATORMIND_EMBEDDING_DIMENSIONS=768
```

模型名称须与服务实际支持的标识一致。也可将聊天模型换成本地或其他 OpenAI-compatible 服务。

如果使用上述 Ollama Embedding 示例，先安装并启动 Ollama，再准备模型：

```powershell
ollama pull qwen3-embedding:0.6b
ollama list
```

Ollama 没有运行时，在另一个终端执行 `ollama serve`；已经运行则不必重复启动。上传素材的正常索引需要可用的 Embedding 服务。**当前数据库向量维度固定为 768**，不能仅修改环境变量就切换维度；更换模型后，已有素材需重新建立索引。

图片素材额外需要配置以下三个参数。默认未配置视觉模型，文本素材不受影响。

```dotenv
CREATORMIND_VISION_BASE_URL=视觉模型的OpenAI-compatible地址
CREATORMIND_VISION_MODEL=服务支持的视觉模型名称
CREATORMIND_VISION_API_KEY=该服务需要的密钥
```

后端还需保留初始化脚本生成的 `CREATORMIND_AUTH_SECRET_KEY`。默认前端来源为 `http://localhost:5173`，`CREATORMIND_CORS_ORIGINS` 与 `CREATORMIND_AUTH_TRUSTED_ORIGINS` 必须一致。

### 4. 迁移数据库并初始化管理员

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.cli.auth init-user --username admin
```

初始化命令在终端隐藏提示输入密码，并创建首个管理员；**已有管理员时跳过初始化**。公开注册只创建普通用户。

| 本地演示管理员 | 值 |
| --- | --- |
| 用户名 | `admin` |
| 密码 | `creator123@` |

这是本地演示环境的账号约定，应用不会自动创建它。新环境如需同样账号，请在初始化时手动输入该密码；公开部署应设置自己的密码。密码要求包含英文字母、数字和特殊字符，最多 128 个字符，没有 15 字符的最低长度要求。

已有管理员忘记密码时，在 `backend` 目录执行以下命令，按提示输入新密码；该操作会撤销此账号的已有会话。

```powershell
.\.venv\Scripts\python.exe -m app.cli.auth reset-password --username admin
```

### 5. 启动 API、worker 和前端

**分别打开三个终端，每个终端都从仓库根目录开始。** API 和 worker 都必须使用同一个后端环境与配置。

终端一：启动 API。

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --no-proxy-headers
```

终端二：启动素材索引与文章创作 worker。Windows 使用 threads 池。

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m celery -A app.workers.celery_app:celery_app worker --loglevel=info --pool=threads
```

终端三：启动前端。

```powershell
Set-Location frontend
npm run dev
```

打开 **[http://localhost:5173](http://localhost:5173)** 登录或注册。开发接口文档在 [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)。前端通过 Vite 将 `/api` 请求代理到后端，配置模板见 `frontend/.env.example`。

检查 API 是否运行，以及数据库、Redis 是否就绪：

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/v1/health
Invoke-RestMethod http://127.0.0.1:8000/api/v1/health/ready
```

`/health` 仅检查 API 存活；`/health/ready` 检查 PostgreSQL 与 Redis。二者不代表模型、对象存储和 worker 已全部可用；可再上传一份 TXT，确认状态变为就绪，然后提交一项创作任务验证完整链路。

### 6. 日常停止、更新与重启

在各服务原终端按 `Ctrl+C` 停止本机 API、worker 和前端。停止容器并保留数据：

```powershell
# 在仓库根目录执行
docker compose stop
```

更新代码后，在 `backend` 目录重新安装变化的依赖并应用迁移，再重启 API 和 worker；前端依赖变化时执行 `npm ci`。

```powershell
# backend 目录
.\.venv\Scripts\python.exe -m pip install -e ".[dev,agent]"
.\.venv\Scripts\python.exe -m alembic upgrade head

# 另一个终端，在 frontend 目录
npm ci
```

修改模型、存储或认证配置后，需要重启 API 与 worker。Vite 的依赖缓存位于各工作区的 `frontend/.vite`，避免多个工作区共享依赖时混用缓存。

### 可选：全栈容器运行

配置好环境文件后，也可以在仓库根目录启动完整开发环境：

```powershell
docker compose --profile full up --build -d
```

该方式同时运行前端、API、worker 和基础设施，不要再启动占用相同端口的本机服务。新数据库还需初始化管理员：

```powershell
docker compose --profile full exec backend python -m app.cli.auth init-user --username admin
```

容器使用宿主机 Ollama 时，根目录 `.env` 还需与所选模型对应，例如：

```dotenv
EMBEDDING_BASE_URL=http://host.docker.internal:11434/v1
EMBEDDING_MODEL=qwen3-embedding:0.6b
EMBEDDING_API_KEY=
```

Compose 会覆盖容器的数据库、Redis、S3 和 Embedding 地址。使用本地聊天或视觉模型时，也要确保对应地址能从容器访问。此 profile 使用 Vite 开发服务器，不是生产部署配置。

## 测试与检查

### 完整功能验收报告

2026 年 12 月 30 日对提交 `72f56d4` 完成自动化测试、真实模型调用和双账号浏览器验收，详见[完整测试报告](完整测试报告.md)。原始结果、截图、导出文件及带 SHA-256 的文件清单保存在[测试证据目录](docs/test-evidence/2026-12-30/)。

| 验收项目 | 本轮结果 |
| --- | --- |
| 后端自动化（含 PostgreSQL、Redis、MinIO 集成测试） | 297 项通过，0 失败、0 跳过 |
| 前端自动化 | 174 项通过，0 失败 |
| TypeScript 检查与生产构建 | 通过 |
| 真实业务流程 | 素材上传与联合检索、文章生成和保存、图解、导读、联网对话、广场互动及账号隔离通过 |
| 页面显示 | 9 个主要页面分别检查桌面与窄屏，共 18 个页面/视口组合通过 |
| 共享素材来源 | 104 条本次全部读取成功 |
| 私信专项复测 | 双账号连续 6 轮收发与自动更新通过 |

报告保留了长流程私信等待超时、测试脚本 CSRF 状态问题及密集登录触发 429 的记录与复测说明。当前未配置视觉模型，图片解析成功路径未验收；本轮仅覆盖 Chromium，未覆盖跨浏览器、压力容量或生产部署，也未取得全仓库 Ruff 全通过结果。上述结果对应指定版本和测试环境，不代表所有模型输出或外部服务始终可用。

### 本地自动化检查

仓库根目录的统一检查入口：

```powershell
.\scripts\check.ps1
```

脚本按顺序执行 Ruff、pytest、TypeScript 检查、Vitest 和生产构建，任何一步失败都会停止。也可分别执行，以定位具体问题：

```powershell
# backend 目录
.\.venv\Scripts\python.exe -m ruff check .
.\.venv\Scripts\python.exe -m pytest

# frontend 目录
npm run typecheck
npm test
npm run build
```

PostgreSQL、Redis、MinIO 集成测试需要显式配置；缺少配置时相应用例会跳过，不能将跳过记为通过。可先创建独立测试库：

```powershell
# 仓库根目录；测试库只需创建一次
# 若已调整数据库用户名，请同步修改 -U 参数
docker compose exec postgres createdb -U creatormind creatormind_test
```

然后在运行后端测试的终端设置：

```powershell
$env:CREATORMIND_TEST_DATABASE_URL = 'postgresql+asyncpg://creatormind:creatormind_dev@localhost:5433/creatormind_test'
$env:CREATORMIND_TEST_REDIS_URL = 'redis://localhost:6382/15'
$env:CREATORMIND_TEST_S3_ENDPOINT_URL = 'http://localhost:19000'
$env:CREATORMIND_TEST_S3_ACCESS_KEY = 'creatormind'
$env:CREATORMIND_TEST_S3_SECRET_KEY = 'creatormind_dev_secret'

# backend 目录
.\.venv\Scripts\python.exe -m pytest
```

上述凭据对应默认本地开发配置。集成测试使用随机 schema、测试桶和 Redis 测试键进行隔离与清理。自动化测试中的模型模拟不等于真实模型验收；还应使用新建账号实际检查上传、生成、核查、保存、导出和双账号社区互动。仓库没有提供固定的 Playwright 端到端测试命令。

## 常见问题

| 现象 | 检查方法 |
| --- | --- |
| “数据服务暂时不可用” | 查看浏览器网络请求和 API 终端；检查 `/health/ready`、数据库迁移和当前登录状态，不要只关闭错误提示 |
| 创作任务一直排队、素材一直处理中 | 确认 worker 已启动，并与 API 使用相同数据库、broker 和模型配置；查看 worker 日志 |
| `WinError 10048` / 8000 端口被占用 | 已有 API 正在运行。先确认所属进程并在原终端停止，再重新启动；无需同时开两个 API |
| 找不到 `.venv\Scripts\python.exe` | 虚拟环境位于 `backend/.venv`；确认当前目录，或从根目录使用 `backend\.venv\Scripts\python.exe` |
| 登录或 CSRF 校验失败 | 使用 `http://localhost:5173`，检查可信来源与 CORS 配置；切换主机名或端口时同步修改来源配置 |
| 上传成功但索引失败 | 检查 Embedding 服务、模型名称、768 维输出、原文件可读性和 worker 日志 |
| 图片或扫描 PDF 无法解析 | 图片需要视觉模型；PDF 当前解析文字层，没有文字层的扫描件需先 OCR 转成可读文本 |
| 联网检索没有结果、共享来源读取失败 | 检查网络及源站状态；系统会提示缺少来源，不将搜索摘要当作全文，也不把失败伪装成核实成功 |
| 页面更新后编辑器异常 | 刷新页面；多工作区开发时确保各自使用独立 Vite 缓存，避免继续使用旧的预构建依赖 |

查看端口占用进程：

```powershell
Get-NetTCPConnection -State Listen -LocalPort 8000 | Select-Object LocalAddress, LocalPort, OwningProcess
```

## 使用边界

- 核查状态表示当前资料对表述的支持程度，不保证生成内容客观正确。`not_verified` 表示证据不足，不等于表述一定错误；分享前仍需人工复核。
- 共享卡文字与外部网页、图片、录音等原件分别适用其许可。查看来源链接不等于获得转载许可，导入知识卡也不代表导入全部外部原件。
- 页面临时草稿与正式作品分开保存。文章、图解和导读需点击“保存到作品”后才进入作品库；删除创作任务不会删除已经保存的作品。
- 图片解析、网页读取和模型调用依赖外部服务，可能超时或限流。Windows threads worker 不能保证强制终止超时线程，需要进程级中止时应使用支持该能力的运行环境。
- `.env` 和模型密钥不提交到仓库。公开部署应更换开发凭据、启用 HTTPS，并调整认证来源、Cookie 和服务暴露配置。

## 模块文档

- [共享素材库说明](docs/共享素材库说明.md)
- [知识图解模块说明](docs/知识图解模块说明.md)
- [创作项目与作品保存](docs/创作项目与作品保存.md)
- [账号管理与创作任务](docs/accounts-jobs.md)
- [RAG 模块实施说明](docs/RAG模块实施说明.md)
- [检索与核查说明](docs/research-verification.md)
- [Workflow 接入说明](docs/Workflow接入说明.md)
- [意图识别与 Workflow](<docs/意图识别与 WorkflowREADME.md>)
