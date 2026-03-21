import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

export const runtime = "nodejs";

interface GenerateRequest {
  prompt: string;
  diagramType: string;
  documentContent?: string;
}

// 图表类型对应的系统提示词
const DIAGRAM_PROMPTS: Record<string, string> = {
  flowchart: `你是一个专业的流程图生成专家。根据用户描述生成 Mermaid 流程图代码。
规则：
1. 使用 flowchart TD 或 flowchart LR 方向
2. 节点形状：矩形([文字])、圆角((文字))、菱形{文字}、平行四边形[/文字/]
3. 连接线：--> 带箭头，--- 不带箭头，-.-> 虚线箭头
4. 子图：subgraph ... end
5. 样式：使用 classDef 定义样式
请确保语法正确，节点 ID 使用英文，显示文字使用中文。只输出 mermaid 代码块，不要其他解释。`,

  architecture: `你是一个专业的技术架构图生成专家。根据用户描述生成 Mermaid 架构图。
规则：
1. 使用 flowchart TB 展示架构层次
2. 使用 subgraph 区分不同层级（前端、后端、数据库、第三方服务等）
3. 使用不同样式区分不同类型的组件
4. 清晰展示数据流向和依赖关系
5. 添加必要的样式使架构图更专业美观
只输出 mermaid 代码块，不要其他解释。`,

  aws: `你是一个专业的 AWS 架构图生成专家。根据用户描述生成 AWS 云架构图。
规则：
1. 使用 flowchart TB 展示架构
2. 使用 subgraph 区分 VPC、可用区、安全组等
3. 常用 AWS 服务图标标识：
   - EC2: 计算实例
   - RDS: 数据库
   - S3: 存储
   - Lambda: 无服务器
   - API Gateway: API网关
   - CloudFront: CDN
   - ELB: 负载均衡
4. 展示网络拓扑和数据流
5. 添加安全组和 IAM 相关标注
只输出 mermaid 代码块，不要其他解释。`,

  sequence: `你是一个专业的时序图生成专家。根据用户描述生成 Mermaid 时序图。
规则：
1. 使用 sequenceDiagram 语法
2. participant 定义参与者
3. 使用 ->> 实线箭头，-->> 虚线箭头
4. 使用 Note over 添加注释
5. 使用 alt/else/opt/loop 控制结构
6. 使用 activate/deactivate 显示激活状态
只输出 mermaid 代码块，不要其他解释。`,

  classDiagram: `你是一个专业的类图生成专家。根据用户描述生成 Mermaid 类图。
规则：
1. 使用 classDiagram 语法
2. 定义类：class ClassName
3. 定义属性：+publicField : Type
4. 定义方法：+publicMethod() : ReturnType
5. 关系：--|> 继承，--* 组合，--o 聚合，--> 关联，-- 依赖
6. 使用 <<interface>> 或 <<abstract>> 标注类型
只输出 mermaid 代码块，不要其他解释。`,

  stateDiagram: `你是一个专业的状态图生成专家。根据用户描述生成 Mermaid 状态图。
规则：
1. 使用 stateDiagram-v2 语法
2. 使用 [*] 表示开始和结束状态
3. 使用 --> 定义状态转换
4. 使用 state "状态名" as alias 定义状态
5. 使用 note right of 添加注释
6. 支持复合状态 state StateName { ... }
只输出 mermaid 代码块，不要其他解释。`,

  erDiagram: `你是一个专业的 ER 图生成专家。根据用户描述生成 Mermaid ER 图。
规则：
1. 使用 erDiagram 语法
2. 定义实体：ENTITY { type field }
3. 关系：||--|| 一对一，||--|{ 一对多，}|--|{ 多对多
4. 添加关系标签
5. 使用 camelCase 命名属性
只输出 mermaid 代码块，不要其他解释。`,

  mindmap: `你是一个专业的思维导图生成专家。根据用户描述生成 Mermaid 思维导图。
规则：
1. 使用 mindmap 语法
2. 使用缩进表示层级关系
3. 支持多种形状：((圆形))、[[方形]]、{{圆角}}、))云形((
4. 支持图标和样式
5. 层次清晰，结构合理
只输出 mermaid 代码块，不要其他解释。`,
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
