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

// 简化的代码完整性检查（用于实时渲染）
function canAttemptRender(code: string): boolean {
  const trimmed = code.trim();
  
  // 至少要有一些内容
  if (trimmed.length < 50) return false;
  
  // 必须包含图表类型声明
  const hasDiagramType = DIAGRAM_KEYWORDS.some((keyword) =>
    trimmed.toLowerCase().includes(keyword.toLowerCase())
  );
  if (!hasDiagramType) return false;
  
  // 基本的括号检查（宽松）
  const openBrackets = (trimmed.match(/\[/g) || []).length;
  const closeBrackets = (trimmed.match(/\]/g) || []).length;
  // 允许一定的不平衡（正在生成中）
  if (openBrackets - closeBrackets > 2) return false;
  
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
  
  // 修复节点定义后缺少空格的问题
  cleanCode = cleanCode.replace(/\]class\s/gi, '] class ');
  cleanCode = cleanCode.replace(/\]class$/gim, '] class');
  
  // 修复不完整的 classDef 语句
  cleanCode = cleanCode.split("\n").filter(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith("classDef ")) {
      const content = trimmed.substring(9).trim();
      // 必须有类名和有效的样式定义
      return content.includes(":") && /\w+:\S+/.test(content);
    }
    return true;
  }).join("\n");
  
  return cleanCode;
}

