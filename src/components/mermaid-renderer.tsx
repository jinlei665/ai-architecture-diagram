"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import mermaid from "mermaid";

interface MermaidRendererProps {
  code: string;
  className?: string;
  animated?: boolean;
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

// 检查代码是否看起来完整（简化版）
function isCodeComplete(code: string): boolean {
  const trimmed = code.trim();
  if (!trimmed) return false;
  
  // 检查是否有基本的换行结构
  const lines = trimmed.split("\n");
  if (lines.length < 1) return false;
  
  // 检查是否包含图表类型声明
  const hasDiagramType = DIAGRAM_KEYWORDS.some((keyword) =>
    trimmed.toLowerCase().includes(keyword.toLowerCase())
  );
  
  if (!hasDiagramType) return false;
  
  // 检查末尾是否有不完整的连接语句
  const lastNonEmptyLine = [...lines].reverse().find(l => l.trim());
  if (!lastNonEmptyLine) return false;
  
  const lastLineTrimmed = lastNonEmptyLine.trim();
  
  // 如果最后一行以连接符号结尾，说明代码不完整
  if (/(-->|---|-\.->|->|<-->)\s*$/.test(lastLineTrimmed)) {
    return false;
  }
  
  // 对于 subgraph，检查是否有对应的 end（只检查是否有 end，不强制配对）
  // 因为流式输出时 subgraph 和 end 可能在不同时间到达
  const subgraphCount = (trimmed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (trimmed.match(/\bend\b/gi) || []).length;
  
  if (subgraphCount > endCount) {
    return false;
  }
  
  return true;
}

// 清理和修复 Mermaid 代码
function sanitizeMermaidCode(code: string): string {
  let cleanCode = code.trim();
  
  // 移除 markdown 代码块标记
  if (cleanCode.startsWith("```mermaid")) {
    cleanCode = cleanCode.slice(10);
  } else if (cleanCode.startsWith("```")) {
    cleanCode = cleanCode.slice(3);
  }
  
  if (cleanCode.endsWith("```")) {
    cleanCode = cleanCode.slice(0, -3);
  }
  
  cleanCode = cleanCode.trim();
  
  // 移除 HTML 标签
  cleanCode = cleanCode.replace(/<br\s*\/?>/gi, " ");
  cleanCode = cleanCode.replace(/<[^>]+>/g, "");
  
  // 修复节点文本中的括号
  cleanCode = cleanCode.replace(/\[([^\]]*)\]/g, (match, content) => {
    let fixed = content;
    fixed = fixed.replace(/\(/g, "（").replace(/\)/g, "）");
    fixed = fixed.replace(/[<>{}|\\\/]/g, "");
    return `[${fixed}]`;
  });
  
  // 修复同一行内有多个节点定义的问题（无连接符号的情况）
  const lines = cleanCode.split("\n");
  const fixedLines: string[] = [];
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    
    // 跳过特殊行
    if (
      trimmedLine.startsWith("subgraph") ||
      trimmedLine === "end" ||
      trimmedLine.startsWith("classDef") ||
      trimmedLine.startsWith("class ") ||
      trimmedLine.startsWith("style ") ||
      trimmedLine.startsWith("linkStyle") ||
      trimmedLine.startsWith("click ")
    ) {
      fixedLines.push(line);
      continue;
    }
    
    // 检测是否有连接符号
    const hasConnection = /-->|---|-\.->|->|<-->/.test(line);
    
    // 检测是否有多个节点定义
    const nodePattern = /\b([A-Za-z_][A-Za-z0-9_]*)\s*[\[({][^\])}]*[\])}]/g;
    const matches = [...line.matchAll(nodePattern)];
    
    if (matches.length > 1 && !hasConnection) {
      // 多个节点定义但没有连接符号，分成多行
      for (const match of matches) {
        fixedLines.push(match[0]);
      }
    } else {
      fixedLines.push(line);
    }
  }
  
  return fixedLines.join("\n");
}

