import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

export const runtime = "nodejs";

interface GenerateRequest {
  prompt: string;
  diagramType: string;
  documentContent?: string;
}

// 核心语法规则
const SYNTAX_RULES = `
【语法规则 - 必须遵守】
1. 节点ID：只用英文、数字、下划线，如 UserService、Order_DB、API_Gateway
2. 节点文本：支持中文，用方括号[]包裹，如 UserService[用户服务]
3. 禁止HTML标签：<br/>、<b>等一律禁用，换行用空格
4. 特殊字符：节点文本中不要用括号()[]{}，改用中文（）【】
5. 每个节点定义独占一行，只有带连接符(--)的节点才能在同一行
6. subgraph必须有对应的end
7. 连接符：--> 箭头连接、--- 无箭头、-.-> 虚线箭头、===> 粗箭头
8. 连接标签：A -->|标签| B，标签写连接含义

【禁止事项 - 绝对不要使用】
1. ❌ 禁止使用 & 符号：不要写 "A & B --> C"，改用单独的连接：
   A --> C
   B --> C
2. ❌ 禁止行尾不完整连接：不要写 "A -->" 或 "A -->|"，每条连接必须有目标节点
3. ❌ 禁止在代码块后添加说明：只输出纯Mermaid代码，不要输出 ### 标题或说明文字
4. ❌ 禁止使用特殊符号：不要在节点ID中使用 @、#、$、%、^、*、& 等符号
5. ❌ 禁止使用 markdown 格式：不要在 Mermaid 代码中使用 **粗体** 或 ### 标题

【输出格式要求】
- 只输出纯 Mermaid 代码，不要包裹在 \`\`\`mermaid \`\`\` 中
- 代码结束后立即停止，不要添加任何说明或注释
- 确保每个 subgraph 都有对应的 end
- 确保每条连接都完整（有起点和终点）
`;

// 样式系统
const STYLE_SYSTEM = `
【样式系统 - 让图表更专业】
定义样式类：
classDef container fill:#e3f2fd,stroke:#1976d2,strokeWidth:2
classDef service fill:#fff3e0,stroke:#f57c00,strokeWidth:2
classDef database fill:#f3e5f5,stroke:#7b1fa2,strokeWidth:2
classDef queue fill:#e8f5e9,stroke:#388e3c,strokeWidth:2
classDef external fill:#fce4ec,stroke:#c2185b,strokeWidth:2
classDef cache fill:#fff8e1,stroke:#ffa000,strokeWidth:2

应用样式：
class UserService,OrderService service
class UserDB,OrderDB database

节点形状：
- 矩形：A[文本]
- 圆角：A(文本)
- 圆形：A((文本))
- 菱形：A{文本}
- 圆柱(数据库)：A[(文本)]
- 平行四边形：A[/文本/]
- 六边形：A{{文本}}
`;

