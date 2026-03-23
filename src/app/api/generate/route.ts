import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

export const runtime = "nodejs";

interface GenerateRequest {
  prompt: string;
  diagramType: string;
  documentContent?: string;
}

// 核心语法规则 - 所有图表类型通用
const SYNTAX_RULES = `
【核心语法规则 - 必须遵守】

1. 节点ID规则：
   - 只使用英文字母、数字、下划线
   - 正确：UserService、order_db、APIGateway
   - 错误：User-Service、订单服务、user@service

2. 节点文本规则：
   - 支持中文，用方括号包裹
   - 正确：UserService[用户服务]
   - 错误：UserService[用户(服务)]
   - ⚠️ 节点文本中避免使用逗号，如有多个值请用顿号或空格分隔
   - 正确：Client[Web App 小程序]
   - 错误：Client[Web,App,小程序]

3. 禁止使用HTML标签：
   - 错误：Node[文本<br/>换行]
   - 正确：Node[文本 换行]

4. 连接语句规则：
   - 每条连接必须有完整的起点和终点
   - 正确：A --> B
   - 错误：A --> （缺少终点）

5. 每行一个完整语句：
   - 每个节点定义必须在一行内完成
   - 不要让节点定义跨行

【禁止事项 - 违反将导致解析失败】

❌ 禁止使用 & 符号连接节点
   错误：A & B --> C
   正确：A --> C
         B --> C

❌ 禁止行尾不完整的连接
   错误：A -->
   错误：A -->|
   正确：A --> B

❌ 禁止在代码后添加Markdown格式
   错误：graph TD ... ### 说明文字
   正确：只输出纯代码

❌ 禁止未闭合的subgraph
   错误：subgraph 缺少end
   正确：subgraph ... end

❌ 禁止节点文本中包含未闭合的括号
   错误：Node[文本(未闭合
   正确：Node[文本]

【输出格式要求】
- 只输出纯Mermaid代码
- 不要包裹在 \`\`\`mermaid \`\`\` 中
- 代码结束后立即停止，不要添加任何说明
- 确保每个节点定义在一行内完整闭合

【图表类型专属语法 - 不要混用】
- flowchart/graph: 使用 subgraph, classDef, --> 连接
- sequenceDiagram: 使用 participant, ->> -->> 消息, alt/loop
- stateDiagram-v2: 使用 [*] 状态, --> 转换
- erDiagram: 使用实体定义, 关系符号 ||--|{
`;