export function MermaidRenderer({
  code,
  className = "",
  animated = true,
}: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [svgContent, setSvgContent] = useState<string>("");
  const renderTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastRenderedCodeRef = useRef<string>("");
  const isInitializedRef = useRef(false);

  // 初始化 mermaid
  useEffect(() => {
    if (isInitializedRef.current) return;
    isInitializedRef.current = true;
    
    mermaid.initialize({
      startOnLoad: false,
      theme: "default",
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
        curve: "basis",
        padding: 20,
      },
      sequence: {
        useMaxWidth: true,
        diagramMarginX: 50,
        diagramMarginY: 10,
        actorMargin: 50,
        width: 150,
        height: 65,
      },
      securityLevel: "loose",
      logLevel: "error",
    });
  }, []);

  // 渲染图表
  useEffect(() => {
    // 清除之前的定时器
    if (renderTimeoutRef.current) {
      clearTimeout(renderTimeoutRef.current);
    }

    // 空代码
    if (!code || !code.trim()) {
      setSvgContent("");
      setError(null);
      setIsLoading(true);
      lastRenderedCodeRef.current = "";
      return;
    }

    // 检查代码是否完整
    const complete = isCodeComplete(code);
    
    if (!complete) {
      // 代码不完整，显示加载状态
      setIsLoading(true);
      setError(null);
      setSvgContent(""); // 清空之前可能的部分渲染
      return;
    }

    // 如果代码没有变化，不重新渲染
    if (code === lastRenderedCodeRef.current && svgContent) {
      setIsLoading(false);
      return;
    }

    // 代码完整且有变化，进行渲染
    renderTimeoutRef.current = setTimeout(() => {
      renderDiagram();
    }, 300);

    return () => {
      if (renderTimeoutRef.current) {
        clearTimeout(renderTimeoutRef.current);
      }
    };
  }, [code]);

  const renderDiagram = useCallback(async () => {
    if (!code) return;

    try {
      const cleanCode = sanitizeMermaidCode(code);

      if (!cleanCode) {
        setSvgContent("");
        setIsLoading(false);
        return;
      }

      const uniqueId = `mermaid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const { svg } = await mermaid.render(uniqueId, cleanCode);

      lastRenderedCodeRef.current = code;

      if (animated) {
        let processedSvg = svg;
        processedSvg = processedSvg.replace("<svg ", `<svg class="mermaid-animated-svg" `);
        processedSvg = processedSvg.replace(/<g class="node/g, `<g class="node mermaid-node-animate" `);
        processedSvg = processedSvg.replace(/<g class="edgePath/g, `<g class="edgePath mermaid-edge-animate" `);
        processedSvg = processedSvg.replace(/<g class="cluster/g, `<g class="cluster mermaid-cluster-animate" `);
        setSvgContent(processedSvg);
      } else {
        setSvgContent(svg);
      }

      setError(null);
      setIsLoading(false);
    } catch (err) {
      console.error("Mermaid render error:", err);
      setIsLoading(false);
      
      let errorMessage = "图表语法错误";
      if (err instanceof Error) {
        const match = err.message.match(/Parse error on line (\d+)/);
        if (match) {
          errorMessage = `第 ${match[1]} 行语法错误`;
        }
      }
      setError(errorMessage);
    }
  }, [code, animated]);

  // 加载状态
  if (isLoading && !svgContent) {
    return (
      <div className="flex items-center justify-center p-12 bg-muted/30 rounded-lg min-h-[200px]">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 border-4 border-primary/30 rounded-full"></div>
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin absolute top-0 left-0"></div>
          </div>
          <p className="text-sm text-muted-foreground">正在渲染图表...</p>
        </div>
      </div>
    );
  }

  // 错误状态
  if (error && !svgContent) {
    return (
      <div className="p-6 bg-destructive/10 border border-destructive/20 rounded-lg">
        <p className="text-destructive text-sm font-medium">{error}</p>
        <details className="mt-3">
          <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
            查看原始代码
          </summary>
          <pre className="mt-2 p-3 bg-muted rounded text-xs overflow-auto max-h-40 font-mono whitespace-pre-wrap">
            {code}
          </pre>
        </details>
      </div>
    );
  }

  // 空状态
  if (!svgContent) {
    return (
      <div className="flex items-center justify-center p-8 text-muted-foreground text-sm min-h-[200px]">
        等待图表代码...
      </div>
    );
  }

  // 渲染图表
  return (
    <div className="mermaid-wrapper">
      <style jsx global>{`
        .mermaid-wrapper {
          --animation-duration: 0.6s;
          --animation-easing: cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .mermaid-animated-svg {
          animation: mermaidFadeIn var(--animation-duration) ease-out forwards;
        }
        @keyframes mermaidFadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        .mermaid-node-animate {
          animation: nodeSlideIn var(--animation-duration) var(--animation-easing) forwards;
          opacity: 0;
        }
        @keyframes nodeSlideIn {
          from { opacity: 0; transform: translateY(-15px) scale(0.9); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .mermaid-node-animate:hover {
          filter: drop-shadow(0 4px 12px rgba(59, 130, 246, 0.3));
          cursor: pointer;
        }
        .mermaid-edge-animate {
          animation: edgeDrawIn 0.8s ease-out forwards;
          opacity: 0;
        }
        @keyframes edgeDrawIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .mermaid-edge-animate .path {
          stroke-dasharray: 8 4;
          animation: pathFlow 1.5s linear infinite;
        }
        @keyframes pathFlow {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: -24; }
        }
        .mermaid-cluster-animate {
          animation: clusterFadeIn 0.8s ease-out forwards;
          opacity: 0;
        }
        @keyframes clusterFadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        /* 依次出现动画 */
        .mermaid-node-animate:nth-child(1) { animation-delay: 0.05s; }
        .mermaid-node-animate:nth-child(2) { animation-delay: 0.1s; }
        .mermaid-node-animate:nth-child(3) { animation-delay: 0.15s; }
        .mermaid-node-animate:nth-child(4) { animation-delay: 0.2s; }
        .mermaid-node-animate:nth-child(5) { animation-delay: 0.25s; }
        .mermaid-node-animate:nth-child(6) { animation-delay: 0.3s; }
        .mermaid-node-animate:nth-child(7) { animation-delay: 0.35s; }
        .mermaid-node-animate:nth-child(8) { animation-delay: 0.4s; }
        .mermaid-node-animate:nth-child(n+9) { animation-delay: 0.45s; }
        .mermaid-edge-animate:nth-child(1) { animation-delay: 0.2s; }
        .mermaid-edge-animate:nth-child(2) { animation-delay: 0.25s; }
        .mermaid-edge-animate:nth-child(3) { animation-delay: 0.3s; }
        .mermaid-edge-animate:nth-child(n+4) { animation-delay: 0.35s; }
      `}</style>
      <div
        ref={containerRef}
        className={`mermaid-container ${className}`}
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />
    </div>
  );
}