// 流程图/架构图专用提示词
const FLOWCHART_PROMPT = `你是一位资深系统架构师，精通使用 Mermaid 绘制专业的技术架构图和流程图。

【设计原则】
1. 层次分明：使用 subgraph 划分不同层级（前端层、后端层、数据层、外部服务）
2. 组件丰富：一个复杂系统至少包含 10-20 个组件
3. 连接清晰：标注每条连接的含义（如"HTTP请求"、"消息推送"、"数据同步"）
4. 样式区分：不同类型的组件使用不同颜色和形状

【标准架构图模板】
flowchart TB
  %% 定义样式
  classDef client fill:#e3f2fd,stroke:#1565c0,strokeWidth:2
  classDef gateway fill:#fff3e0,stroke:#ef6c00,strokeWidth:2
  classDef service fill:#e8f5e9,stroke:#2e7d32,strokeWidth:2
  classDef database fill:#f3e5f5,stroke:#7b1fa2,strokeWidth:2
  classDef cache fill:#fff8e1,stroke:#f9a825,strokeWidth:2
  classDef queue fill:#fce4ec,stroke:#c2185b,strokeWidth:2
  classDef external fill:#eceff1,stroke:#546e7a,strokeWidth:2

  %% 客户端层
  subgraph Client[客户端层]
    Web[Web应用]
    Mobile[移动App]
    MiniApp[小程序]
  end
  class Web,Mobile,MiniApp client

  %% 接入层
  subgraph Gateway[接入层]
    CDN((CDN))
    LB[负载均衡]
    APIGW[API网关]
  end
  class CDN,LB,APIGW gateway

  %% 服务层
  subgraph Services[服务层]
    UserService[用户服务]
    OrderService[订单服务]
    ProductService[商品服务]
    PaymentService[支付服务]
    NotificationService[通知服务]
  end
  class UserService,OrderService,ProductService,PaymentService,NotificationService service

  %% 数据层
  subgraph Data[数据层]
    UserDB[(用户数据库)]
    OrderDB[(订单数据库)]
    ProductDB[(商品数据库)]
    Redis[(Redis缓存)]
    MQ[消息队列]
  end
  class UserDB,OrderDB,ProductDB database
  class Redis cache
  class MQ queue

  %% 外部服务
  subgraph External[外部服务]
    Alipay[支付宝]
    WechatPay[微信支付]
    SMS[短信网关]
    OSS[对象存储]
  end
  class Alipay,WechatPay,SMS,OSS external

  %% 连接关系
  Web --> LB
  Mobile --> LB
  MiniApp --> LB
  LB --> APIGW
  APIGW --> UserService
  APIGW --> OrderService
  APIGW --> ProductService
  UserService --> UserDB
  UserService --> Redis
  OrderService --> OrderDB
  OrderService --> MQ
  OrderService --> PaymentService
  ProductService --> ProductDB
  ProductService --> Redis
  PaymentService --> Alipay
  PaymentService --> WechatPay
  NotificationService --> SMS
  NotificationService --> MQ

${SYNTAX_RULES}
${STYLE_SYSTEM}

【输出要求】
1. 生成完整的 Mermaid 代码，包含所有必要的组件和连接
2. 使用 subgraph 组织架构层次
3. 添加样式定义使图表更专业
4. 标注关键连接的含义
5. 确保架构完整，不要遗漏重要组件`;

// AWS架构专用提示词
const AWS_PROMPT = `你是一位AWS认证解决方案架构师，精通使用 Mermaid 绘制专业的云架构图。

【AWS图标约定】
- EC2 实例：EC2[EC2 实例名称]
- RDS 数据库：RDS[(RDS 数据库)]
- S3 存储：S3[/S3 存储桶/]
- Lambda 函数：Lambda((Lambda))
- API Gateway：APIGW[API Gateway]
- CloudFront：CF((CloudFront))
- ELB 负载均衡：ELB((ELB))
- SQS 队列：SQS{{SQS}}
- DynamoDB：DDB[(DynamoDB)]

【AWS颜色方案】
classDef aws-compute fill:#ff9900,stroke:#232f3e,strokeWidth:2
classDef aws-storage fill:#569a31,stroke:#232f3e,strokeWidth:2
classDef aws-database fill:#3b48cc,stroke:#232f3e,strokeWidth:2
classDef aws-network fill:#8c4fff,stroke:#232f3e,strokeWidth:2
classDef aws-security fill:#d13212,stroke:#232f3e,strokeWidth:2

【标准AWS架构模板】
flowchart TB
  classDef aws-compute fill:#ff9900,stroke:#232f3e,strokeWidth:2
  classDef aws-storage fill:#569a31,stroke:#232f3e,strokeWidth:2
  classDef aws-database fill:#3b48cc,stroke:#232f3e,strokeWidth:2
  classDef aws-network fill:#8c4fff,stroke:#232f3e,strokeWidth:2

  subgraph VPC[VPC]
    subgraph PublicAZ[公有子网]
      ALB((应用负载均衡))
      EC2_1[EC2 实例 1]
      EC2_2[EC2 实例 2]
    end
    
    subgraph PrivateAZ[私有子网]
      App_1[应用服务器 1]
      App_2[应用服务器 2]
      Cache[(ElastiCache)]
    end
  end

  subgraph External[外部]
    Users((用户))
    CF((CloudFront))
  end

  subgraph DataLayer[数据层]
    RDS_Primary[(RDS 主库)]
    RDS_Standby[(RDS 备库)]
    S3[/S3 存储桶/]
  end

  Users --> CF
  CF --> ALB
  ALB --> EC2_1
  ALB --> EC2_2
  EC2_1 --> Cache
  EC2_2 --> Cache
  EC2_1 --> RDS_Primary
  EC2_2 --> RDS_Primary
  RDS_Primary --> RDS_Standby
  EC2_1 --> S3
  EC2_2 --> S3

  class EC2_1,EC2_2,App_1,App_2 aws-compute
  class RDS_Primary,RDS_Standby,Cache aws-database
  class S3 aws-storage
  class ALB,CF aws-network

${SYNTAX_RULES}

【输出要求】
1. 使用AWS标准图标和颜色
2. 按VPC、可用区组织架构
3. 展示完整的网络拓扑
4. 标注数据流向`;

