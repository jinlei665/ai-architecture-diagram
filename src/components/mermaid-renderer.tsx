"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import mermaid from "mermaid";
import { Loader2, ZoomIn, ZoomOut, Maximize2, Sparkles } from "lucide-react";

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
    suppressErrorRendering: true,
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

// 简化的代码完整性检查
function canAttemptRender(code: string): boolean {
  const trimmed = code.trim();
  if (trimmed.length < 50) return false;
  
  const hasDiagramType = DIAGRAM_KEYWORDS.some((keyword) =>
    trimmed.toLowerCase().includes(keyword.toLowerCase())
  );
  if (!hasDiagramType) return false;
  
  const openBrackets = (trimmed.match(/\[/g) || []).length;
  const closeBrackets = (trimmed.match(/\]/g) || []).length;
  if (openBrackets - closeBrackets > 2) return false;
  
  return true;
}

// 清理和修复 Mermaid 代码
function sanitizeMermaidCode(code: string): string {
  let cleanCode = code.trim();
  
  if (cleanCode.startsWith("```mermaid")) {
    cleanCode = cleanCode.slice(10);
  } else if (cleanCode.startsWith("```")) {
    cleanCode = cleanCode.slice(3);
  }
  
  if (cleanCode.endsWith("```")) {
    cleanCode = cleanCode.slice(0, -3);
  }
  
  if (cleanCode.includes('\\n')) {
    cleanCode = cleanCode.replace(/\\n/g, '\n');
  }
  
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
  cleanCode = cleanCode.replace(/<br\s*\/?>/gi, " ");
  cleanCode = cleanCode.replace(/<[^>]+>/g, "");
  cleanCode = cleanCode.replace(/\]class\s/gi, '] class ');
  cleanCode = cleanCode.replace(/\]class$/gim, '] class');
  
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

// 修复不完整的代码
function fixIncompleteCode(code: string): string {
  let fixed = code;
  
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
  
  const subgraphCount = (fixed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (fixed.match(/\bend\b/gi) || []).length;
  const subgraphDiff = subgraphCount - endCount;
  
  if (subgraphDiff > 0) {
    for (let i = 0; i < subgraphDiff; i++) {
      fixed = fixed + "\n  end";
    }
  }
  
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

// 粒子背景组件
function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };
    resize();
    window.addEventListener('resize', resize);
    
    // 创建粒子
    const particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      opacity: number;
      hue: number;
    }> = [];
    
    const particleCount = 50;
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * canvas.offsetWidth,
        y: Math.random() * canvas.offsetHeight,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        size: Math.random() * 2 + 1,
        opacity: Math.random() * 0.5 + 0.2,
        hue: Math.random() * 60 + 240, // 紫色到蓝色范围
      });
    }
    
    const animate = () => {
      ctx.clearRect(0, 0, canvas.offsetWidth, canvas.offsetHeight);
      
      particles.forEach((p, i) => {
        // 更新位置
        p.x += p.vx;
        p.y += p.vy;
        
        // 边界检测
        if (p.x < 0 || p.x > canvas.offsetWidth) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.offsetHeight) p.vy *= -1;
        
        // 绘制粒子
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 70%, 60%, ${p.opacity})`;
        ctx.fill();
        
        // 连接附近的粒子
        particles.slice(i + 1).forEach(p2 => {
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < 100) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `hsla(${p.hue}, 50%, 50%, ${0.15 * (1 - dist / 100)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        });
      });
      
      animationRef.current = requestAnimationFrame(animate);
    };
    
    animate();
    
    return () => {
      window.removeEventListener('resize', resize);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);
  
  return (
    <canvas 
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ opacity: 0.6 }}
    />
  );
}

