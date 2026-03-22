"use client";

import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";

interface MermaidViewerProps {
  code: string;
  className?: string;
}

let diagramCounter = 0;

export function MermaidViewer({ code, className = "" }: MermaidViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [scale, setScale] = useState(1);
  const initializedRef = useRef(false);

  // 初始化 mermaid - 只执行一次
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    mermaid.initialize({
      startOnLoad: false,
      theme: "dark",
      securityLevel: "loose",
      logLevel: "error",
      flowchart: {
        useMaxWidth: false,
        htmlLabels: true,
        curve: "basis",
        padding: 15,
        nodeSpacing: 50,
        rankSpacing: 80,
      },
      sequence: {
        useMaxWidth: false,
        diagramMarginX: 10,
        diagramMarginY: 10,
      },
    });
  }, []);

  // 渲染图表
  useEffect(() => {
    if (!code?.trim()) {
      setSvgContent("");
      setError(null);
      setIsLoading(false);
      return;
    }

    const renderChart = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // 使用唯一的 ID
        const id = `mermaid-diagram-${++diagramCounter}-${Date.now()}`;
        
        // 直接渲染，不做任何处理
        const { svg } = await mermaid.render(id, code);
        
        console.log("SVG rendered, length:", svg.length);
        setSvgContent(svg);
      } catch (err) {
        console.error("Mermaid render error:", err);
        setError(err instanceof Error ? err.message : "图表渲染失败");
        setSvgContent("");
      } finally {
        setIsLoading(false);
      }
    };

    const timer = setTimeout(renderChart, 150);
    return () => clearTimeout(timer);
  }, [code]);

  // 缩放控制
  const handleZoomIn = () => setScale(s => Math.min(2, s + 0.1));
  const handleZoomOut = () => setScale(s => Math.max(0.5, s - 0.1));
  const handleResetZoom = () => setScale(1);

  // 加载状态
  if (isLoading && !svgContent) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-slate-500">渲染图表...</span>
        </div>
      </div>
    );
  }

  // 错误状态
  if (error) {
    return (
      <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-lg">
        <p className="text-rose-400 text-sm">{error}</p>
        <details className="mt-2">
          <summary className="text-xs text-slate-500 cursor-pointer">查看代码</summary>
          <pre className="mt-2 p-2 bg-black/30 rounded text-xs text-slate-400 overflow-auto max-h-32">
            {code}
          </pre>
        </details>
      </div>
    );
  }

  // 空状态
  if (!svgContent) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        等待图表...
      </div>
    );
  }

  // 渲染图表 - 使用最简单的布局
  return (
    <div className={`relative w-full h-full ${className}`}>
      {/* 缩放控制 */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-black/70 backdrop-blur rounded-lg p-1.5">
        <button onClick={handleZoomOut} className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white rounded">
          −
        </button>
        <span className="text-xs text-slate-400 min-w-[40px] text-center">{Math.round(scale * 100)}%</span>
        <button onClick={handleZoomIn} className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white rounded">
          +
        </button>
        <button onClick={handleResetZoom} className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white rounded text-xs">
          ⟲
        </button>
      </div>

      {/* 图表容器 - 使用 overflow-auto 允许滚动 */}
      <div 
        ref={containerRef}
        className="w-full h-full overflow-auto"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          padding: '20px',
        }}
      >
        <div
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top center',
          }}
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
      </div>
    </div>
  );
}
