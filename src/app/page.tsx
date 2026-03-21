"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MermaidRenderer } from "@/components/mermaid-renderer";
import { RecommendationPanel } from "@/components/recommendation-panel";
import { ExportButton } from "@/components/export-button";
import {
  Sparkles,
  Upload,
  FileText,
  Trash2,
  Wand2,
  ChevronRight,
  Github,
  Zap,
} from "lucide-react";

const DIAGRAM_TYPES = [
  { value: "flowchart", label: "流程图", icon: "📊" },
  { value: "architecture", label: "技术架构图", icon: "🏗️" },
  { value: "aws", label: "AWS 云架构", icon: "☁️" },
  { value: "sequence", label: "时序图", icon: "📈" },
  { value: "classDiagram", label: "类图", icon: "📋" },
  { value: "stateDiagram", label: "状态图", icon: "🔄" },
  { value: "erDiagram", label: "ER 图", icon: "🗃️" },
  { value: "mindmap", label: "思维导图", icon: "🧠" },
];

const EXAMPLE_PROMPTS = [
  {
    title: "电商微服务架构",
    prompt:
      "设计一个完整的电商微服务架构，包含：客户端层（Web、App、小程序），接入层（CDN、负载均衡、API网关），服务层（用户服务、商品服务、订单服务、支付服务、库存服务、通知服务），数据层（MySQL分库分表、Redis缓存集群、MongoDB商品库、Elasticsearch搜索），消息队列（RabbitMQ），外部服务（支付宝、微信支付、短信网关、对象存储）。请展示完整的服务调用关系和数据流向。",
    type: "architecture",
  },
  {
    title: "高可用AWS架构",
    prompt:
      "设计一个高可用的Web应用AWS架构，跨两个可用区部署。包含：Route53 DNS，CloudFront CDN，WAF防火墙，ALB负载均衡，EC2自动伸缩组，ElastiCache Redis集群，RDS MySQL主从复制，S3静态资源和日志存储，SQS消息队列，CloudWatch监控。请标注VPC、公有子网、私有子网的网络拓扑。",
    type: "aws",
  },
  {
    title: "订单支付时序图",
    prompt:
      "绘制一个完整的订单支付流程时序图，参与者包括：用户、客户端、API网关、订单服务、支付服务、风控服务、微信支付、支付宝、消息队列、通知服务。流程包括：下单、风控校验、支付方式选择、支付网关调用、异步通知、订单状态更新、库存扣减、消息推送等步骤。请处理支付成功、失败、超时等分支场景。",
    type: "sequence",
  },
  {
    title: "电商系统ER图",
    prompt:
      "设计一个电商系统的数据库ER图，包含以下实体：用户(用户ID、用户名、密码、邮箱、手机、创建时间)，商品(商品ID、名称、描述、价格、库存、分类ID)，分类(分类ID、名称、父分类ID)，订单(订单ID、用户ID、总金额、状态、创建时间)，订单项(订单项ID、订单ID、商品ID、数量、单价)，支付(支付ID、订单ID、金额、支付方式、状态)，地址(地址ID、用户ID、省市区、详细地址)。请正确标注主键、外键和关系类型。",
    type: "erDiagram",
  },
];

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [diagramType, setDiagramType] = useState("flowchart");
  const [mermaidCode, setMermaidCode] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [documentContent, setDocumentContent] = useState("");
  const [activeTab, setActiveTab] = useState<"diagram" | "code">("diagram");
  const diagramRef = useRef<HTMLDivElement>(null);

  // 解析上传的文档
  const handleFileUpload = async (file: File) => {
    setUploadedFile(file);

    // 读取文件内容
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setDocumentContent(content);
    };

    if (file.type === "application/pdf") {
      // 对于 PDF，这里简化处理，实际应该用 PDF 解析库
      setDocumentContent(`[PDF 文档: ${file.name}] - 请在文本框中描述您想从 PDF 中提取的架构信息`);
    } else {
      reader.readAsText(file);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileUpload(file);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const generateDiagram = async () => {
    if (!prompt.trim() && !documentContent.trim()) return;

    setIsGenerating(true);
    setMermaidCode("");
    setRecommendation("");

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          diagramType,
          documentContent,
        }),
      });

      if (!response.ok) {
        throw new Error("生成失败");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("无法读取响应");

      const decoder = new TextDecoder();
      let accumulatedCode = "";
      let accumulatedRecommendation = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));

              if (data.stage === "diagram" && data.content) {
                accumulatedCode += data.content;
                setMermaidCode(accumulatedCode);
              }

              if (data.stage === "recommendation" && data.content) {
                accumulatedRecommendation += data.content;
                setRecommendation(accumulatedRecommendation);
              }
            } catch {
              // 忽略解析错误
            }
          }
        }
      }
    } catch (error) {
      console.error("Generation error:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const clearAll = () => {
    setPrompt("");
    setMermaidCode("");
    setRecommendation("");
    setUploadedFile(null);
    setDocumentContent("");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-50 border-b bg-white/80 backdrop-blur-md dark:bg-slate-900/80">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg">
              <Wand2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                AI 架构图生成器
              </h1>
              <p className="text-xs text-muted-foreground">
                一句话生成专业架构图
              </p>
            </div>
          </div>
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <Github className="h-4 w-4" />
            GitHub
          </a>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div className="grid lg:grid-cols-2 gap-6">
          {/* 左侧：输入区 */}
          <div className="space-y-4">
            {/* 图表类型选择 */}
            <Card className="border-border/50 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-500" />
                  选择图表类型
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Select value={diagramType} onValueChange={setDiagramType}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="选择图表类型" />
                  </SelectTrigger>
                  <SelectContent>
                    {DIAGRAM_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        <span className="flex items-center gap-2">
                          <span>{type.icon}</span>
                          <span>{type.label}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* 输入区 */}
            <Card className="border-border/50 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">描述您的需求</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  placeholder="例如：设计一个电商系统的微服务架构，包含用户服务、商品服务、订单服务、支付服务..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="min-h-32 resize-none"
                  disabled={isGenerating}
                />

                {/* 文件上传区 */}
                <div
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  className="border-2 border-dashed border-border/50 rounded-lg p-4 text-center hover:border-primary/50 hover:bg-primary/5 transition-colors cursor-pointer"
                  onClick={() => {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = ".txt,.md,.json,.yaml,.pdf,.doc,.docx";
                    input.onchange = (e) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      if (file) handleFileUpload(file);
                    };
                    input.click();
                  }}
                >
                  {uploadedFile ? (
                    <div className="flex items-center justify-center gap-2 text-sm">
                      <FileText className="h-4 w-4 text-green-500" />
                      <span className="text-foreground">
                        {uploadedFile.name}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setUploadedFile(null);
                          setDocumentContent("");
                        }}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">
                      <Upload className="h-5 w-5 mx-auto mb-2" />
                      拖拽或点击上传文档（支持 .txt, .md, .json 等）
                    </div>
                  )}
                </div>

                {/* 操作按钮 */}
                <div className="flex gap-3">
                  <Button
                    onClick={generateDiagram}
                    disabled={isGenerating || (!prompt.trim() && !documentContent.trim())}
                    className="flex-1 gap-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
                  >
                    {isGenerating ? (
                      <>
                        <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        生成中...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        生成图表
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={clearAll}
                    disabled={isGenerating}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 示例提示 */}
            <Card className="border-border/50 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-muted-foreground">
                  快速开始示例
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {EXAMPLE_PROMPTS.map((example, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      setPrompt(example.prompt);
                      setDiagramType(example.type);
                    }}
                    className="w-full text-left p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
                    disabled={isGenerating}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">
                        {example.title}
                      </span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                      {example.prompt}
                    </p>
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* 右侧：结果展示区 */}
          <div className="space-y-4">
            {mermaidCode ? (
              <>
                {/* 图表展示 */}
                <Card className="border-border/50 shadow-sm overflow-hidden">
                  <CardHeader className="pb-3 flex flex-row items-center justify-between">
                    <CardTitle className="text-base">生成结果</CardTitle>
                    <div className="flex items-center gap-2">
                      <div className="flex rounded-lg border border-border p-1">
                        <button
                          onClick={() => setActiveTab("diagram")}
                          className={`px-3 py-1 text-sm rounded-md transition-colors ${
                            activeTab === "diagram"
                              ? "bg-primary text-primary-foreground"
                              : "hover:bg-muted"
                          }`}
                        >
                          图表
                        </button>
                        <button
                          onClick={() => setActiveTab("code")}
                          className={`px-3 py-1 text-sm rounded-md transition-colors ${
                            activeTab === "code"
                              ? "bg-primary text-primary-foreground"
                              : "hover:bg-muted"
                          }`}
                        >
                          代码
                        </button>
                      </div>
                      <ExportButton
                        mermaidCode={mermaidCode}
                        containerRef={diagramRef}
                      />
                    </div>
                  </CardHeader>
                  <CardContent>
                    {activeTab === "diagram" ? (
                      <div
                        ref={diagramRef}
                        className="min-h-64 bg-white rounded-lg p-4 flex items-center justify-center overflow-auto"
                      >
                        <MermaidRenderer code={mermaidCode} animated />
                      </div>
                    ) : (
                      <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg text-sm overflow-auto max-h-96 font-mono">
                        <code>{mermaidCode}</code>
                      </pre>
                    )}
                  </CardContent>
                </Card>

                {/* 实现建议 */}
                {recommendation && (
                  <RecommendationPanel content={recommendation} />
                )}
              </>
            ) : (
              /* 空状态 */
              <Card className="border-border/50 shadow-sm h-96 flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 flex items-center justify-center">
                    <Wand2 className="h-8 w-8 text-blue-500" />
                  </div>
                  <h3 className="text-lg font-medium text-foreground mb-2">
                    开始生成您的图表
                  </h3>
                  <p className="text-sm max-w-xs mx-auto">
                    在左侧输入描述或上传文档，AI 将自动为您生成专业的架构图和实现建议
                  </p>
                </div>
              </Card>
            )}
          </div>
        </div>

        {/* 功能介绍 */}
        <div className="mt-12 grid md:grid-cols-3 gap-6">
          <Card className="border-border/50 shadow-sm bg-gradient-to-br from-blue-50 to-transparent dark:from-blue-950/30 dark:to-transparent">
            <CardContent className="pt-6">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mb-4">
                <Sparkles className="h-6 w-6 text-blue-500" />
              </div>
              <h3 className="font-semibold mb-2">智能生成</h3>
              <p className="text-sm text-muted-foreground">
                AI 自动理解您的需求，生成专业的 Mermaid 图表代码，支持多种图表类型
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm bg-gradient-to-br from-purple-50 to-transparent dark:from-purple-950/30 dark:to-transparent">
            <CardContent className="pt-6">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center mb-4">
                <Zap className="h-6 w-6 text-purple-500" />
              </div>
              <h3 className="font-semibold mb-2">实现建议</h3>
              <p className="text-sm text-muted-foreground">
                不仅生成图表，还提供技术栈推荐、实现步骤、替代方案等完整建议
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm bg-gradient-to-br from-green-50 to-transparent dark:from-green-950/30 dark:to-transparent">
            <CardContent className="pt-6">
              <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center mb-4">
                <FileText className="h-6 w-6 text-green-500" />
              </div>
              <h3 className="font-semibold mb-2">多格式导出</h3>
              <p className="text-sm text-muted-foreground">
                支持导出为 PNG、SVG、HTML、Markdown 等多种格式，方便分享和文档集成
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