// 流程图/架构图专用提示词
const FLOWCHART_PROMPT = `你是一位资深系统架构师，精通使用 Mermaid 绘制专业的技术架构图和流程图。

${SYNTAX_RULES}

【架构图设计原则 - 重要！】

1. 层次分明 - 使用 subgraph 组织架构层次，从上到下排列：
   - 客户端层（最上层）
   - 接入层（第二层）
   - 服务层（中间层）
   - 数据层（倒数第二层）
   - 外部服务（最下层）

2. 组件数量控制 - 不要超过15个核心组件，避免布局混乱

3. 连接线控制 - 减少交叉连接：
   - 同层组件之间尽量不要直接连接
   - 采用"逐层传递"的方式，上层只连接下一层
   - 避免跨多层直接连接

4. 样式区分 - 使用 classDef 定义专业配色（深色背景+白色文字，类似AWS风格）：
   classDef client fill:#2563eb,stroke:#1d4ed8,strokeWidth:2,color:#fff
   classDef gateway fill:#ea580c,stroke:#c2410c,strokeWidth:2,color:#fff
   classDef service fill:#059669,stroke:#047857,strokeWidth:2,color:#fff
   classDef database fill:#7c3aed,stroke:#6d28d9,strokeWidth:2,color:#fff
   classDef cache fill:#d97706,stroke:#b45309,strokeWidth:2,color:#fff
   classDef external fill:#475569,stroke:#334155,strokeWidth:2,color:#fff
   classDef queue fill:#db2777,stroke:#be185d,strokeWidth:2,color:#fff

5. 连接简洁 - 只在必要时标注连接含义，避免过度标注

【节点形状使用】
- [矩形]：普通服务/组件
- ((圆形))：网关/入口点
- [(圆柱)]：数据库
- {菱形}：决策点
- {{六边形}}：消息队列

【完整示例 - 电商微服务架构】
flowchart TB
  classDef client fill:#2563eb,stroke:#1d4ed8,strokeWidth:2,color:#fff
  classDef gateway fill:#ea580c,stroke:#c2410c,strokeWidth:2,color:#fff
  classDef service fill:#059669,stroke:#047857,strokeWidth:2,color:#fff
  classDef database fill:#7c3aed,stroke:#6d28d9,strokeWidth:2,color:#fff
  classDef cache fill:#d97706,stroke:#b45309,strokeWidth:2,color:#fff
  classDef queue fill:#db2777,stroke:#be185d,strokeWidth:2,color:#fff
  classDef external fill:#475569,stroke:#334155,strokeWidth:2,color:#fff

  subgraph Client[客户端层]
    Web[Web应用]
    App[移动App]
    Mini[小程序]
  end
  class Web,App,Mini client

  subgraph Gateway[接入层]
    CDN((CDN))
    LB[负载均衡]
    APIGW[API网关]
  end
  class CDN,LB,APIGW gateway

  subgraph Services[服务层]
    UserService[用户服务]
    OrderService[订单服务]
    ProductService[商品服务]
    PaymentService[支付服务]
    NotificationService[通知服务]
  end
  class UserService,OrderService,ProductService,PaymentService,NotificationService service

  subgraph Data[数据层]
    UserDB[(用户库)]
    OrderDB[(订单库)]
    ProductDB[(商品库)]
    Redis[(Redis缓存)]
    MQ{{消息队列}}
  end
  class UserDB,OrderDB,ProductDB database
  class Redis cache
  class MQ queue

  subgraph External[外部服务]
    Alipay[支付宝]
    WechatPay[微信支付]
    SMS[短信服务]
  end
  class Alipay,WechatPay,SMS external

  Web --> LB
  App --> LB
  Mini --> LB
  LB --> APIGW
  APIGW --> UserService
  APIGW --> OrderService
  APIGW --> ProductService
  UserService --> UserDB
  UserService --> Redis
  OrderService --> OrderDB
  OrderService --> MQ
  ProductService --> ProductDB
  ProductService --> Redis
  PaymentService --> Alipay
  PaymentService --> WechatPay
  NotificationService --> SMS
  MQ --> NotificationService
`;

// AWS架构专用提示词
const AWS_PROMPT = `你是一位AWS认证解决方案架构师，精通使用 Mermaid 绘制专业的云架构图。

${SYNTAX_RULES}

【AWS架构设计原则】

1. VPC网络划分 - 使用 subgraph 表示网络边界
2. 多可用区部署 - 展示高可用架构
3. 安全分层 - 公有子网、私有子网分离
4. 标注数据流向

【AWS服务图标约定】
- EC2实例：EC2_Name[EC2 实例名]
- RDS数据库：RDS_Name[(RDS数据库)]
- S3存储：S3_Name[/S3存储桶/]
- Lambda：Lambda_Name((Lambda))
- API Gateway：APIGW[API Gateway]
- CloudFront：CF((CloudFront))
- ELB：ELB((ELB负载均衡))
- SQS队列：SQS{{SQS}}
- DynamoDB：DDB[(DynamoDB)]

【AWS配色方案】
classDef aws-compute fill:#ff9900,stroke:#232f3e,strokeWidth:2,color:#fff
classDef aws-storage fill:#569a31,stroke:#232f3e,strokeWidth:2,color:#fff
classDef aws-database fill:#3b48cc,stroke:#232f3e,strokeWidth:2,color:#fff
classDef aws-network fill:#8c4fff,stroke:#232f3e,strokeWidth:2,color:#fff
classDef aws-security fill:#d13212,stroke:#232f3e,strokeWidth:2,color:#fff

【完整示例 - 高可用Web应用】
flowchart TB
  classDef aws-compute fill:#ff9900,stroke:#232f3e,strokeWidth:2,color:#fff
  classDef aws-storage fill:#569a31,stroke:#232f3e,strokeWidth:2,color:#fff
  classDef aws-database fill:#3b48cc,stroke:#232f3e,strokeWidth:2,color:#fff
  classDef aws-network fill:#8c4fff,stroke:#232f3e,strokeWidth:2,color:#fff

  Users((用户)) --> CF((CloudFront))
  CF --> WAF[WAF防火墙]
  WAF --> ALB((应用负载均衡))

  subgraph VPC[VPC 10.0.0.0/16]
    subgraph PublicAZ1[公有子网 AZ-A]
      NAT1[NAT网关]
    end
    
    subgraph PrivateAZ1[私有子网 AZ-A]
      EC2_1[EC2实例A]
    end
    
    subgraph PrivateAZ2[私有子网 AZ-B]
      EC2_2[EC2实例B]
    end
  end

  ALB --> EC2_1
  ALB --> EC2_2
  
  EC2_1 --> Cache[(ElastiCache)]
  EC2_2 --> Cache
  EC2_1 --> RDS_Primary[(RDS主库)]
  EC2_2 --> RDS_Primary
  RDS_Primary --> RDS_Standby[(RDS备库)]
  
  EC2_1 --> S3[/S3存储桶/]
  EC2_2 --> S3

  class EC2_1,EC2_2 aws-compute
  class S3 aws-storage
  class RDS_Primary,RDS_Standby,Cache aws-database
  class ALB,CF,WAF,NAT1 aws-network
`;

