"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import mermaid from "mermaid";
import { Loader2, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";

interface MermaidRendererProps {
  code: string;
  className?: string;
  animated?: boolean;
  isStreaming?: boolean;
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
    suppressErrorRendering: true, // 禁用错误 SVG 渲染
    fontFamily: "system-ui, -apple-system, sans-serif",
    flowchart: {
      useMaxWidth: false,
      htmlLabels: true,
      curve: "basis",
      padding: 20,
    },
    sequence: {
      useMaxWidth: false,
      diagramMarginX: 10,
      diagramMarginY: 10,
      actorMargin: 50,
      width: 150,
      height: 65,
    },
    mindmap: {
      useMaxWidth: false,
      padding: 20,
    },
    er: {
      useMaxWidth: false,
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
  
  if (trimmed.length < 50) return false;
  
  const hasDiagramType = DIAGRAM_KEYWORDS.some((keyword) =>
    trimmed.toLowerCase().includes(keyword.toLowerCase())
  );
  if (!hasDiagramType) return false;
  
  // 基本的括号检查（宽松）
  const openBrackets = (trimmed.match(/\[/g) || []).length;
  const closeBrackets = (trimmed.match(/\]/g) || []).length;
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
    
    if (DIAGRAM_KEYWORDS.some(keyword => 
      trimmed.toLowerCase().startsWith(keyword.toLowerCase()) ||
      trimmed.toLowerCase().includes(keyword.toLowerCase() + " ")
    )) {
      inDiagram = true;
    }
    
    if (inDiagram) {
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
  
  // 闭合未完成的大括号（非 ER 图）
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
    if (/(-->|-->>|---|->>|->|\.\.>|==>|<-->)\s*$/.test(trimmed)) {
      return "";
    }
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
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>("");
  const [isRendering, setIsRendering] = useState(false);
  const renderCountRef = useRef(0);
  const lastCodeRef = useRef<string>("");
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  // 缩放和平移状态
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });
  const isMouseDownRef = useRef(false);

  // 初始化 mermaid
  useEffect(() => {
    initMermaid();
  }, []);

  // 重置缩放和平移（当生成完成时）
  useEffect(() => {
    if (!isStreaming && svgContent) {
      // 生成完成时重置视图
      setScale(1);
      setPosition({ x: 0, y: 0 });
    }
  }, [isStreaming, svgContent]);

  // 渲染 Mermaid 图表
  const renderDiagram = useCallback(async (codeToRender: string) => {
    if (!codeToRender || !containerRef.current) return;
    
    // 如果代码没变化，跳过渲染
    if (codeToRender === lastCodeRef.current) return;
    lastCodeRef.current = codeToRender;
    
    setIsRendering(true);
    
    // 清理所有 Mermaid 可能创建的临时元素（在渲染前清理）
    const cleanupMermaidTempElements = () => {
      // Mermaid 创建的临时元素通常以 "d" 开头
      document.querySelectorAll('[id^="dmermaid"]').forEach(el => el.remove());
      document.querySelectorAll('.mermaid-temp').forEach(el => el.remove());
    };
    
    try {
      // 清理和修复代码
      let processedCode = sanitizeMermaidCode(codeToRender);
      
      // 如果正在流式接收，修复不完整的代码
      if (isStreaming) {
        processedCode = fixIncompleteCode(processedCode);
      }
      
      // 检查是否可以尝试渲染
      if (!canAttemptRender(processedCode)) {
        setIsRendering(false);
        return;
      }
      
      // 生成唯一 ID
      const id = `mermaid-${++renderCountRef.current}`;
      
      // 渲染
      let svg = "";
      try {
        const result = await mermaid.render(id, processedCode);
        svg = result.svg;
      } catch {
        // 静默处理错误
        cleanupMermaidTempElements();
        return;
      }
      
      // 清理 Mermaid 创建的临时元素
      cleanupMermaidTempElements();
      
      // 检查是否是错误 SVG（Mermaid 会返回包含错误信息的 SVG）
      if (!svg || 
          svg.includes('Syntax error') || 
          svg.includes('Parse error') || 
          svg.includes('Error in text') ||
          svg.includes('mermaid version') ||
          svg.includes('class="error"') ||
          svg.includes('class="error-message"')) {
        // 这是错误 SVG 或空内容，不更新显示，保持上一个成功的结果
        return;
      }
      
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
    } catch {
      // 静默处理解析错误，不输出到控制台
      // 保持上一个成功的渲染结果
    } finally {
      // 确保最终清理所有临时元素
      document.querySelectorAll('[id^="dmermaid"]').forEach(el => el.remove());
      setIsRendering(false);
    }
  }, [isStreaming]);

  // 防抖渲染
  useEffect(() => {
    if (!code) {
      setSvgContent("");
      return;
    }
    
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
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

  // 鼠标按下事件
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (isStreaming) return; // 流式接收时禁用拖拽
    
    isMouseDownRef.current = true;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      posX: position.x,
      posY: position.y
    };
    setIsDragging(true);
  }, [isStreaming, position]);

  // 鼠标移动事件
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isMouseDownRef.current || isStreaming) return;
    
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    
    setPosition({
      x: dragStartRef.current.posX + dx,
      y: dragStartRef.current.posY + dy
    });
  }, [isStreaming]);

  // 鼠标释放事件
  const handleMouseUp = useCallback(() => {
    isMouseDownRef.current = false;
    setIsDragging(false);
  }, []);

  // 滚轮缩放事件（需要按住鼠标左键）
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (!isMouseDownRef.current || isStreaming) return;
    
    e.preventDefault();
    
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.max(0.25, Math.min(4, scale * delta));
    
    setScale(newScale);
  }, [scale, isStreaming]);

  // 缩放按钮
  const zoomIn = useCallback(() => {
    setScale(prev => Math.min(4, prev * 1.2));
  }, []);
  
  const zoomOut = useCallback(() => {
    setScale(prev => Math.max(0.25, prev / 1.2));
  }, []);
  
  const resetZoom = useCallback(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, []);

  // 检测代码是否有足够内容开始渲染
  const hasMinimumContent = useMemo(() => {
    return code && code.trim().length >= 50;
  }, [code]);

  return (
    <div 
      ref={containerRef} 
      className={`relative overflow-hidden ${className}`}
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
      
      {/* SVG 内容 - 支持缩放和平移 */}
      {svgContent && (
        <div 
          ref={svgContainerRef}
          className={`
            w-full h-full cursor-grab
            ${isDragging ? "cursor-grabbing" : ""}
            ${isStreaming ? "cursor-default" : ""}
          `}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        >
          <div 
            className={`
              origin-center transition-opacity duration-200
              ${animated ? "animate-fadeIn" : ""}
              ${isRendering ? "opacity-70" : "opacity-100"}
            `}
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
              transition: isDragging ? 'none' : 'transform 0.1s ease-out'
            }}
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        </div>
      )}
      
      {/* 缩放控制按钮 - 仅在生成完成后显示 */}
      {svgContent && !isStreaming && (
        <div className="absolute bottom-4 right-4 flex items-center gap-1 bg-[#14141c]/90 backdrop-blur-sm rounded-lg p-1 border border-white/10">
          <button
            onClick={zoomOut}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
            title="缩小"
          >
            <ZoomOut className="h-4 w-4 text-slate-400" />
          </button>
          <span className="text-xs text-slate-500 w-12 text-center">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={zoomIn}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
            title="放大"
          >
            <ZoomIn className="h-4 w-4 text-slate-400" />
          </button>
          <div className="w-px h-4 bg-white/10 mx-1" />
          <button
            onClick={resetZoom}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
            title="重置视图"
          >
            <Maximize2 className="h-4 w-4 text-slate-400" />
          </button>
        </div>
      )}
      
      {/* 操作提示 - 仅在生成完成后显示 */}
      {svgContent && !isStreaming && (
        <div className="absolute bottom-4 left-4 flex items-center gap-2 bg-[#14141c]/90 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/10">
          <span className="text-xs text-slate-500">
            🖱️ 按住左键拖拽平移 · 按住左键+滚轮缩放
          </span>
        </div>
      )}
      
      {/* 渲染中指示器 */}
      {isRendering && svgContent && (
        <div className="absolute top-2 right-2 flex items-center gap-2 bg-[#0a0a0f]/80 px-2 py-1 rounded text-xs text-slate-400">
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>更新中...</span>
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
          max-width: none;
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
