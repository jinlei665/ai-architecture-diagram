import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

export const runtime = "nodejs";

interface GenerateRequest {
  prompt: string;
  diagramType: string;
  documentContent?: string;
}

// 通用 Mermaid 语法规则
const COMMON_RULES = `
【重要语法规则 - 必须遵守】
1. 节点文本中禁止使用 HTML 标签（如 <br/>、<b> 等）
2. 节点文本中禁止使用括号 ()、[]、{}，改用中文括号（）【】｛｝
3. 节点文本中禁止使用特殊符号 / \ | 等，用中文或英文描述替代
4. 节点 ID 只能使用英文字母、数字和下划线，不能以数字开头
5. 节点文本换行使用 #quot; 或直接分行，不要使用 <br/>
6. 确保所有引号成对出现，字符串正确闭合
7. 节点文本尽量简洁，避免过长
8. 只输出 mermaid 代码块，不要其他解释文字

【格式规范 - 极其重要】
1. 每个节点定义必须在单独一行！
   ✅ 正确：
   UserDB[用户数据库]
   OrderDB[订单数据库]
   ❌ 错误：UserDB[用户数据库] OrderDB[订单数据库]
2. 只有当节点之间有连接关系时（使用 --> 或 --- 等连接符），才能放在同一行
   ✅ 正确：A[服务A] --> B[服务B]
   ❌ 错误：A[服务A] B[服务B]
3. subgraph 必须有对应的 end
4. 使用正确的缩进（2或4空格）
5. 每行结尾不要有多余空格`;

// 图表类型对应的系统提示词
const DIAGRAM_PROMPTS: Record<string, string> = {
  flowchart: `你是一个专业的流程图生成专家。根据用户描述生成 Mermaid 流程图代码。
【语法规范】
1. 使用 flowchart TD（自上而下）或 flowchart LR（从左到右）
2. 节点形状：
   - 矩形：A[文字]
   - 圆角矩形：A(文字)
   - 圆形：A((文字))
   - 菱形：A{文字}
   - 平行四边形：A[/文字/]
   - 圆柱形：A[(文字)]
3. 连接线：
   - 实线箭头：A --> B
   - 实线无箭头：A --- B
   - 虚线箭头：A -.-> B
   - 带文字连接：A -->|文字| B
4. 子图：subgraph 标题 ... end
5. 样式：classDef 类名 样式属性;
${COMMON_RULES}`,

  architecture: `你是一个专业的技术架构图生成专家。根据用户描述生成 Mermaid 架构图。
【语法规范】
1. 使用 flowchart TB 展示架构层次
2. 使用 subgraph 区分不同层级，例如：
   subgraph 前端层
     Web[Web应用]
   end
3. 组件命名清晰，用中文描述功能
4. 清晰展示数据流向和依赖关系
5. 使用不同形状区分不同类型的组件
6. 保持图表简洁，避免过于复杂
${COMMON_RULES}`,

  aws: `你是一个专业的 AWS 架构图生成专家。根据用户描述生成 AWS 云架构图。
【语法规范】
1. 使用 flowchart TB 展示架构
2. 使用 subgraph 区分 VPC、可用区、安全组等
3. 常用 AWS 服务命名：
   - EC2: EC2[EC2 计算实例]
   - RDS: RDS[(RDS 数据库)]
   - S3: S3[/S3 存储/]
   - Lambda: Lambda((Lambda))
   - APIGW[API Gateway]
   - CF[CloudFront CDN]
   - ELB((负载均衡))
4. 清晰展示网络拓扑和数据流
${COMMON_RULES}`,

  sequence: `你是一个专业的时序图生成专家。根据用户描述生成 Mermaid 时序图。
【语法规范】
1. 使用 sequenceDiagram 语法
2. 定义参与者：participant A as 参与者A
3. 消息类型：
   - 实线箭头：A->>B: 消息
   - 虚线箭头：A-->>B: 返回
   - 异步：A-)B: 异步消息
4. 注释：Note over A,B: 注释内容
5. 控制结构：
   - alt 条件1 ... else 条件2 ... end
   - opt 可选 ... end
   - loop 循环 ... end
6. 激活状态：activate A / deactivate A
${COMMON_RULES}`,

  classDiagram: `你是一个专业的类图生成专家。根据用户描述生成 Mermaid 类图。
【语法规范】
1. 使用 classDiagram 语法
2. 定义类：
   class Animal {
     +String name
     +void eat()
   }
3. 访问修饰符：+公有 -私有 #受保护
4. 关系类型：
   --|> 继承
   --* 组合
   --o 聚合
   --> 关联
   -- 依赖
   .. 实现
5. 类标注：<<interface>> <<abstract>>
${COMMON_RULES}`,

  stateDiagram: `你是一个专业的状态图生成专家。根据用户描述生成 Mermaid 状态图。
【语法规范】
1. 使用 stateDiagram-v2 语法
2. 开始状态：[*]
3. 结束状态：[*]
4. 状态转换：状态A --> 状态B : 事件
5. 复合状态：
   state 父状态 {
     state 子状态1
     state 子状态2
   }
6. 注释：note right of 状态名 : 注释内容
${COMMON_RULES}`,

  erDiagram: `你是一个专业的 ER 图生成专家。根据用户描述生成 Mermaid ER 图。
【语法规范】
1. 使用 erDiagram 语法
2. 定义实体：
   ENTITY {
     string field1
     int field2
   }
3. 关系类型：
   ||--|| 一对一
   ||--|{ 一对多
   }|--|{ 多对多
   ||--o{ 零或多
4. 关系标签：ENTITY1 ||--|{ ENTITY2 : 包含
${COMMON_RULES}`,

  mindmap: `你是一个专业的思维导图生成专家。根据用户描述生成 Mermaid 思维导图。
【语法规范】
1. 使用 mindmap 语法
2. 使用缩进表示层级关系
3. 节点形状（可选）：
   - 圆形：((文字))
   - 方形：[[文字]]
   - 圆角：{{文字}}
4. 根节点：root((中心主题))
5. 子节点使用缩进，每级缩进2空格
${COMMON_RULES}`,
};

// 实现建议生成提示词
const RECOMMENDATION_PROMPT = `你是一个技术架构专家。根据生成的图表内容，为用户提供实现建议。
请以结构化的 JSON 格式输出，包含以下字段：
{
  "summary": "架构/流程概述（2-3句话）",
  "keyPoints": ["关键点1", "关键点2", "关键点3"],
  "techStack": [
    { "name": "技术名称", "purpose": "用途", "reason": "推荐理由" }
  ],
  "implementationSteps": [
    { "step": 1, "title": "步骤标题", "description": "详细描述" }
  ],
  "alternatives": [
    { "name": "替代方案名称", "pros": "优点", "cons": "缺点" }
  ],
  "bestPractices": ["最佳实践1", "最佳实践2"]
}
只输出 JSON，不要其他内容。`;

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
              content: `用户需求：${userInput}\n\n生成的图表代码：\n${mermaidCode}\n\n请提供实现建议。`,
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
