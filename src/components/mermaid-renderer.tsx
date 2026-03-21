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
  
  // 修复常见问题
  cleanCode = cleanCode
    // 移除 HTML 标签
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    // 修复括号问题 - 将英文括号在节点文本中替换为中文括号
    .replace(/\[([^\]]*?\([^)]*\)[^\]]*?)\]/g, (match, content) => {
      return `[${content.replace(/\(/g, "（").replace(/\)/g, "）")}]`;
    })
    // 移除可能导致问题的特殊字符序列
    .replace(/\(\([^)]*[<>][^)]*\)\)/g, "(节点)")
    // 清理多余的空格
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n/g, "\n");
  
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
  const renderAttemptRef = useRef(0);

  const renderDiagram = useCallback(async () => {
    // 如果代码为空，不渲染
    if (!code || !code.trim()) {
      setSvgContent("");
      setError(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const cleanCode = sanitizeMermaidCode(code);

      // 检查清理后的代码是否有效
      if (!cleanCode) {
        setSvgContent("");
        setIsLoading(false);
        return;
      }

      // 检查是否包含有效的图表类型关键字
      const hasValidDiagramType = DIAGRAM_KEYWORDS.some((keyword) =>
        cleanCode.toLowerCase().startsWith(keyword.toLowerCase())
      );

      if (!hasValidDiagramType) {
        setError("无法识别图表类型，请检查语法");
        setIsLoading(false);
        return;
      }

      // 生成唯一 ID
      renderAttemptRef.current += 1;
      const uniqueId = `mermaid-${Date.now()}-${renderAttemptRef.current}`;

      const { svg } = await mermaid.render(uniqueId, cleanCode);

      if (animated) {
        // 添加丰富的动画效果
        let processedSvg = svg;

        // 1. 整体容器动画
        processedSvg = processedSvg.replace(
          "<svg ",
          `<svg class="mermaid-animated-svg" `
        );

        // 2. 为节点添加动画类和数据属性
        processedSvg = processedSvg.replace(
          /<g class="node/g,
          `<g class="node mermaid-node-animate" `
        );

        // 3. 为连线添加动画类
        processedSvg = processedSvg.replace(
          /<g class="edgePath/g,
          `<g class="edgePath mermaid-edge-animate" `
        );

        // 4. 为集群添加动画
        processedSvg = processedSvg.replace(
          /<g class="cluster/g,
          `<g class="cluster mermaid-cluster-animate" `
        );

        setSvgContent(processedSvg);
      } else {
        setSvgContent(svg);
      }
    } catch (err) {
      console.error("Mermaid render error:", err);
      
      // 尝试提供更友好的错误信息
      let errorMessage = "图表渲染失败";
      if (err instanceof Error) {
        if (err.message.includes("Parse error")) {
          errorMessage = "图表语法错误，正在尝试简化...";
        } else if (err.message.includes("No diagram type")) {
          errorMessage = "无法识别图表类型";
        }
      }
      
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [code, animated]);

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
    renderDiagram();
  }, [renderDiagram]);

  if (isLoading) {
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

  if (error) {
    return (
      <div className="p-6 bg-destructive/10 border border-destructive/20 rounded-lg">
        <p className="text-destructive text-sm font-medium">{error}</p>
        <details className="mt-3">
          <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
            查看原始代码
          </summary>
          <pre className="mt-2 p-3 bg-muted rounded text-xs overflow-auto max-h-40 font-mono">
            {code}
          </pre>
        </details>
      </div>
    );
  }

  if (!svgContent) {
    return null;
  }

  return (
    <div className="mermaid-wrapper">
      <style jsx global>{`
        .mermaid-wrapper {
          --animation-duration: 0.6s;
          --animation-easing: cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        /* 整体 SVG 动画 */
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

        /* 节点动画 */
        .mermaid-node-animate {
          animation: nodeSlideIn var(--animation-duration) var(--animation-easing) forwards;
          opacity: 0;
        }

        @keyframes nodeSlideIn {
          from {
            opacity: 0;
            transform: translateY(-20px) scale(0.8);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        /* 节点悬停效果 */
        .mermaid-node-animate:hover {
          filter: drop-shadow(0 4px 12px rgba(59, 130, 246, 0.3));
          cursor: pointer;
        }

        .mermaid-node-animate:hover rect,
        .mermaid-node-animate:hover circle,
        .mermaid-node-animate:hover ellipse,
        .mermaid-node-animate:hover polygon,
        .mermaid-node-animate:hover path {
          stroke: #3b82f6;
          stroke-width: 2px;
        }

        /* 连线动画 */
        .mermaid-edge-animate {
          animation: edgeDrawIn 0.8s ease-out forwards;
          opacity: 0;
        }

        @keyframes edgeDrawIn {
          from {
            opacity: 0;
            stroke-dashoffset: 100;
          }
          to {
            opacity: 1;
            stroke-dashoffset: 0;
          }
        }

        /* 连线路径动画 */
        .mermaid-edge-animate .path {
          stroke-dasharray: 10 5;
          animation: pathFlow 2s linear infinite;
        }

        @keyframes pathFlow {
          from {
            stroke-dashoffset: 0;
          }
          to {
            stroke-dashoffset: -30;
          }
        }

        /* 连线悬停效果 */
        .mermaid-edge-animate:hover .path {
          stroke-width: 3px;
          stroke: #8b5cf6;
        }

        /* 集群动画 */
        .mermaid-cluster-animate {
          animation: clusterFadeIn 0.8s ease-out forwards;
          opacity: 0;
        }

        @keyframes clusterFadeIn {
          from {
            opacity: 0;
            transform: scale(0.9);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        /* 集群悬停效果 */
        .mermaid-cluster-animate:hover {
          filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.1));
        }

        /* 标签动画 */
        .mermaid-wrapper .label {
          animation: labelFadeIn 0.5s ease-out forwards;
          animation-delay: 0.3s;
          opacity: 0;
        }

        @keyframes labelFadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        /* 响应式调整 */
        @media (max-width: 640px) {
          .mermaid-wrapper {
            overflow-x: auto;
          }
        }

        /* 动画延迟 - 让节点依次出现 */
        .mermaid-node-animate:nth-child(1) { animation-delay: 0.1s; }
        .mermaid-node-animate:nth-child(2) { animation-delay: 0.15s; }
        .mermaid-node-animate:nth-child(3) { animation-delay: 0.2s; }
        .mermaid-node-animate:nth-child(4) { animation-delay: 0.25s; }
        .mermaid-node-animate:nth-child(5) { animation-delay: 0.3s; }
        .mermaid-node-animate:nth-child(6) { animation-delay: 0.35s; }
        .mermaid-node-animate:nth-child(7) { animation-delay: 0.4s; }
        .mermaid-node-animate:nth-child(8) { animation-delay: 0.45s; }
        .mermaid-node-animate:nth-child(9) { animation-delay: 0.5s; }
        .mermaid-node-animate:nth-child(10) { animation-delay: 0.55s; }
        .mermaid-node-animate:nth-child(n+11) { animation-delay: 0.6s; }

        /* 边延迟 */
        .mermaid-edge-animate:nth-child(1) { animation-delay: 0.3s; }
        .mermaid-edge-animate:nth-child(2) { animation-delay: 0.35s; }
        .mermaid-edge-animate:nth-child(3) { animation-delay: 0.4s; }
        .mermaid-edge-animate:nth-child(4) { animation-delay: 0.45s; }
        .mermaid-edge-animate:nth-child(5) { animation-delay: 0.5s; }
        .mermaid-edge-animate:nth-child(n+6) { animation-delay: 0.55s; }
      `}</style>
      <div
        ref={containerRef}
        className={`mermaid-container ${className}`}
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />
    </div>
  );
}