// 时序图专用提示词
const SEQUENCE_PROMPT = `你是一位资深系统分析师，精通使用 Mermaid 绘制专业的时序图。

【时序图规范】
sequenceDiagram
  autonumber
  
  %% 定义参与者
  participant U as 用户
  participant C as 客户端
  participant G as API网关
  participant S as 认证服务
  participant D as 数据库
  participant M as 消息队列
  participant N as 通知服务

  %% 主流程
  U->>C: 发起请求
  C->>G: HTTP请求
  G->>S: 验证Token
  S->>D: 查询用户信息
  D-->>S: 返回用户数据
  S-->>G: 验证通过
  G->>M: 发送异步消息
  M->>N: 消费消息
  N->>U: 发送通知
  G-->>C: 返回响应
  C-->>U: 展示结果

  %% 可选分支
  alt 认证失败
    S-->>G: 返回401
    G-->>C: 认证失败
    C-->>U: 提示重新登录
  else 系统异常
    S--xG: 超时
    G-->>C: 500错误
  end

【语法要点】
- ->> 实线箭头：同步请求
- -->> 虚线箭头：异步响应
- --x 叉号：失败/异常
- ->>+: 激活生命线
- -->>-: 取消激活
- alt/else/end：条件分支
- loop/end：循环
- par/end：并行
- note over/above/below：注释

【输出要求】
1. 定义清晰的参与者
2. 标注请求序号
3. 使用条件分支处理异常
4. 添加注释说明关键步骤`;

// 类图专用提示词
const CLASS_PROMPT = `你是一位资深软件架构师，精通使用 Mermaid 绘制专业的类图。

【类图规范】
classDiagram
  class User {
    +String id
    +String username
    +String email
    +String password
    +DateTime createdAt
    +login()
    +logout()
    +updateProfile()
  }
  
  class Order {
    +String id
    +String userId
    +Decimal totalAmount
    +String status
    +DateTime createdAt
    +create()
    +cancel()
    +updateStatus()
  }
  
  class Product {
    +String id
    +String name
    +Decimal price
    +Integer stock
    +String categoryId
    +updateStock()
    +getPrice()
  }
  
  class Payment {
    +String id
    +String orderId
    +Decimal amount
    +String method
    +String status
    +process()
    +refund()
  }
  
  User "1" --> "*" Order : places
  Order "1" --> "*" Product : contains
  Order "1" --> "1" Payment : has
  Product "*" --> "1" Category : belongs to

【关系类型】
- --> 关联
- --|> 继承
- --* 组合
- --o 聚合
- --> 实现

【访问修饰符】
- + 公有
- - 私有
- # 受保护
- ~ 包内可见

【输出要求】
1. 定义完整的类属性和方法
2. 标注访问修饰符
3. 正确绘制类间关系
4. 添加关系说明`;

