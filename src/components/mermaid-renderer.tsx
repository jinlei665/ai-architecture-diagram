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
  
  return cleanCode;
}

// 修复不完整的代码（用于实时渲染）
function fixIncompleteCode(code: string): string {
  let fixed = code;
  
  // ===== 关键修复：确保语句之间有正确的分隔 =====
  
  // 1. 修复 ]class → ] class（节点定义后缺少空格）
  fixed = fixed.replace(/\]class(\s)/gi, '] class$1');
  fixed = fixed.replace(/\]class$/gim, '] class');
  
  // 2. 修复 endclass → end\nclass（end 后缺少换行）
  fixed = fixed.replace(/\bendclass\b/gi, 'end\n  class ');
  fixed = fixed.replace(/\bend(\s*)class\b/gi, 'end\n  class ');
  
  // 3. 修复 }class → }\nclass（大括号后缺少换行）
  fixed = fixed.replace(/\}class(\s)/gi, '}\n  class $1');
  fixed = fixed.replace(/\}class$/gim, '}\n  class');
  
  // 4. 修复样式值后直接跟 classDef 的情况
  // 如 color:#fffclassDef → color:#fff\nclassDef
  fixed = fixed.replace(/([a-zA-Z]+:[#\w,\-]+)classDef\b/gi, '$1\nclassDef ');
  
  // 5. 修复样式值后直接跟 class 的情况
  fixed = fixed.replace(/([a-zA-Z]+:[#\w,\-]+)class\s/gi, '$1\nclass ');
  
  // 6. 修复样式值后直接跟 subgraph 的情况
  fixed = fixed.replace(/([a-zA-Z]+:[#\w,\-]+)subgraph\b/gi, '$1\n  subgraph ');
  
  // 7. 修复 end 后直接跟节点定义的情况
  fixed = fixed.replace(/\bend\s*([A-Z]\w*\[)/gi, 'end\n  $1');
  
  // ===== 处理不完整的 class 语句 =====
  // 移除末尾有逗号但没有第二个参数的 class 语句
  // 如 "class ParallelTask," → 移除整行
  fixed = fixed.split("\n").map(line => {
    const trimmed = line.trim();
    
    // 检测不完整的 class 语句：以逗号结尾
    if (trimmed.startsWith("class ") && trimmed.endsWith(",")) {
      return ""; // 移除不完整的 class 语句
    }
    
    // 检测不完整的 class 语句：只有一个参数
    if (trimmed.startsWith("class ")) {
      const content = trimmed.substring(6).trim();
      const parts = content.split(/[\s,]+/).filter(p => p);
      // class 语句需要至少两个参数：节点ID和类名
      if (parts.length < 2) {
        return "";
      }
    }
    
    return line;
  }).filter(l => l.trim()).join("\n");
  
  // ===== 处理不完整的 classDef 语句 =====
  fixed = fixed.split("\n").filter(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith("classDef ")) {
      const content = trimmed.substring(9).trim();
      // 必须有类名
      if (!content) return false;
      
      // 必须有有效的样式定义
      if (!content.includes(":")) return false;
      
      // 样式值不能为空
      const styleMatch = content.match(/\w+:(\S*)/);
      if (styleMatch && !styleMatch[1]) return false;
      
      return true;
    }
    return true;
  }).join("\n");
  
  // ===== 闭合未完成的方括号 =====
  const openBrackets = (fixed.match(/\[/g) || []).length;
  const closeBrackets = (fixed.match(/\]/g) || []).length;
  const bracketDiff = openBrackets - closeBrackets;
  
  if (bracketDiff > 0) {
    const lastOpenIndex = fixed.lastIndexOf("[");
    if (lastOpenIndex > -1) {
      const contentAfterOpen = fixed.substring(lastOpenIndex + 1).trim();
      const stopIndex = contentAfterOpen.search(/[,，\s]/);
      if (stopIndex > -1) {
        fixed = fixed.substring(0, lastOpenIndex + 1 + stopIndex) + "]";
      } else if (contentAfterOpen.length > 0) {
        fixed = fixed + "]";
      }
    }
  }
  
  // ===== 闭合未完成的大括号（非 ER 图）=====
  if (!fixed.toLowerCase().includes("erdiagram")) {
    const openBraces = (fixed.match(/\{/g) || []).length;
    const closeBraces = (fixed.match(/\}/g) || []).length;
    const braceDiff = openBraces - closeBraces;
    
    if (braceDiff > 0) {
      for (let i = 0; i < braceDiff; i++) {
        fixed = fixed + "\n}";
      }
    }
  }
  
  // ===== 闭合未完成的 subgraph =====
  const subgraphCount = (fixed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (fixed.match(/\bend\b/gi) || []).length;
  const subgraphDiff = subgraphCount - endCount;
  
  if (subgraphDiff > 0) {
    for (let i = 0; i < subgraphDiff; i++) {
      fixed = fixed + "\n  end";
    }
  }
  
  // ===== 移除行尾不完整的连接符号 =====
  fixed = fixed.split("\n").map(line => {
    const trimmed = line.trim();
    // 移除以连接符结尾但没有目标的行
    if (/(-->|-->>|---|->>|->|\.\.>|==>|<-->)\s*$/.test(trimmed)) {
      return "";
    }
    // 移除以 | 或 & 结尾的行
    if (/\|[\s]*$/.test(trimmed) || /\&[\s]*$/.test(trimmed)) {
      return "";
    }
    return line;
  }).filter(l => l.trim()).join("\n");
  
  // ===== 最终清理：确保没有空行导致的连续语句 =====
  fixed = fixed
    .split("\n")
    .filter((line, index, arr) => {
      // 保留所有非空行
      if (line.trim()) return true;
      return false;
    })
    .join("\n");
  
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
  const lastValidSvgRef = useRef<string>("");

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
      
      // 保存成功的渲染结果
      lastValidSvgRef.current = styledSvg;
      setSvgContent(styledSvg);
      setError(null);
    } catch (err) {
      console.error("Mermaid render error:", err);
      
      // 如果正在流式接收，保持上一个成功的渲染
      if (isStreaming && lastValidSvgRef.current) {
        // 保持上一个有效的 SVG，不更新
        console.log("Keeping last valid SVG during streaming");
      } else if (!isStreaming) {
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
      lastValidSvgRef.current = "";
      return;
    }
    
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    const delay = isStreaming ? 150 : 50;
    
    debounceTimerRef.current = setTimeout(() => {
      renderDiagram(code);
    }, delay);
    
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [code, isStreaming, renderDiagram]);

  const hasMinimumContent = useMemo(() => {
    return code && code.trim().length >= 50;
  }, [code]);

  return (
    <div 
      ref={containerRef} 
      className={`relative overflow-auto ${className}`}
      style={{ minHeight: "300px" }}
    >
      {/* 骨架屏 */}
      {isStreaming && !svgContent && hasMinimumContent && (
        <SkeletonLoader />
      )}
      
      {/* 空状态 */}
      {!code && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500">
          <span>输入描述后生成图表</span>
        </div>
      )}
      
      {/* 错误状态 - 只在非流式时显示 */}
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
      
      {/* SVG 内容 */}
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
