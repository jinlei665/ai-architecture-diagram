"use client";

import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
  Code2,
  Image,
  Lightbulb,
  FileCode,
  AlertCircle,
  Loader2,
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
      "设计一个完整的电商微服务架构，包含客户端层、接入层、服务层、数据层和外部服务。",
    type: "architecture",
  },
  {
    title: "高可用AWS架构",
    prompt:
      "设计一个高可用的Web应用AWS架构，跨两个可用区部署。",
    type: "aws",
  },
  {
    title: "订单支付时序图",
    prompt:
      "绘制订单支付流程时序图，包含用户、客户端、订单服务、支付服务等参与者。",
    type: "sequence",
  },
  {
    title: "电商系统ER图",
    prompt:
      "设计电商系统的数据库ER图，包含用户、商品、订单等实体。",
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

  const handleFileUpload = async (file: File) => {
    setUploadedFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setDocumentContent(content);
    };

    if (file.type === "application/pdf") {
      setDocumentContent(`[PDF 文档: ${file.name}]`);
    } else {
      reader.readAsText(file);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, diagramType, documentContent }),
      });

      if (!response.ok) throw new Error("生成失败");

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
            } catch { /* ignore */ }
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

  const hasContent = mermaidCode || recommendation;

  return (
    <div className="h-screen flex flex-col bg-[#0a0a0f] text-slate-100 overflow-hidden">
      {/* Header */}
      <header className="shrink-0 border-b border-white/5 bg-[#0a0a0f]/80 backdrop-blur-xl z-50">
        <div className="px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Wand2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
                AI 架构图生成器
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Powered by Mermaid</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex min-h-0">
        {/* Left Panel - Input */}
        <aside className="w-80 shrink-0 border-r border-white/5 bg-[#0c0c12] flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Diagram Type */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                图表类型
              </label>
              <Select value={diagramType} onValueChange={setDiagramType}>
                <SelectTrigger className="bg-[#14141c] border-white/10 text-slate-200 hover:bg-[#1a1a24]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#14141c] border-white/10">
                  {DIAGRAM_TYPES.map((type) => (
                    <SelectItem 
                      key={type.value} 
                      value={type.value}
                      className="text-slate-200 focus:bg-white/5 focus:text-white"
                    >
                      <span className="flex items-center gap-2">
                        <span>{type.icon}</span>
                        <span>{type.label}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Prompt Input */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                描述需求
              </label>
              <Textarea
                placeholder="描述您想要的架构或流程..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="min-h-32 bg-[#14141c] border-white/10 text-slate-200 placeholder:text-slate-600 resize-none focus:border-violet-500/50"
                disabled={isGenerating}
              />
            </div>

            {/* File Upload */}
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              className="border border-dashed border-white/10 rounded-lg p-4 text-center hover:border-violet-500/30 hover:bg-violet-500/5 transition-all cursor-pointer"
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = ".txt,.md,.json,.yaml";
                input.onchange = (e) => {
                  const file = (e.target as HTMLInputElement).files?.[0];
                  if (file) handleFileUpload(file);
                };
                input.click();
              }}
            >
              {uploadedFile ? (
                <div className="flex items-center justify-center gap-2 text-sm">
                  <FileText className="h-4 w-4 text-emerald-400" />
                  <span className="text-slate-300">{uploadedFile.name}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setUploadedFile(null);
                      setDocumentContent("");
                    }}
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="text-sm text-slate-500">
                  <Upload className="h-4 w-4 mx-auto mb-1" />
                  上传文档
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <Button
                onClick={generateDiagram}
                disabled={isGenerating || (!prompt.trim() && !documentContent.trim())}
                className="flex-1 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white shadow-lg shadow-violet-500/25"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    生成中...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    生成图表
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={clearAll}
                disabled={isGenerating}
                className="border-white/10 bg-transparent text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>

            {/* Examples */}
            <div className="space-y-2 pt-4 border-t border-white/5">
              <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                示例
              </label>
              <div className="space-y-1">
                {EXAMPLE_PROMPTS.map((example, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      setPrompt(example.prompt);
                      setDiagramType(example.type);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-white/[0.02] hover:bg-white/[0.05] transition-colors group"
                    disabled={isGenerating}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-300 group-hover:text-white">
                        {example.title}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-600 group-hover:text-violet-400" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Right Panel - Output */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#0a0a0f] overflow-hidden">
          {hasContent ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Diagram Area */}
              <div className="flex-1 min-h-0 flex flex-col">
                {/* Toolbar - Sticky */}
                <div className="px-6 py-3 border-b border-white/5 flex items-center justify-between bg-[#0a0a0f]">
                  <div className="flex items-center gap-1 bg-[#14141c] rounded-lg p-1">
                    <button
                      onClick={() => setActiveTab("diagram")}
                      className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-md transition-all ${
                        activeTab === "diagram"
                          ? "bg-violet-500/20 text-violet-400"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      <Image className="h-4 w-4" />
                      图表
                    </button>
                    <button
                      onClick={() => setActiveTab("code")}
                      className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-md transition-all ${
                        activeTab === "code"
                          ? "bg-violet-500/20 text-violet-400"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      <Code2 className="h-4 w-4" />
                      代码
                    </button>
                  </div>
                  <ExportButton
                    mermaidCode={mermaidCode}
                    containerRef={diagramRef}
                  />
                </div>

                {/* Content */}
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                  {activeTab === "diagram" ? (
                    <div
                      ref={diagramRef}
                      className="flex-1 min-h-0 bg-[#0e0e14] overflow-hidden"
                    >
                      {mermaidCode ? (
                        <MermaidRenderer code={mermaidCode} animated className="h-full w-full" />
                      ) : isGenerating ? (
                        <div className="h-full flex items-center justify-center">
                          <div className="text-center">
                            <Loader2 className="h-8 w-8 animate-spin text-violet-500 mx-auto mb-3" />
                            <p className="text-slate-500">正在生成图表...</p>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="flex-1 min-h-[400px] bg-[#0e0e14] p-4 overflow-auto">
                      <pre className="text-sm text-slate-300 font-mono whitespace-pre-wrap">
                        <code>{mermaidCode || "暂无代码"}</code>
                      </pre>
                    </div>
                  )}
                </div>
              </div>

              {/* Recommendation Panel - Scrollable */}
              {recommendation && (
                <div className="border-t border-white/5 bg-[#0c0c12] p-4 max-h-[300px] overflow-y-auto">
                  <RecommendationPanel content={recommendation} />
                </div>
              )}
            </div>
          ) : (
            /* Empty State */
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="text-center max-w-md">
                <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center">
                  <Wand2 className="h-10 w-10 text-violet-400" />
                </div>
                <h2 className="text-2xl font-semibold text-white mb-3">
                  开始创建架构图
                </h2>
                <p className="text-slate-500 mb-6">
                  在左侧输入您的需求描述，AI 将自动生成专业的技术架构图、流程图、时序图等多种图表
                </p>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="p-3 rounded-lg bg-white/[0.02]">
                    <Image className="h-5 w-5 text-violet-400 mx-auto mb-2" />
                    <p className="text-xs text-slate-400">多种图表</p>
                  </div>
                  <div className="p-3 rounded-lg bg-white/[0.02]">
                    <Lightbulb className="h-5 w-5 text-amber-400 mx-auto mb-2" />
                    <p className="text-xs text-slate-400">智能建议</p>
                  </div>
                  <div className="p-3 rounded-lg bg-white/[0.02]">
                    <FileCode className="h-5 w-5 text-emerald-400 mx-auto mb-2" />
                    <p className="text-xs text-slate-400">多格式导出</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