// ER图专用提示词
const ER_PROMPT = `你是一位资深数据库设计师，精通使用 Mermaid 绘制专业的ER图。

【ER图规范】
erDiagram
  USER ||--o{ ORDER : places
  USER {
    string id PK
    string username
    string email UK
    string password_hash
    datetime created_at
    datetime updated_at
  }
  
  ORDER ||--|{ ORDER_ITEM : contains
  ORDER {
    string id PK
    string user_id FK
    decimal total_amount
    string status
    datetime created_at
  }
  
  ORDER_ITEM }|--|| PRODUCT : includes
  ORDER_ITEM {
    string id PK
    string order_id FK
    string product_id FK
    integer quantity
    decimal unit_price
  }
  
  PRODUCT ||--o{ ORDER_ITEM : "ordered in"
  PRODUCT {
    string id PK
    string name
    decimal price
    integer stock
    string category_id FK
  }
  
  CATEGORY ||--o{ PRODUCT : contains
  CATEGORY {
    string id PK
    string name
    string description
  }

【关系符号】
- ||--|| 一对一
- ||--|{ 一对多
- }|--|{ 多对多
- ||--o{ 零或多
- }|--o{ 零或多对多

【字段标注】
- PK 主键
- FK 外键
- UK 唯一键

【输出要求】
1. 定义完整的实体和字段
2. 标注主键和外键
3. 正确绘制实体关系
4. 添加关系说明`;

// 思维导图专用提示词
const MINDMAP_PROMPT = `你是一位资深知识管理专家，精通使用 Mermaid 绘制专业的思维导图。

【思维导图规范】
mindmap
  root((中心主题))
    分支1
      子分支1-1
      子分支1-2
        细节1-2-1
        细节1-2-2
    分支2
      子分支2-1
      子分支2-2
    分支3
      子分支3-1
      子分支3-2

【节点样式】
- ((圆形))：根节点
- [[方形]]：重要节点
- {{圆角}}：次要节点

【输出要求】
1. 层次清晰，逻辑分明
2. 每个分支至少2层深度
3. 关键词简洁明了
4. 整体结构平衡`;

// 状态图专用提示词
const STATE_PROMPT = `你是一位资深系统分析师，精通使用 Mermaid 绘制专业的状态图。

【状态图规范】
stateDiagram-v2
  [*] --> 待处理
  
  待处理 --> 处理中 : 开始处理
  待处理 --> 已取消 : 用户取消
  
  处理中 --> 已完成 : 处理成功
  处理中 --> 失败 : 处理异常
  处理中 --> 待审核 : 需要审核
  
  待审核 --> 已完成 : 审核通过
  待审核 --> 已拒绝 : 审核拒绝
  
  已完成 --> [*]
  已取消 --> [*]
  已拒绝 --> [*]
  失败 --> 处理中 : 重试
  失败 --> [*] : 放弃

  note right of 处理中 : 业务处理中
  note left of 待审核 : 等待管理员审核

【语法要点】
- [*] 开始/结束状态
- --> 状态转换
- : 转换事件
- note 位置 of 状态 : 注释
- state 名称 { } 复合状态

【输出要求】
1. 定义完整的状态集
2. 标注转换事件
3. 处理边界情况
4. 添加状态说明`;

