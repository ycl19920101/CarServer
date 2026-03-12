# CarToolBox 后端 API 服务器

CarToolBox iOS 应用的后端 API 服务器，支持 JWT 身份验证。

## 功能特性

- 用户注册和登录（用户名/密码和短信验证）
- 密码重置功能
- JWT 令牌管理（访问令牌 + 刷新令牌）
- 生物识别身份验证支持
- SQLite 数据库（使用 better-sqlite3）
- RESTful API 设计
- 速率限制
- CORS 跨域支持

## 技术栈

- **运行时**: Node.js 18+
- **框架**: Express.js
- **数据库**: SQLite (better-sqlite3)
- **身份验证**: JWT (jsonwebtoken) + bcrypt
- **数据验证**: express-validator

## 安装

1. 安装依赖：
```bash
cd CarServer
npm install
```

2. 配置环境变量：
```bash
cp .env.example .env
# 编辑 .env 文件配置
```

3. 初始化数据库：
```bash
# 数据库会在首次运行时自动创建
# 位于 ./database/carToolBox.db
```

## 运行

开发模式（支持热重载）：
```bash
npm run dev
```

生产模式：
```bash
npm start
```

## API 端点

### 身份验证

| 方法 | 端点 | 描述 |
|--------|----------|-------------|
| POST | `/api/auth/register` | 用户注册 |
| POST | `/api/auth/login` | 用户名/密码登录 |
| POST | `/api/auth/send-code` | 发送短信验证码 |
| POST | `/api/auth/login-sms` | 短信验证码登录 |
| POST | `/api/auth/biometric-login` | 生物识别登录 |
| POST | `/api/auth/change-password` | 修改密码 |
| POST | `/api/auth/forgot-password` | 请求密码重置 |
| POST | `/api/auth/reset-password` | 使用令牌重置密码 |
| POST | `/api/auth/refresh` | 刷新访问令牌 |
| GET | `/api/auth/me` | 获取当前用户信息 |
| POST | `/api/auth/logout` | 登出并使令牌失效 |

### API 响应格式

#### 成功响应
```json
{
  "success": true,
  "message": "操作成功",
  "data": { ... }
}
```

#### 错误响应
```json
{
  "success": false,
  "message": "错误描述",
  "error": {
    "code": 2003,
    "details": "详细信息"
  }
}
```

### 错误码

| HTTP 状态码 | 错误码 | 描述 |
|-------------|------------|-------------|
| 400 | 1001 | 参数错误 |
| 400 | 1002 | 用户名已存在 |
| 400 | 1003 | 验证码错误 |
| 400 | 1004 | 验证码已过期 |
| 401 | 2001 | 未登录/令牌无效 |
| 401 | 2002 | 令牌已过期 |
| 401 | 2003 | 用户名或密码错误 |
| 401 | 2004 | 刷新令牌无效 |
| 403 | 3001 | 无权限 |
| 404 | 4001 | 用户不存在 |
| 429 | 5001 | 请求过多 |
| 500 | 9001 | 服务器内部错误 |

## 测试

运行所有测试：
```bash
npm test
```

以监视模式运行测试：
```bash
npm run test:watch
```

## Docker 部署

构建 Docker 镜像：
```bash
docker build -t cartoolbox-server .
```

运行容器：
```bash
docker run -p 3000:3000 -v $(pwd)/database:/app/database cartoolbox-server
```

## 项目结构

```
CarServer/
├── src/
│   ├── config/          # 配置文件
│   │   ├── database.js  # 数据库配置
│   │   └── jwt.js       # JWT 配置
│   ├── controllers/     # 路由控制器
│   │   └── authController.js
│   ├── services/        # 业务逻辑
│   │   └── authService.js
│   ├── middleware/      # Express 中间件
│   │   └── authMiddleware.js
│   ├── models/          # 数据库模型
│   │   └── user.js
│   ├── routes/          # API 路由
│   │   └── authRoutes.js
│   ├── utils/           # 工具函数
│   │   └── validator.js
│   └── app.js           # 应用入口
├── database/            # SQLite 数据库文件
├── tests/               # 测试文件
├── .env.example         # 环境变量模板
├── .gitignore
├── Dockerfile
├── package.json
└── README.md
```

## 安全说明

- 生产环境中请修改 `JWT_SECRET`
- 使用环境变量存储敏感数据
- 生产环境启用 HTTPS
- 实施适当的速率限制
- 使用强 bcrypt 加密轮数（默认：10）