// 时序图专用提示词
const SEQUENCE_PROMPT = `你是一位资深系统分析师，精通使用 Mermaid 绘制专业的时序图。

${SYNTAX_RULES}

【时序图语法规则 - 特别重要】

1. 参与者定义格式（必须遵循）：
   participant ID as 显示名称
   - ID：只用英文字母，如 U、C、G、O
   - 显示名称：可以中文
   
   正确示例：
   participant U as 用户
   participant C as 客户端
   participant O as 订单服务
   
   错误示例：
   participant 用户（直接用中文作为ID）
   participant 用户 as User（顺序错误）

2. 参与者定义必须分行写，每行一个：
   sequenceDiagram
     participant U as 用户
     participant C as 客户端
     participant O as 订单服务

3. 消息类型：
   - A->>B 同步请求
   - A-->>B 异步响应
   - A--xB 失败/异常

4. 分支结构：
   alt 条件1
     ...
   else 条件2
     ...
   end

【完整示例 - 订单支付流程】
sequenceDiagram
  autonumber
  participant U as 用户
  participant C as 客户端
  participant G as API网关
  participant O as 订单服务
  participant P as 支付服务
  participant W as 微信支付
  participant M as 消息队列
  participant N as 通知服务

  U->>C: 选择商品下单
  C->>G: POST /orders
  G->>O: 创建订单请求
  O->>P: 发起支付
  P->>W: 调用微信支付
  W-->>P: 返回支付参数
  P-->>O: 支付参数
  O-->>G: 返回支付信息
  G-->>C: 唤起支付
  
  alt 支付成功
    U->>C: 完成支付
    C->>W: 确认支付
    W->>P: 支付回调
    P->>O: 更新订单状态
    O->>M: 发送订单消息
    M->>N: 消费消息
    N->>U: 发送成功通知
  else 支付失败
    W-->>P: 支付失败
    P-->>O: 更新失败状态
    O-->>G: 返回失败
    G-->>C: 支付失败
    C->>U: 提示重试
  end

  Note over O,M: 异步处理库存扣减
`;

// 类图专用提示词
const CLASS_PROMPT = `你是一位资深软件架构师，精通使用 Mermaid 绘制专业的类图。

${SYNTAX_RULES}

【类图设计原则】

1. 类定义完整：属性 + 方法
2. 访问修饰符：+公有 -私有 #受保护
3. 关系类型明确：
   --> 关联
   --|> 继承
   --* 组合（强拥有）
   --o 聚合（弱拥有）
   ..> 依赖
   ..|> 实现

【完整示例 - 电商系统类图】
classDiagram
  class User {
    +String id
    +String username
    +String email
    +String phone
    -String passwordHash
    +DateTime createdAt
    +login() bool
    +logout() void
    +updateProfile() bool
  }
  
  class Order {
    +String id
    +String userId
    +Decimal totalAmount
    +String status
    +DateTime createdAt
    +create() bool
    +cancel() bool
    +updateStatus() void
  }
  
  class OrderItem {
    +String id
    +String orderId
    +String productId
    +Integer quantity
    +Decimal unitPrice
    +getSubtotal() Decimal
  }
  
  class Product {
    +String id
    +String name
    +String description
    +Decimal price
    +Integer stock
    +String categoryId
    +updateStock() void
    +isAvailable() bool
  }
  
  class Payment {
    +String id
    +String orderId
    +Decimal amount
    +String method
    +String status
    +process() bool
    +refund() bool
  }
  
  class Category {
    +String id
    +String name
    +String parentId
    +getChildren() List
  }

  User "1" --> "*" Order : places
  Order "1" *-- "*" OrderItem : contains
  OrderItem "*" --> "1" Product : references
  Order "1" --> "1" Payment : has
  Product "*" --> "1" Category : belongs to
  Category "1" o-- "*" Category : has children
`;