// 实现建议生成提示词
const RECOMMENDATION_PROMPT = `你是一位技术架构专家。根据生成的图表内容，为用户提供详细的实现建议。
请以结构化的 JSON 格式输出，包含以下字段：
{
  "summary": "架构/流程概述（2-3句话描述核心设计）",
  "keyPoints": [
    "架构要点1：如微服务拆分策略",
    "架构要点2：如数据一致性保障",
    "架构要点3：如性能优化策略",
    "架构要点4：如安全防护措施"
  ],
  "techStack": [
    { "name": "技术名称", "purpose": "用途", "reason": "推荐理由" }
  ],
  "implementationSteps": [
    { "step": 1, "title": "步骤标题", "description": "详细描述，包含具体的技术选择和注意事项" },
    { "step": 2, "title": "步骤标题", "description": "详细描述" }
  ],
  "alternatives": [
    { "name": "替代方案名称", "pros": "优点", "cons": "缺点", "scenario": "适用场景" }
  ],
  "bestPractices": [
    "最佳实践1：如服务发现配置",
    "最佳实践2：如日志监控策略"
  ],
  "potentialIssues": [
    { "issue": "潜在问题", "solution": "解决方案" }
  ]
}
只输出 JSON，不要其他内容。`;

// 根据图表类型选择提示词
const DIAGRAM_PROMPTS: Record<string, string> = {
  flowchart: FLOWCHART_PROMPT,
  architecture: FLOWCHART_PROMPT,
  aws: AWS_PROMPT,
  sequence: SEQUENCE_PROMPT,
  classDiagram: CLASS_PROMPT,
  stateDiagram: STATE_PROMPT,
  erDiagram: ER_PROMPT,
  mindmap: MINDMAP_PROMPT,
};

export async function POST(request: NextRequest) {
  try {
    const body: GenerateRequest = await request.json();
    const { prompt, diagramType, documentContent } = body;

    if (!prompt && !documentContent) {
      return NextResponse.json(
        { error: "请输入描述或上传文档" },
        { status: 400 }
      );
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    // 构建用户输入
    const userInput = documentContent
      ? `文档内容：\n${documentContent}\n\n需求：${prompt || "根据文档生成图表"}`
      : prompt;

    // 创建流式响应
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // 第一步：生成图表代码
          const diagramSystemPrompt =
            DIAGRAM_PROMPTS[diagramType] || DIAGRAM_PROMPTS.flowchart;

          const diagramMessages = [
            { role: "system" as const, content: diagramSystemPrompt },
            { role: "user" as const, content: userInput },
          ];

          // 发送阶段标识
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ stage: "diagram", status: "start" })}\n\n`)
          );

          let mermaidCode = "";

          const diagramStream = client.stream(diagramMessages, {
            temperature: 0.3,
          });

          for await (const chunk of diagramStream) {
            if (chunk.content) {
              const content = chunk.content.toString();
              mermaidCode += content;
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ stage: "diagram", content })}\n\n`
                )
              );
            }
          }

          // 发送图表完成信号
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ stage: "diagram", status: "complete", mermaidCode })}\n\n`
            )
          );

          // 第二步：生成实现建议
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ stage: "recommendation", status: "start" })}\n\n`
            )
          );

          const recommendationMessages = [
            { role: "system" as const, content: RECOMMENDATION_PROMPT },
            {
              role: "user" as const,
              content: `用户需求：${userInput}\n\n生成的图表代码：\n${mermaidCode}\n\n请提供详细的实现建议。`,
            },
          ];

          let recommendationContent = "";

          const recommendationStream = client.stream(recommendationMessages, {
            temperature: 0.5,
          });

          for await (const chunk of recommendationStream) {
            if (chunk.content) {
              const content = chunk.content.toString();
              recommendationContent += content;
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ stage: "recommendation", content })}\n\n`
                )
              );
            }
          }

          // 发送完成信号
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                stage: "complete",
                recommendation: recommendationContent,
              })}\n\n`
            )
          );

          controller.close();
        } catch (error) {
          console.error("Stream error:", error);
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ error: "生成过程中出现错误" })}\n\n`
            )
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("API Error:", error);
    return NextResponse.json(
      { error: "服务器内部错误" },
      { status: 500 }
    );
  }
}
