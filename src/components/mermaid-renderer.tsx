"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import mermaid from "mermaid";
import { Loader2 } from "lucide-react";

interface MermaidRendererProps {
  code: string;
  className?: string;
  animated?: boolean;
  isStreaming?: boolean; // 是否正在流式接收数据
}

// 检测图表类型的关键字
const DIAGRAM_KEYWORDS = [
  "flowchart",
  "graph",
  "sequenceDiagram",
  "classDiagram",
  "stateDiagram",
  "erDiagram",
  "journey",
  "gantt",
  "pie",
  "mindmap",
  "gitGraph",
  "quadrantChart",
  "requirementDiagram",
  "c4context",
];

// 初始化 mermaid（只执行一次）
let mermaidInitialized = false;

function initMermaid() {
  if (mermaidInitialized) return;
  
  mermaid.initialize({
    startOnLoad: false,
    theme: "dark",
    securityLevel: "loose",
    fontFamily: "system-ui, -apple-system, sans-serif",
    flowchart: {
      useMaxWidth: true,
      htmlLabels: true,
      curve: "basis",
      padding: 20,
    },
    sequence: {
      useMaxWidth: true,
      diagramMarginX: 10,
      diagramMarginY: 10,
      actorMargin: 50,
      width: 150,
      height: 65,
    },
    mindmap: {
      useMaxWidth: true,
      padding: 20,
    },
    er: {
      useMaxWidth: true,
    },
    themeVariables: {
      darkMode: true,
      background: "#0a0a0f",
      primaryColor: "#2563eb",
      primaryTextColor: "#ffffff",
      primaryBorderColor: "#3b82f6",
      lineColor: "#94a3b8",
      secondaryColor: "#059669",
      tertiaryColor: "#7c3aed",
    },
  });
  
  mermaidInitialized = true;
}