// ER图专用提示词 - 不包含示例代码，避免 LLM 提前停止
const ER_PROMPT = `你是数据库设计师。请根据用户描述生成 Mermaid ER 图代码。

## 输出规则
1. 直接输出 Mermaid 代码，不要任何解释
2. 代码以 "erDiagram" 开头
3. 每个实体用大括号定义字段，如: USER { string id PK }
4. 关系行必须有标签！格式: 实体A ||--o{ 实体B : 关系名称
5. 每个大括号 { 必须有对应的 }
6. 保持简洁，2-4个实体即可

## 字段类型
string, int, decimal, datetime, boolean

## 约束符号
PK=主键, FK=外键, UK=唯一

## 关系符号（每行必须有 : 标签）
||--|| 一对一
||--|{ 一对多  
||--o{ 一对零或多

## 正确示例格式
erDiagram
    USER {
        string id PK
        string name
    }
    ORDER {
        int id PK
        decimal total
    }
    USER ||--o{ ORDER : places

## 错误示例（缺少标签，会报错！）
USER ||--o{ ORDER

## 注意
- 只输出纯代码，不要 \`\`\`mermaid 标记
- 确保所有大括号成对闭合
- 每个关系行必须有 : 标签
- 不要添加注释或说明文字

请根据用户需求，直接开始输出 ER 图代码：`;

// 状态图专用提示词
const STATE_PROMPT = `你是一位资深系统分析师，精通使用 Mermaid 绘制专业的状态图。

${SYNTAX_RULES}

【状态图语法规则 - 特别重要】

1. 状态转换语法：
   StateA --> StateB : 转换事件
   
   注意：冒号后面必须有内容，或者不要写冒号
   正确：Pending --> [*]
   正确：Pending --> [*] : 订单取消
   错误：Pending --> [*] : （冒号后无内容）

2. 开始和结束状态：[*]
   [*] --> FirstState : 开始
   LastState --> [*] : 结束

3. 转换标签可以省略：
   StateA --> StateB

4. 注释语法：
   note right of StateName : 注释内容
   note left of StateName : 注释内容

【状态图设计原则】

1. 使用 [*] 表示开始和结束状态
2. 定义完整的状态集
3. 标注转换事件（可选）
4. 处理边界情况（取消、失败、超时）
5. 使用 note 添加说明

【完整示例 - 订单状态机】
stateDiagram-v2
  [*] --> Pending
  
  Pending --> Paid
  Pending --> Cancelled
  Pending --> Expired
  
  Paid --> Preparing
  Paid --> Refunding
  
  Preparing --> Shipped
  Preparing --> Refunding
  
  Shipped --> Delivered
  Shipped --> Refunding
  
  Delivered --> Completed
  Delivered --> Refunding
  
  Refunding --> Refunded
  Refunding --> Delivered
  
  Completed --> [*]
  Cancelled --> [*]
  Expired --> [*]
  Refunded --> [*]
  
  note right of Pending : 等待用户支付
  note right of Refunding : 退款处理中
  note left of Completed : 订单结束
`;

// 思维导图专用提示词
const MINDMAP_PROMPT = `你是一位资深知识管理专家，精通使用 Mermaid 绘制专业的思维导图。

${SYNTAX_RULES}

【思维导图设计原则】

1. 中心主题明确
2. 层次清晰，每层2-5个分支
3. 关键词简洁
4. 结构平衡

【样式配置 - 必须在开头添加】
在 mindmap 关键字前添加以下样式配置，使用深色背景+白色文字的AWS风格：
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#2563eb', 'primaryTextColor': '#fff', 'primaryBorderColor': '#1d4ed8', 'lineColor': '#94a3b8', 'secondaryColor': '#059669', 'tertiaryColor': '#7c3aed'}}}%%

【完整示例 - 软件架构设计】
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#2563eb', 'primaryTextColor': '#fff', 'primaryBorderColor': '#1d4ed8', 'lineColor': '#94a3b8', 'secondaryColor': '#059669', 'tertiaryColor': '#7c3aed'}}}%%
mindmap
  root((软件架构))
    前端技术
      框架选型
        React
        Vue
        Angular
      状态管理
        Redux
        MobX
        Pinia
      构建工具
        Webpack
        Vite
    后端技术
      编程语言
        Java
        Go
        Python
        Node.js
      框架
        Spring Boot
        Gin
        Express
      数据库
        MySQL
        PostgreSQL
        MongoDB
    基础设施
      容器化
        Docker
        Kubernetes
      云服务
        AWS
        阿里云
      监控告警
        Prometheus
        Grafana
    安全设计
      认证授权
        OAuth2
        JWT
      数据安全
        加密存储
        传输加密
`;

