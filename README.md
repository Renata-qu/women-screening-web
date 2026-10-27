# Women's Cancer Screening Program (WCSP)

> 妇女癌症筛查记录管理系统 — 基于 Web 的医疗数据管理平台

---

## 项目简介

Women's Cancer Screening Program 是一个用于管理和追踪妇女癌症筛查记录的 Web 应用。系统支持**宫颈癌（Cervix Cancer）**和**乳腺癌（Breast Cancer）**两种筛查类型，涵盖从患者信息录入、筛查数据记录到记录导出与组织管理的完整工作流。

### 核心功能

| 功能模块 | 说明 |
|---------|------|
| 用户认证 | 支持用户名/邮箱 + 密码登录，支持注册和密码重置 |
| 记录总览 | 筛选、搜索、排序、分页查看所有筛查记录 |
| 新建/编辑记录 | 多 Tab 表单（Basic → Cervix → Breast → Follow-up）录入筛查数据 |
| 数据导出 | 支持导出为 CSV / Excel / PDF 格式，可选编码和字段范围 |
| 组织管理 | 三级层级（Country → Region → Facility）的 CRUD 管理 |

---

## 技术架构

- **前端**: 纯原生 HTML5 + CSS3 + JavaScript（无框架依赖）
- **后端 / 数据库**: [Supabase](https://supabase.com/)（BaaS 平台，提供 PostgreSQL 数据库和 API）
- **本地开发**: Python HTTP Server（`python -m http.server 8080`）

### CSS 设计系统

项目采用 CSS Variables 定义的完整设计系统，包括：
- **主色调**: Sky Blue（医疗健康主题）
- **强调色**: Warm Pink（女性健康主题）
- **语义色**: Success / Warning / Danger
- 统一的阴影、间距、圆角、过渡动画

---

## 文件结构

```
页面搭建/
├── index.html          # 主页 — 记录总览仪表盘（筛选、搜索、分页、导出）
├── login.html          # 登录页 — 用户认证（登录、注册、密码重置）
├── new-record.html     # 新建/编辑记录页 — 多 Tab 筛查表单
├── settings.html       # 设置页 — 组织层级管理
├── styles.css          # 全局样式表（CSS Variables 设计系统）
├── supabase.js         # Supabase 客户端配置 & 数据库兼容函数
├── auth.js             # 认证模块（登录/注册/会话管理）
├── new-record.js       # 记录表单逻辑（Tab 切换、数据校验、存储）
├── settings.js         # 组织管理逻辑（层级 CRUD）
├── BUG_FIXES.md        # 历史 Bug 修复记录（开发文档，非运行时文件）
└── 每次本地启动的方法.txt # 本地启动简要说明
```

### 页面脚本依赖关系

```
login.html       → supabase.js, auth.js
index.html       → supabase.js, app.js ⚠️
new-record.html  → supabase.js, new-record.js
settings.html    → supabase.js, auth.js, settings.js
```



---

## 快速开始

### 环境要求

- **Python 3.x**（用于本地 HTTP 服务器）
- 现代浏览器（Chrome / Edge / Firefox）
- 网络连接（加载 Supabase CDN）

### 启动步骤

```bash
# 1. 进入项目目录
cd "C:\Users\jquc06264\CodeBuddy\页面搭建"

# 2. 启动本地 HTTP 服务器
python -m http.server 8080

# 3. 在浏览器中打开
# http://localhost:8080
```

默认会打开 `login.html` 登录页面。

---

## 页面导航流程

```
login.html  ──登录成功──→  index.html  ──新建记录──→  new-record.html
    │                           │
    │                           ├──点击记录──→  new-record.html?edit={id}
    │                           │               new-record.html?view={id}
    │                           │
    │                           ├──Analytics──→  analytics.html（已移除）
    │                           │
    │                           └──Settings───→  settings.html
    │
    └──注册 / 忘记密码（弹窗模式）
```

---

## 数据库表结构

项目使用 Supabase 提供的 PostgreSQL 数据库，主要数据表：

| 表名 | 用途 |
|------|------|
| `profiles` | 用户信息（username, email, password, role, institution） |
| `records` | 筛查记录（患者信息、筛查类型、状态、筛查数据） |

### profiles 表字段

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid | 主键 |
| username | text | 用户名（唯一） |
| name | text | 用户全名 |
| email | text | 邮箱（唯一） |
| password | text | 密码 |
| role | text | 角色（如 Medical Officer） |
| institution | text | 所属机构 |
| phone | text | 电话号码 |

---


---

## 本地存储

部分数据（如组织层级配置、用户会话）会存储在浏览器 `localStorage` 中：

| Key | 内容 |
|-----|------|
| `wcsp_auth` | 用户登录会话（user、token、expiresAt） |
| `wcsp_organization` | 组织层级数据（国家/区域/机构） |
| `wcsp_records` | 筛查记录列表 |

---

## 许可证

&copy; 2026 Women's Cancer Screening Program. All rights reserved.
