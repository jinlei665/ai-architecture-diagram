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

// 检查代码是否看起来完整
function isCodeComplete(code: string): boolean {
  const trimmed = code.trim();
  
  // 检查是否有完整的代码块标记
  if (trimmed.includes("```")) {
    // 计算代码块标记数量，应该成对
    const count = (trimmed.match(/```/g) || []).length;
    if (count % 2 !== 0) return false;
  }
  
  // 检查是否有基本的换行结构
  const lines = trimmed.split("\n");
  if (lines.length < 2) return false;
  
  // 检查是否包含图表类型声明
  const firstLine = lines[0].toLowerCase().trim();
  const hasDiagramType = DIAGRAM_KEYWORDS.some((keyword) =>
    firstLine.includes(keyword.toLowerCase())
  );
  
  if (!hasDiagramType) return false;
  
  // 对于 subgraph，检查是否有对应的 end
  const subgraphCount = (trimmed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (trimmed.match(/\bend\b/gi) || []).length;
  
  // 如果有 subgraph，需要等待对应的 end
  if (subgraphCount > 0 && endCount < subgraphCount) {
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
  
  // 修复节点文本中的括号问题
  cleanCode = cleanCode.replace(/\[([^\]]*)\]/g, (match, content) => {
    // 将英文括号替换为中文括号
    let fixed = content;
    fixed = fixed.replace(/\(/g, "（");
    fixed = fixed.replace(/\)/g, "）");
    // 移除其他可能导致问题的字符
    fixed = fixed.replace(/[<>{}|\\]/g, "");
    return `[${fixed}]`;
  });
  
  // 修复圆角节点中的括号
  cleanCode = cleanCode.replace(/\(([^)]*)\)/g, (match, content) => {
    let fixed = content;
    fixed = fixed.replace(/\(/g, "（");
    fixed = fixed.replace(/\)/g, "）");
    fixed = fixed.replace(/[<>{}|\\]/g, "");
    return `(${fixed})`;
  });
  
  // 修复菱形节点中的括号
  cleanCode = cleanCode.replace(/\{([^}]*)\}/g, (match, content) => {
    let fixed = content;
    fixed = fixed.replace(/\(/g, "（");
    fixed = fixed.replace(/\)/g, "）");
    fixed = fixed.replace(/[<>{}|\\]/g, "");
    return `{${fixed}}`;
  });
  
  // 清理多余空格但保留缩进
  cleanCode = cleanCode
    .split("\n")
    .map((line) => {
      // 保留前导空格（缩进），清理行内多余空格
      const trimmedLine = line.trimStart();
      const indent = line.length - trimmedLine.length;
      return " ".repeat(indent) + trimmedLine.replace(/[ \t]+/g, " ");
    })
    .join("\n");
  
  return cleanCode;
}

export function MermaidRenderer({
  code,
  className = "",
  animated = true,
}: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [svgContent, setSvgContent] = useState<string>("");
  const renderTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastRenderedCodeRef = useRef<string>("");

  useEffect(() => {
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

  useEffect(() => {
    // 清除之前的定时器
    if (renderTimeoutRef.current) {
      clearTimeout(renderTimeoutRef.current);
    }

    // 如果代码为空，不渲染
    if (!code || !code.trim()) {
      setSvgContent("");
      setError(null);
      setIsLoading(false);
      lastRenderedCodeRef.current = "";
      return;
    }

    // 检查代码是否完整
    if (!isCodeComplete(code)) {
      // 代码不完整，显示加载状态但不报错
      setIsLoading(true);
      setError(null);
      return;
    }

    // 如果代码没有变化，不重新渲染
    if (code === lastRenderedCodeRef.current) {
      return;
    }

    // 防抖：延迟渲染
    setIsLoading(true);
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

      // 再次检查清理后的代码
      if (!cleanCode) {
        setSvgContent("");
        setIsLoading(false);
        return;
      }

      // 检查图表类型
      const hasValidDiagramType = DIAGRAM_KEYWORDS.some((keyword) =>
        cleanCode.toLowerCase().trim().startsWith(keyword.toLowerCase())
      );

      if (!hasValidDiagramType) {
        setError("无法识别图表类型，等待完整代码...");
        setIsLoading(false);
        return;
      }

      // 尝试渲染
      const uniqueId = `mermaid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const { svg } = await mermaid.render(uniqueId, cleanCode);

      // 记录成功渲染的代码
      lastRenderedCodeRef.current = code;

      if (animated) {
        let processedSvg = svg;
        processedSvg = processedSvg.replace(
          "<svg ",
          `<svg class="mermaid-animated-svg" `
        );
        processedSvg = processedSvg.replace(
          /<g class="node/g,
          `<g class="node mermaid-node-animate" `
        );
        processedSvg = processedSvg.replace(
          /<g class="edgePath/g,
          `<g class="edgePath mermaid-edge-animate" `
        );
        processedSvg = processedSvg.replace(
          /<g class="cluster/g,
          `<g class="cluster mermaid-cluster-animate" `
        );
        setSvgContent(processedSvg);
      } else {
        setSvgContent(svg);
      }

      setError(null);
    } catch (err) {
      console.error("Mermaid render error:", err);
      
      // 如果代码看起来完整但渲染失败，显示错误
      if (isCodeComplete(code)) {
        let errorMessage = "图表语法错误";
        if (err instanceof Error) {
          const match = err.message.match(/Parse error on line (\d+)/);
          if (match) {
            errorMessage = `第 ${match[1]} 行语法错误`;
          }
        }
        setError(errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  }, [code, animated]);

  if (isLoading && !svgContent) {
    return (
      <div className="flex items-center justify-center p-12 bg-muted/30 rounded-lg">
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

  if (!svgContent) {
    return (
      <div className="flex items-center justify-center p-8 text-muted-foreground text-sm">
        等待图表代码...
      </div>
    );
  }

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
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        .mermaid-node-animate {
          animation: nodeSlideIn var(--animation-duration) var(--animation-easing) forwards;
          opacity: 0;
        }

        @keyframes nodeSlideIn {
          from {
            opacity: 0;
            transform: translateY(-15px) scale(0.9);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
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
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        .mermaid-edge-animate .path {
          stroke-dasharray: 8 4;
          animation: pathFlow 1.5s linear infinite;
        }

        @keyframes pathFlow {
          from {
            stroke-dashoffset: 0;
          }
          to {
            stroke-dashoffset: -24;
          }
        }

        .mermaid-cluster-animate {
          animation: clusterFadeIn 0.8s ease-out forwards;
          opacity: 0;
        }

        @keyframes clusterFadeIn {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        /* 节点依次出现 */
        .mermaid-node-animate:nth-child(1) { animation-delay: 0.05s; }
        .mermaid-node-animate:nth-child(2) { animation-delay: 0.1s; }
        .mermaid-node-animate:nth-child(3) { animation-delay: 0.15s; }
        .mermaid-node-animate:nth-child(4) { animation-delay: 0.2s; }
        .mermaid-node-animate:nth-child(5) { animation-delay: 0.25s; }
        .mermaid-node-animate:nth-child(6) { animation-delay: 0.3s; }
        .mermaid-node-animate:nth-child(7) { animation-delay: 0.35s; }
        .mermaid-node-animate:nth-child(8) { animation-delay: 0.4s; }
        .mermaid-node-animate:nth-child(n+9) { animation-delay: 0.45s; }

        /* 边延迟 */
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