// 骨架屏组件 - 波浪动画
function SkeletonLoader() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0f] overflow-hidden">
      {/* 粒子背景 */}
      <ParticleBackground />
      
      {/* 波浪骨架 */}
      <div className="relative w-full h-full p-8">
        {/* 顶部节点 */}
        <div className="flex justify-center gap-6 mb-12">
          {[0, 1, 2].map(i => (
            <div 
              key={i}
              className="relative"
              style={{ animationDelay: `${i * 0.1}s` }}
            >
              <div className="h-14 w-36 bg-gradient-to-r from-violet-500/10 via-violet-500/20 to-violet-500/10 rounded-xl skeleton-wave" />
              <div className="absolute inset-0 h-14 w-36 rounded-xl skeleton-shimmer" />
            </div>
          ))}
        </div>
        
        {/* 连接线 */}
        <div className="flex justify-center mb-12">
          <div className="relative w-64 h-8">
            <svg className="w-full h-full" viewBox="0 0 256 32">
              <path
                d="M0,16 Q64,16 128,16 T256,16"
                stroke="url(#gradient-line)"
                strokeWidth="2"
                fill="none"
                className="skeleton-line"
              />
              <defs>
                <linearGradient id="gradient-line" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.1" />
                  <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.1" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>
        
        {/* 中间节点 */}
        <div className="flex justify-center gap-4 mb-12">
          {[0, 1, 2, 3].map(i => (
            <div 
              key={i}
              className="relative"
              style={{ animationDelay: `${i * 0.15}s` }}
            >
              <div className="h-16 w-32 bg-gradient-to-r from-blue-500/10 via-blue-500/20 to-blue-500/10 rounded-xl skeleton-wave" />
              <div className="absolute inset-0 h-16 w-32 rounded-xl skeleton-shimmer" />
            </div>
          ))}
        </div>
        
        {/* 底部节点 */}
        <div className="flex justify-center gap-8">
          {[0, 1, 2].map(i => (
            <div 
              key={i}
              className="relative"
              style={{ animationDelay: `${i * 0.2}s` }}
            >
              <div className="h-12 w-28 bg-gradient-to-r from-emerald-500/10 via-emerald-500/20 to-emerald-500/10 rounded-xl skeleton-wave" />
              <div className="absolute inset-0 h-12 w-28 rounded-xl skeleton-shimmer" />
            </div>
          ))}
        </div>
        
        {/* 中心加载指示器 */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4 bg-[#0a0a0f]/90 backdrop-blur-sm px-8 py-4 rounded-2xl border border-violet-500/20">
            <div className="relative">
              <div className="absolute inset-0 bg-violet-500/20 rounded-full animate-ping" />
              <Loader2 className="h-8 w-8 text-violet-400 animate-spin relative z-10" />
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-400 animate-pulse" />
              <span className="text-sm text-slate-300 font-medium">正在生成图表</span>
            </div>
            <div className="flex gap-1">
              {[0, 1, 2].map(i => (
                <div 
                  key={i}
                  className="w-2 h-2 bg-violet-400 rounded-full animate-bounce"
                  style={{ animationDelay: `${i * 0.15}s` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      
      {/* CSS 动画 */}
      <style jsx>{`
        .skeleton-wave {
          animation: skeletonWave 2s ease-in-out infinite;
        }
        
        .skeleton-shimmer {
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(139, 92, 246, 0.3) 50%,
            transparent 100%
          );
          background-size: 200% 100%;
          animation: shimmer 2s ease-in-out infinite;
        }
        
        .skeleton-line {
          stroke-dasharray: 256;
          stroke-dashoffset: 256;
          animation: drawLine 2s ease-in-out infinite;
        }
        
        @keyframes skeletonWave {
          0%, 100% { transform: scaleY(1); opacity: 0.7; }
          50% { transform: scaleY(1.05); opacity: 1; }
        }
        
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        
        @keyframes drawLine {
          0%, 100% { stroke-dashoffset: 256; opacity: 0.3; }
          50% { stroke-dashoffset: 0; opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// 渲染完成动画组件
function RenderCompleteOverlay({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onComplete, 600);
    return () => clearTimeout(timer);
  }, [onComplete]);
  
  // 预计算粒子位置
  const particles = useMemo(() => {
    return [...Array(12)].map((_, i) => {
      const angle = (i * 30) * Math.PI / 180;
      return {
        x: Math.cos(angle) * 50,
        y: Math.sin(angle) * 50,
        hue: 240 + i * 15,
        delay: i * 0.05,
      };
    });
  }, []);
  
  return (
    <div className="absolute inset-0 pointer-events-none z-10">
      {/* 光晕效果 */}
      <div className="absolute inset-0 bg-gradient-radial from-violet-500/20 via-transparent to-transparent animate-pulse-once" />
      
      {/* 粒子爆炸 */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative">
          {particles.map((p, i) => (
            <div
              key={i}
              className="absolute w-2 h-2 rounded-full animate-particle-burst"
              style={{
                background: `hsl(${p.hue}, 70%, 60%)`,
                animationDelay: `${p.delay}s`,
                '--tx': `${p.x}px`,
                '--ty': `${p.y}px`,
              } as React.CSSProperties}
            />
          ))}
        </div>
      </div>
      
      <style jsx>{`
        @keyframes pulse-once {
          0% { opacity: 0; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1.2); }
          100% { opacity: 0; transform: scale(1.5); }
        }
        
        .animate-pulse-once {
          animation: pulse-once 0.6s ease-out forwards;
        }
        
        @keyframes particle-burst {
          0% { 
            opacity: 1; 
            transform: translate(0, 0) scale(1);
          }
          100% { 
            opacity: 0; 
            transform: translate(var(--tx), var(--ty)) scale(0);
          }
        }
        
        .animate-particle-burst {
          animation: particle-burst 0.5s ease-out forwards;
        }
      `}</style>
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
  const [showCompleteAnimation, setShowCompleteAnimation] = useState(false);
  const [hasRendered, setHasRendered] = useState(false);
  const renderCountRef = useRef(0);
  const lastCodeRef = useRef<string>("");
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const wasStreamingRef = useRef(false);
  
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

  // 追踪流式状态变化
  useEffect(() => {
    if (wasStreamingRef.current && !isStreaming && svgContent) {
      // 流式结束，显示完成动画
      setShowCompleteAnimation(true);
    }
    wasStreamingRef.current = isStreaming;
  }, [isStreaming, svgContent]);

  // 重置缩放和平移
  useEffect(() => {
    if (!isStreaming && svgContent) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
    }
  }, [isStreaming, svgContent]);

  // 渲染 Mermaid 图表
  const renderDiagram = useCallback(async (codeToRender: string) => {
    if (!codeToRender || !containerRef.current) return;
    
    if (codeToRender === lastCodeRef.current) return;
    lastCodeRef.current = codeToRender;
    
    setIsRendering(true);
    
    const cleanupMermaidTempElements = () => {
      document.querySelectorAll('[id^="dmermaid"]').forEach(el => el.remove());
      document.querySelectorAll('.mermaid-temp').forEach(el => el.remove());
    };
    
    try {
      let processedCode = sanitizeMermaidCode(codeToRender);
      
      if (isStreaming) {
        processedCode = fixIncompleteCode(processedCode);
      }
      
      if (!canAttemptRender(processedCode)) {
        setIsRendering(false);
        return;
      }
      
      const id = `mermaid-${++renderCountRef.current}`;
      
      let svg = "";
      try {
        const result = await mermaid.render(id, processedCode);
        svg = result.svg;
      } catch {
        cleanupMermaidTempElements();
        return;
      }
      
      cleanupMermaidTempElements();
      
      if (!svg || 
          svg.includes('Syntax error') || 
          svg.includes('Parse error') || 
          svg.includes('Error in text') ||
          svg.includes('mermaid version') ||
          svg.includes('class="error"') ||
          svg.includes('class="error-message"')) {
        return;
      }
      
      let styledSvg = svg;
      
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
      setHasRendered(true);
    } catch {
      // 静默处理
    } finally {
      document.querySelectorAll('[id^="dmermaid"]').forEach(el => el.remove());
      setIsRendering(false);
    }
  }, [isStreaming]);

  // 防抖渲染
  useEffect(() => {
    if (!code) {
      setSvgContent("");
      setHasRendered(false);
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

  // 鼠标事件
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (isStreaming) return;
    
    isMouseDownRef.current = true;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      posX: position.x,
      posY: position.y
    };
    setIsDragging(true);
  }, [isStreaming, position]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isMouseDownRef.current || isStreaming) return;
    
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    
    setPosition({
      x: dragStartRef.current.posX + dx,
      y: dragStartRef.current.posY + dy
    });
  }, [isStreaming]);

  const handleMouseUp = useCallback(() => {
    isMouseDownRef.current = false;
    setIsDragging(false);
  }, []);

  // 使用 useEffect 添加非 passive 的 wheel 事件监听器
  useEffect(() => {
    const container = svgContainerRef.current;
    if (!container || isStreaming) return;
    
    const handleWheel = (e: WheelEvent) => {
      if (!isMouseDownRef.current) return;
      
      e.preventDefault();
      e.stopPropagation();
      
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      setScale(prev => Math.max(0.25, Math.min(4, prev * delta)));
    };
    
    // 添加非 passive 事件监听器
    container.addEventListener('wheel', handleWheel, { passive: false });
    
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [isStreaming]);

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
      
      {/* 完成动画 */}
      {showCompleteAnimation && (
        <RenderCompleteOverlay onComplete={() => setShowCompleteAnimation(false)} />
      )}
      
      {/* SVG 内容 */}
      {svgContent && (
        <div 
          ref={svgContainerRef}
          className={`
            w-full h-full 
            ${isStreaming ? "cursor-default" : isDragging ? "cursor-grabbing" : "cursor-grab"}
            transition-all duration-300
          `}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <div 
            className={`
              origin-center
              ${hasRendered && !isStreaming ? "animate-diagram-appear" : ""}
              ${isRendering ? "opacity-70" : "opacity-100"}
              transition-all
              ${isDragging ? 'duration-0' : 'duration-200'}
            `}
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            }}
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        </div>
      )}
      
      {/* 缩放控制 */}
      {svgContent && !isStreaming && (
        <div className="absolute bottom-4 right-4 flex items-center gap-1 bg-[#14141c]/90 backdrop-blur-md rounded-xl p-1.5 border border-white/10 shadow-lg shadow-black/20 animate-slide-up">
          <button
            onClick={zoomOut}
            className="p-2 hover:bg-white/10 rounded-lg transition-all duration-200 hover:scale-110 active:scale-95"
            title="缩小"
          >
            <ZoomOut className="h-4 w-4 text-slate-400" />
          </button>
          <span className="text-xs text-slate-400 w-12 text-center font-medium tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={zoomIn}
            className="p-2 hover:bg-white/10 rounded-lg transition-all duration-200 hover:scale-110 active:scale-95"
            title="放大"
          >
            <ZoomIn className="h-4 w-4 text-slate-400" />
          </button>
          <div className="w-px h-5 bg-white/10 mx-1" />
          <button
            onClick={resetZoom}
            className="p-2 hover:bg-white/10 rounded-lg transition-all duration-200 hover:scale-110 active:scale-95"
            title="重置视图"
          >
            <Maximize2 className="h-4 w-4 text-slate-400" />
          </button>
        </div>
      )}
      
      {/* 操作提示 */}
      {svgContent && !isStreaming && (
        <div className="absolute bottom-4 left-4 flex items-center gap-2 bg-[#14141c]/90 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 shadow-lg shadow-black/20 animate-slide-up">
          <span className="text-xs text-slate-400 flex items-center gap-2">
            <span className="inline-block w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
            按住左键拖拽平移 · 按住左键+滚轮缩放
          </span>
        </div>
      )}
      
      {/* 渲染中指示器 */}
      {isRendering && svgContent && (
        <div className="absolute top-4 right-4 flex items-center gap-2 bg-[#14141c]/90 backdrop-blur-md px-3 py-2 rounded-xl border border-violet-500/20 shadow-lg animate-pulse">
          <Loader2 className="h-4 w-4 text-violet-400 animate-spin" />
          <span className="text-xs text-violet-300 font-medium">更新中...</span>
        </div>
      )}
      
      {/* 全局样式 */}
      <style jsx global>{`
        @keyframes diagram-appear {
          0% {
            opacity: 0;
            transform: scale(0.95);
            filter: blur(4px);
          }
          100% {
            opacity: 1;
            transform: scale(1);
            filter: blur(0);
          }
        }
        
        .animate-diagram-appear {
          animation: diagram-appear 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        
        @keyframes slide-up {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        .animate-slide-up {
          animation: slide-up 0.3s ease-out forwards;
        }
        
        /* Mermaid SVG 样式优化 */
        .mermaid svg {
          max-width: none;
          height: auto;
        }
        
        /* 节点悬停效果 */
        .mermaid .node {
          transition: filter 0.2s ease, transform 0.2s ease;
        }
        
        .mermaid .node:hover {
          filter: brightness(1.15) drop-shadow(0 0 8px rgba(139, 92, 246, 0.3));
          transform: scale(1.02);
        }
        
        /* 连接线悬停效果 */
        .mermaid .edgePath {
          transition: filter 0.2s ease;
        }
        
        .mermaid .edgePath:hover {
          filter: brightness(1.3) drop-shadow(0 0 4px rgba(139, 92, 246, 0.5));
        }
        
        /* 流程图节点样式增强 */
        .mermaid .node rect,
        .mermaid .node circle,
        .mermaid .node ellipse,
        .mermaid .node polygon,
        .mermaid .node path {
          transition: filter 0.2s ease;
        }
        
        .mermaid .node:hover rect,
        .mermaid .node:hover circle,
        .mermaid .node:hover ellipse,
        .mermaid .node:hover polygon,
        .mermaid .node:hover path {
          filter: brightness(1.1);
        }
        
        /* 标签悬停 */
        .mermaid .label {
          transition: color 0.2s ease;
        }
        
        .mermaid .node:hover .label {
          color: #fff;
        }
        
        /* 思维导图节点样式 */
        .mermaid .mindmap-node {
          transition: transform 0.2s ease, filter 0.2s ease;
        }
        
        .mermaid .mindmap-node:hover {
          transform: scale(1.03);
          filter: brightness(1.2);
        }
      `}</style>
    </div>
  );
}
