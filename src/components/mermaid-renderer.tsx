"use client";

import { useEffect, useRef, useState } from "react";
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

export function MermaidRenderer({
  code,
  className = "",
  animated = true,
}: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [svgContent, setSvgContent] = useState<string>("");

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
    });
  }, []);

  useEffect(() => {
    // 如果代码为空，不渲染
    if (!code || !code.trim()) {
      setSvgContent("");
      setError(null);
      setIsLoading(false);
      return;
    }

    const renderDiagram = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // 清理代码，移除 markdown 代码块标记
        let cleanCode = code.trim();
        
        // 移除开头的代码块标记
        if (cleanCode.startsWith("```mermaid")) {
          cleanCode = cleanCode.slice(10);
        } else if (cleanCode.startsWith("```")) {
          cleanCode = cleanCode.slice(3);
        }
        
        // 移除结尾的代码块标记
        if (cleanCode.endsWith("```")) {
          cleanCode = cleanCode.slice(0, -3);
        }
        
        cleanCode = cleanCode.trim();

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

        const { svg } = await mermaid.render(
          `mermaid-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          cleanCode
        );

        if (animated) {
          // 添加动画效果的 SVG
          const animatedSvg = svg.replace(
            "<svg ",
            `<svg style="animation: fadeIn 0.5s ease-out" `
          );

          // 为节点和连线添加延迟动画
          const processedSvg = animatedSvg
            .replace(
              /<g class="node/g,
              `<g style="animation: slideIn 0.3s ease-out" class="node`
            )
            .replace(
              /<g class="edgePath/g,
              `<g style="animation: drawLine 0.4s ease-out" class="edgePath`
            );

          setSvgContent(processedSvg);
        } else {
          setSvgContent(svg);
        }
      } catch (err) {
        console.error("Mermaid render error:", err);
        setError("图表渲染失败，请检查语法是否正确");
      } finally {
        setIsLoading(false);
      }
    };

    renderDiagram();
  }, [code, animated]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 bg-muted/30 rounded-lg">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">正在渲染图表...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-destructive/10 border border-destructive/20 rounded-lg">
        <p className="text-destructive text-sm">{error}</p>
        <pre className="mt-3 p-3 bg-muted rounded text-xs overflow-auto max-h-40">
          {code}
        </pre>
      </div>
    );
  }

  if (!svgContent) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={`mermaid-container ${className}`}
      dangerouslySetInnerHTML={{ __html: svgContent }}
    />
  );
}
