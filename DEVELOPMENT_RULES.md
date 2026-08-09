# AI Workbench Development Rules

## 项目启动初始化规则（Project Initialization Rule）

任何 AI Agent 进入项目后，必须先按顺序读取：

1. `DEVELOPMENT_RULES.md`
2. `ARCHITECTURE.md`
3. `PROJECT_STATUS.md`
4. `ROADMAP.md`

读取完成后，必须确认：

- 当前项目状态
- 当前模块状态
- 当前版本状态
- Git 状态

未经初始化，不得开始开发。

## 一、项目架构原则

AI Workbench 采用 Center 模块化架构。

每个业务领域作为独立 Center。

当前：

- Hospital Center
- Finance Center
- AI Discovery Center

未来：

- AI Center
- Art Center
- Blender Center
- Video Center
- Settings Center

每个 Center 独立开发、独立维护、独立版本管理。

## 二、版本管理规则

采用：总版本 + Center 子版本 + Platform 基础设施子版本。

Center 版本格式：

- `hospital-v1.0`
- `finance-v1.0`

未来：

- `ai-center-v1.0`
- `art-center-v1.0`

Platform 基础设施版本格式：

- `platform-auth-v1.0`

总版本格式：

- `ai-workbench-v1.0`

规则：

- `ai-workbench-v1.0` 已正式创建，是 Phase 1 的整体稳定基线。
- Center 与 Platform 基础设施在各自验收后使用独立 Tag 封板。
- 总版本 Tag 只在多个已验收模块组成明确的整体稳定基线后创建。
- 后续总版本必须使用新的递增版本号，不得移动、覆盖或复用 `ai-workbench-v1.0`。

禁止：

- 删除 Tag
- 修改已有 Tag
- 覆盖历史版本

## 三、Git 分支规则

所有新模块必须创建 Feature 分支。

格式：

- `feature/module-01`
- `feature/module-02`
- `feature/module-03`

禁止直接在 `main` 开发。

开发完成流程：

1. 先 Commit。
2. 验收通过。
3. 创建 Tag。
4. 等待确认后再合并 `main`。

## 四、模块开发流程

任何新 Center 或新模块必须遵循：

### 第一步：需求确认

明确模块目标、功能范围和验收标准。

### 第二步：输出影响范围

- 页面
- 组件
- API
- 数据库
- Migration
- 权限
- Config
- 环境变量
- 第三方服务
- 依赖包

### 第三步：等待确认

未经确认不得进入开发。

### 第四步：开始开发

仅实施已确认的需求与影响范围。

### 第五步：测试

执行项目要求的静态检查、构建、运行及回归测试。

### 第六步：封板

验收通过后，按封板规则固定版本。

## 五、封板规则

模块完成后必须输出：

- 模块名称
- Tag 名称
- Commit ID
- 新增文件
- 修改文件
- 数据库状态
- Migration 状态
- API 状态
- 测试结果
- Git 状态

未经确认不得：

- Merge `main`
- Push GitHub
- 创建 Release

## 六、数据库规则

数据库修改必须谨慎。

原则：能不改数据库，不改数据库。

只有业务必须时，才允许：

- 新增 Table
- 新增 Column
- 新增 Migration

禁止为了方便开发随意修改数据库。

## 七、UI 架构规则

UI 与业务逻辑分离。

要求：

- 组件化
- 模块化
- 支持未来主题切换

不得将业务逻辑写死在 UI。

未来支持：

- 深色主题
- 浅色主题
- 科技风
- 自定义主题

## 八、项目文档体系

项目必须维护：

### `ARCHITECTURE.md`

作用：记录系统架构。

### `PROJECT_STATUS.md`

作用：记录当前版本、Tag、封板状态。

### `ROADMAP.md`

作用：记录未来发展路线。

### `DEVELOPMENT_RULES.md`

作用：记录永久开发规则。

## 九、安全规则

`.env` 文件禁止提交 Git。

API Key 必须使用环境变量。

禁止将敏感信息写入代码。

## 十、长期维护原则

优先级：

1. 可维护性
2. 可扩展性
3. 可回滚性
4. 模块解耦
5. 长期稳定

如果需求不明确：

1. 必须暂停。
2. 向负责人确认。
3. 不得自行扩展需求。