// 严格的代码完整性检查（用于实时渲染）
function isCodeCompleteEnough(code: string): boolean {
  const trimmed = code.trim();
  
  // 至少要有一些内容
  if (trimmed.length < 100) return false;
  
  // 必须包含图表类型声明
  const hasDiagramType = DIAGRAM_KEYWORDS.some((keyword) =>
    trimmed.toLowerCase().includes(keyword.toLowerCase())
  );
  if (!hasDiagramType) return false;
  
  // ===== 严格的括号检查 =====
  
  // 方括号 [] - 用于矩形节点
  const openSquare = (trimmed.match(/\[/g) || []).length;
  const closeSquare = (trimmed.match(/\]/g) || []).length;
  if (openSquare !== closeSquare) return false;
  
  // 圆括号 () - 用于圆形节点
  const openParen = (trimmed.match(/\(/g) || []).length;
  const closeParen = (trimmed.match(/\)/g) || []).length;
  if (openParen !== closeParen) return false;
  
  // 大括号 {} - 用于菱形节点或 ER 图
  const isERDiagram = /\berdiagram\b/i.test(trimmed);
  if (!isERDiagram) {
    const openBrace = (trimmed.match(/\{/g) || []).length;
    const closeBrace = (trimmed.match(/\}/g) || []).length;
    if (openBrace !== closeBrace) return false;
  }
  
  // ===== 特殊节点形状检查 =====
  
  // 圆柱形节点 [()] 或 [(...)]
  const cylinderOpen = (trimmed.match(/\[\(/g) || []).length;
  const cylinderClose = (trimmed.match(/\)\]/g) || []).length;
  if (cylinderOpen !== cylinderClose) return false;
  
  // 六边形节点 {{...}}
  const hexOpen = (trimmed.match(/\{\{/g) || []).length;
  const hexClose = (trimmed.match(/\}\}/g) || []).length;
  if (hexOpen !== hexClose) return false;
  
  // ===== subgraph/end 检查 =====
  const subgraphCount = (trimmed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (trimmed.match(/\bend\b/gi) || []).length;
  if (subgraphCount !== endCount) return false;
  
  // ===== 引号检查 =====
  const doubleQuotes = (trimmed.match(/"/g) || []).length;
  if (doubleQuotes % 2 !== 0) return false;
  
  // ===== 检查最后一行是否完整 =====
  const lines = trimmed.split("\n");
  const lastLine = lines[lines.length - 1]?.trim() || "";
  
  // 如果最后一行以这些符号结尾，说明不完整
  if (/(-->|-->>|---|->>|->|\.\.>|==>|<-->|,|\||\&)$/i.test(lastLine)) {
    return false;
  }
  
  // 如果最后一行是未完成的 classDef
  if (lastLine.startsWith("classDef ") && !/\w+:\S+/.test(lastLine)) {
    return false;
  }
  
  // 如果最后一行是未完成的 class
  if (lastLine.startsWith("class ")) {
    const parts = lastLine.substring(6).trim().split(/[\s,]+/);
    if (parts.length < 2) return false;
  }
  
  return true;
}

// 清理和修复 Mermaid 代码
function sanitizeMermaidCode(code: string): string {
  let cleanCode = code.trim();
  
  // 移除代码块标记
  if (cleanCode.startsWith("```mermaid")) {
    cleanCode = cleanCode.slice(10);
  } else if (cleanCode.startsWith("```")) {
    cleanCode = cleanCode.slice(3);
  }
  
  if (cleanCode.endsWith("```")) {
    cleanCode = cleanCode.slice(0, -3);
  }
  
  // 处理字面上的 \n 字符串
  if (cleanCode.includes('\\n')) {
    cleanCode = cleanCode.replace(/\\n/g, '\n');
  }
  
  // 移除 markdown 格式
  const lines = cleanCode.split("\n");
  const cleanLines: string[] = [];
  let inDiagram = false;
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    // 检测图表类型开始
    if (DIAGRAM_KEYWORDS.some(keyword => 
      trimmed.toLowerCase().startsWith(keyword.toLowerCase()) ||
      trimmed.toLowerCase().includes(keyword.toLowerCase() + " ")
    )) {
      inDiagram = true;
    }
    
    if (inDiagram) {
      // 跳过纯 Markdown 格式的行
      if (trimmed.startsWith("#") && !trimmed.includes("classDef")) continue;
      if (trimmed.startsWith("###") || trimmed.startsWith("**")) continue;
      if (trimmed.startsWith("1.") || trimmed.startsWith("- ")) continue;
      
      cleanLines.push(line);
    }
  }
  
  cleanCode = cleanLines.join("\n").trim();
  
  // 移除 HTML 标签
  cleanCode = cleanCode.replace(/<br\s*\/?>/gi, " ");
  cleanCode = cleanCode.replace(/<[^>]+>/g, "");
  
  return cleanCode;
}

// 骨架屏组件 - 显示打字机效果
function StreamingIndicator({ lines }: { lines: number }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0f]">
      <div className="w-full h-full p-8 overflow-hidden">
        {/* 模拟代码行 */}
        <div className="space-y-3">
          {Array.from({ length: Math.min(lines, 15) }).map((_, i) => (
            <div 
              key={i} 
              className="h-4 bg-white/5 rounded animate-pulse"
              style={{ 
                width: `${Math.random() * 40 + 30}%`,
                marginLeft: `${Math.random() * 20}%`,
                animationDelay: `${i * 0.05}s`
              }}
            />
          ))}
        </div>
        
        {/* 加载提示 */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex items-center gap-3 bg-[#0a0a0f]/90 px-4 py-2 rounded-full border border-violet-500/30">
            <Loader2 className="h-4 w-4 text-violet-400 animate-spin" />
            <span className="text-sm text-slate-300">正在生成图表...</span>
            <div className="flex gap-1">
              <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MermaidRenderer({ 
  code, 
  className = "", 
  animated = true,
  isStreaming = true 
}: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const renderCountRef = useRef(0);
  const lastCodeRef = useRef<string>("");
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 初始化 mermaid
  useEffect(() => {
    initMermaid();
  }, []);

  // 渲染 Mermaid 图表
  const renderDiagram = useCallback(async (codeToRender: string) => {
    if (!codeToRender || !containerRef.current) return;
    
    // 如果代码没变化，跳过渲染
    if (codeToRender === lastCodeRef.current) return;
    lastCodeRef.current = codeToRender;
    
    setIsRendering(true);
    setError(null);
    
    try {
      // 清理代码
      const processedCode = sanitizeMermaidCode(codeToRender);
      
      // 生成唯一 ID
      const id = `mermaid-${++renderCountRef.current}`;
      
      // 渲染
      const { svg } = await mermaid.render(id, processedCode);
      
      // 应用自定义样式
      let styledSvg = svg;
      
      // 修复思维导图连线颜色
      if (processedCode.toLowerCase().includes('mindmap')) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = svg;
        const svgEl = tempDiv.querySelector('svg');
        
        if (svgEl) {
          svgEl.querySelectorAll('path, line').forEach(el => {
            const currentStroke = el.getAttribute('stroke');
            if (currentStroke && currentStroke !== 'none') {
              el.setAttribute('stroke', '#60a5fa');
              el.setAttribute('stroke-width', '3');
            }
          });
          styledSvg = svgEl.outerHTML;
        }
      }
      
      setSvgContent(styledSvg);
      setError(null);
    } catch (err) {
      console.error("Mermaid render error:", err);
      
      // 只在非流式时显示错误
      if (!isStreaming) {
        const errorMessage = err instanceof Error ? err.message : "渲染失败";
        setError(errorMessage);
      }
    } finally {
      setIsRendering(false);
    }
  }, [isStreaming]);

  // 防抖渲染
  useEffect(() => {
    if (!code) {
      setSvgContent("");
      setError(null);
      lastCodeRef.current = "";
      return;
    }
    
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    // 流式时使用更长的延迟
    const delay = isStreaming ? 300 : 50;
    
    debounceTimerRef.current = setTimeout(() => {
      // 流式接收时，检查代码是否足够完整
      if (isStreaming) {
        const cleanCode = sanitizeMermaidCode(code);
        if (isCodeCompleteEnough(cleanCode)) {
          renderDiagram(code);
        }
        // 如果代码不够完整，不渲染，保持当前状态
      } else {
        renderDiagram(code);
      }
    }, delay);
    
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [code, isStreaming, renderDiagram]);

  // 计算代码行数（用于骨架屏）
  const codeLines = useMemo(() => {
    return code ? code.split("\n").length : 0;
  }, [code]);

  const hasMinimumContent = useMemo(() => {
    return code && code.trim().length >= 50;
  }, [code]);

  return (
    <div 
      ref={containerRef} 
      className={`relative overflow-auto ${className}`}
      style={{ minHeight: "300px" }}
    >
      {/* 流式接收时的骨架屏 */}
      {isStreaming && hasMinimumContent && !svgContent && (
        <StreamingIndicator lines={codeLines} />
      )}
      
      {/* 空状态 */}
      {!code && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500">
          <span>输入描述后生成图表</span>
        </div>
      )}
      
      {/* 错误状态 - 只在非流式时显示 */}
      {error && !isStreaming && !svgContent && (
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="text-center max-w-md">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-red-500/10 flex items-center justify-center">
              <svg className="w-6 h-6 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <p className="text-red-400 text-sm mb-2">渲染出错</p>
            <p className="text-slate-500 text-xs line-clamp-3">{error}</p>
          </div>
        </div>
      )}
      
      {/* SVG 内容 */}
      {svgContent && (
        <div 
          className={`
            flex items-center justify-center p-4
            ${animated ? "animate-fadeIn" : ""}
            transition-opacity duration-200
          `}
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
      )}
      
      {/* 流式渲染进度提示 */}
      {isStreaming && hasMinimumContent && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-violet-500/20 px-3 py-1.5 rounded-full text-xs text-violet-300 backdrop-blur-sm">
          <div className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-pulse" />
          <span>实时生成中</span>
          <span className="text-violet-400/70">({codeLines} 行)</span>
        </div>
      )}
      
      {/* 全局样式 */}
      <style jsx global>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: scale(0.98);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out;
        }
        
        /* Mermaid SVG 样式优化 */
        .mermaid svg {
          max-width: 100%;
          height: auto;
        }
        
        /* 节点悬停效果 */
        .mermaid .node:hover {
          filter: brightness(1.1);
          cursor: pointer;
        }
        
        /* 连接线悬停效果 */
        .mermaid .edgePath:hover {
          filter: brightness(1.2);
        }
      `}</style>
    </div>
  );
}