// 修复不完整的代码（用于实时渲染）
function fixIncompleteCode(code: string): string {
  let fixed = code;
  
  // 闭合未完成的方括号
  const openBrackets = (fixed.match(/\[/g) || []).length;
  const closeBrackets = (fixed.match(/\]/g) || []).length;
  const bracketDiff = openBrackets - closeBrackets;
  
  if (bracketDiff > 0) {
    // 找到最后一个未闭合的 [
    const lastOpenIndex = fixed.lastIndexOf("[");
    if (lastOpenIndex > -1) {
      const contentAfterOpen = fixed.substring(lastOpenIndex + 1).trim();
      // 截取到第一个逗号或空格
      const stopIndex = contentAfterOpen.search(/[,，\s]/);
      if (stopIndex > -1) {
        fixed = fixed.substring(0, lastOpenIndex + 1 + stopIndex) + "]";
      } else if (contentAfterOpen.length > 0) {
        fixed = fixed + "]";
      }
    }
  }
  
  // 闭合未完成的大括号（非 ER 图）
  if (!fixed.toLowerCase().includes("erdiagram")) {
    const openBraces = (fixed.match(/\{/g) || []).length;
    const closeBraces = (fixed.match(/\}/g) || []).length;
    const braceDiff = openBraces - closeBraces;
    
    if (braceDiff > 0) {
      // 简单地在末尾添加闭合括号
      for (let i = 0; i < braceDiff; i++) {
        fixed = fixed + "\n}";
      }
    }
  }
  
  // 闭合未完成的 subgraph
  const subgraphCount = (fixed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (fixed.match(/\bend\b/gi) || []).length;
  const subgraphDiff = subgraphCount - endCount;
  
  if (subgraphDiff > 0) {
    for (let i = 0; i < subgraphDiff; i++) {
      fixed = fixed + "\n  end";
    }
  }
  
  // 移除行尾不完整的连接符号
  fixed = fixed.split("\n").map(line => {
    const trimmed = line.trim();
    // 移除以 --> 或其他连接符结尾但没有目标的行
    if (/(-->|-->>|---|->>|->|\.\.>|==>|<-->)\s*$/.test(trimmed)) {
      return "";
    }
    // 移除以 | 或 & 结尾的行
    if (/\|[\s]*$/.test(trimmed) || /\&[\s]*$/.test(trimmed)) {
      return "";
    }
    return line;
  }).filter(l => l.trim()).join("\n");
  
  return fixed;
}

// 骨架屏组件
function SkeletonLoader() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0f]">
      <div className="w-full h-full p-8">
        {/* 顶部骨架 */}
        <div className="flex justify-center gap-4 mb-8">
          <div className="h-12 w-32 bg-white/5 rounded-lg animate-pulse" />
          <div className="h-12 w-32 bg-white/5 rounded-lg animate-pulse" />
          <div className="h-12 w-32 bg-white/5 rounded-lg animate-pulse" />
        </div>
        
        {/* 中间骨架 */}
        <div className="flex justify-center gap-4 mb-8">
          <div className="h-16 w-40 bg-white/5 rounded-lg animate-pulse" style={{ animationDelay: "0.1s" }} />
          <div className="flex flex-col gap-2">
            <div className="h-2 w-24 bg-violet-500/20 rounded animate-pulse" style={{ animationDelay: "0.2s" }} />
            <div className="h-2 w-16 bg-violet-500/20 rounded animate-pulse" style={{ animationDelay: "0.3s" }} />
          </div>
          <div className="h-16 w-40 bg-white/5 rounded-lg animate-pulse" style={{ animationDelay: "0.15s" }} />
        </div>
        
        {/* 底部骨架 */}
        <div className="flex justify-center gap-8">
          <div className="h-14 w-24 bg-white/5 rounded-lg animate-pulse" style={{ animationDelay: "0.2s" }} />
          <div className="h-14 w-28 bg-white/5 rounded-lg animate-pulse" style={{ animationDelay: "0.25s" }} />
          <div className="h-14 w-20 bg-white/5 rounded-lg animate-pulse" style={{ animationDelay: "0.3s" }} />
        </div>
        
        {/* 加载提示 */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex items-center gap-3 bg-[#0a0a0f]/80 px-4 py-2 rounded-full">
            <Loader2 className="h-4 w-4 text-violet-400 animate-spin" />
            <span className="text-sm text-slate-400">正在生成图表...</span>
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
      // 清理和修复代码
      let processedCode = sanitizeMermaidCode(codeToRender);
      
      // 如果正在流式接收，修复不完整的代码
      if (isStreaming) {
        processedCode = fixIncompleteCode(processedCode);
      }
      
      // 检查是否可以尝试渲染
      if (!canAttemptRender(processedCode)) {
        // 代码还不完整，保持当前状态
        setIsRendering(false);
        return;
      }
      
      // 生成唯一 ID
      const id = `mermaid-${++renderCountRef.current}`;
      
      // 渲染
      const { svg } = await mermaid.render(id, processedCode);
      
      // 应用自定义样式
      let styledSvg = svg;
      
      // 修复思维导图连线颜色
      if (processedCode.toLowerCase().includes('mindmap')) {
        // 创建临时容器来修改 SVG
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = svg;
        const svgEl = tempDiv.querySelector('svg');
        
        if (svgEl) {
          // 强制设置所有连线颜色为明亮蓝色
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
      
      // 如果正在流式接收，不要显示错误，保持上一个成功的渲染
      if (!isStreaming) {
        const errorMessage = err instanceof Error ? err.message : "渲染失败";
        setError(errorMessage);
      }
    } finally {
      setIsRendering(false);
    }
  }, [isStreaming]);

  // 防抖渲染（流式接收时使用较短的延迟）
  useEffect(() => {
    if (!code) {
      setSvgContent("");
      setError(null);
      return;
    }
    
    // 清除之前的定时器
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    // 流式接收时使用较短的延迟，实现更实时的渲染
    const delay = isStreaming ? 100 : 50;
    
    debounceTimerRef.current = setTimeout(() => {
      renderDiagram(code);
    }, delay);
    
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [code, isStreaming, renderDiagram]);

  // 检测代码是否有足够内容开始渲染
  const hasMinimumContent = useMemo(() => {
    return code && code.trim().length >= 50;
  }, [code]);

  return (
    <div 
      ref={containerRef} 
      className={`relative overflow-auto ${className}`}
      style={{ minHeight: "300px" }}
    >
      {/* 骨架屏 - 在开始生成但还没有可渲染内容时显示 */}
      {isStreaming && !svgContent && hasMinimumContent && (
        <SkeletonLoader />
      )}
      
      {/* 空状态 */}
      {!code && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500">
          <span>输入描述后生成图表</span>
        </div>
      )}
      
      {/* 错误状态 */}
      {error && !isStreaming && (
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="text-center max-w-md">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-red-500/10 flex items-center justify-center">
              <svg className="w-6 h-6 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <p className="text-red-400 text-sm mb-2">渲染出错</p>
            <p className="text-slate-500 text-xs">{error}</p>
          </div>
        </div>
      )}
      
      {/* SVG 内容 - 实时渲染 */}
      {svgContent && (
        <div 
          className={`
            flex items-center justify-center p-4
            ${animated ? "animate-fadeIn" : ""}
            ${isRendering ? "opacity-70" : "opacity-100"}
            transition-opacity duration-200
          `}
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
      )}
      
      {/* 渲染中指示器 */}
      {isRendering && svgContent && (
        <div className="absolute top-2 right-2 flex items-center gap-2 bg-[#0a0a0f]/80 px-2 py-1 rounded text-xs text-slate-400">
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>更新中...</span>
        </div>
      )}
      
      {/* 流式渲染进度提示 */}
      {isStreaming && svgContent && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-violet-500/20 px-3 py-1 rounded-full text-xs text-violet-300">
          <div className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-pulse" />
          <span>实时生成中</span>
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
        
        /* 思维导图节点样式 */
        .mermaid .mindmap-node {
          transition: transform 0.2s ease;
        }
        
        .mermaid .mindmap-node:hover {
          transform: scale(1.02);
        }
      `}</style>
    </div>
  );
}