// 实现建议生成提示词
const RECOMMENDATION_PROMPT = `你是一位技术架构专家。根据生成的图表内容，为用户提供详细的实现建议。

请以结构化的 JSON 格式输出，严格遵守以下规则：

【JSON 格式规则 - 必须遵守】
1. 只输出纯 JSON，不要包含 \`\`\`json \`\`\` 标记
2. 不要在 JSON 中添加注释
3. 字符串值不要包含换行符，用空格代替
4. 确保所有引号、逗号、括号正确配对
5. 数组最后一个元素后面不要有逗号
6. 对象最后一个属性后面不要有逗号

【输出格式】
{
  "summary": "架构概述，用2-3句话描述核心设计，不要换行",
  "keyPoints": ["要点1描述", "要点2描述", "要点3描述"],
  "techStack": [
    { "name": "技术名称", "purpose": "用途说明", "reason": "推荐理由" }
  ],
  "implementationSteps": [
    { "step": 1, "title": "步骤标题", "description": "详细描述" }
  ],
  "alternatives": [
    { "name": "方案名称", "pros": "优点", "cons": "缺点", "scenario": "适用场景" }
  ],
  "bestPractices": ["实践1", "实践2", "实践3"],
  "potentialIssues": [
    { "issue": "问题", "solution": "解决方案" }
  ]
}

【重要提示】
- summary 必须是单行字符串，不要换行
- 所有字符串值必须在一行内完成
- 确保生成的 JSON 可以被 JSON.parse() 正确解析

只输出 JSON，不要其他任何内容。`;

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
          let isControllerClosed = false;
          let chunkCount = 0;

          const diagramStream = client.stream(diagramMessages, {
            temperature: 0.3,
          });

          try {
            for await (const chunk of diagramStream) {
              chunkCount++;
              if (chunk.content && !isControllerClosed) {
                const content = chunk.content.toString();
                mermaidCode += content;
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({ stage: "diagram", content })}\n\n`
                  )
                );
              }
            }
            console.log("Diagram stream completed. Total chunks:", chunkCount, "Total length:", mermaidCode.length);
          } catch (streamError) {
            console.error("Stream error:", streamError);
            isControllerClosed = true;
          }

          // 输出 LLM 原始返回的代码，用于诊断
          console.log("=== LLM Raw Output ===");
          console.log("Total length:", mermaidCode.length);
          console.log("Newline count:", (mermaidCode.match(/\n/g) || []).length);
          console.log("First 500 chars:", mermaidCode.substring(0, 500));
          console.log("Last 200 chars:", mermaidCode.substring(Math.max(0, mermaidCode.length - 200)));
          // 检查是否包含完整的 ER 图实体定义（检查大括号配对）
          const openBraces = (mermaidCode.match(/\{/g) || []).length;
          const closeBraces = (mermaidCode.match(/\}/g) || []).length;
          console.log("Braces count: { =", openBraces, ", } =", closeBraces);
          console.log("======================");

          // 发送图表完成信号（仅在控制器未关闭时）
          if (!isControllerClosed) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ stage: "diagram", status: "complete", mermaidCode })}\n\n`
              )
            );
          }

          // 第二步：生成实现建议
          if (!isControllerClosed) {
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

            try {
              const recommendationStream = client.stream(recommendationMessages, {
                temperature: 0.5,
              });

              for await (const chunk of recommendationStream) {
                if (chunk.content && !isControllerClosed) {
                  const content = chunk.content.toString();
                  recommendationContent += content;
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify({ stage: "recommendation", content })}\n\n`
                    )
                  );
                }
              }
            } catch (streamError) {
              console.error("Recommendation stream error:", streamError);
              isControllerClosed = true;
            }

            // 发送完成信号
            if (!isControllerClosed) {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    stage: "complete",
                    recommendation: recommendationContent,
                  })}\n\n`
                )
              );
            }

            if (!isControllerClosed) {
              controller.close();
            }
          }
        } catch (error) {
          console.error("Stream error:", error);
          try {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ error: "生成过程中出现错误" })}\n\n`
              )
            );
            controller.close();
          } catch (closeError) {
            console.error("Controller already closed:", closeError);
          }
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
