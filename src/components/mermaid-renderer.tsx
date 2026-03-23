"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import mermaid from "mermaid";
import { Loader2, ZoomIn, ZoomOut, Maximize2, Sparkles, Move } from "lucide-react";

interface MermaidRendererProps {
  code: string;
  className?: string;
  animated?: boolean;
  isStreaming?: boolean;
}

// 检测图表类型
const DIAGRAM_KEYWORDS = [
  "flowchart", "graph", "sequenceDiagram", "classDiagram", "stateDiagram",
  "erDiagram", "journey", "gantt", "pie", "mindmap", "gitGraph",
  "quadrantChart", "requirementDiagram", "c4context",
];

let mermaidInitialized = false;

function initMermaid() {
  if (mermaidInitialized) return;
  
  mermaid.initialize({
    startOnLoad: false,
    theme: "dark",
    securityLevel: "loose",
    suppressErrorRendering: true,
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    flowchart: { useMaxWidth: false, htmlLabels: true, curve: "basis", padding: 25 },
    sequence: { useMaxWidth: false, diagramMarginX: 15, diagramMarginY: 15, actorMargin: 60, width: 160, height: 70 },
    mindmap: { useMaxWidth: false, padding: 25 },
    er: { useMaxWidth: false },
    themeVariables: {
      darkMode: true,
      background: "transparent",
      primaryColor: "#6366f1",
      primaryTextColor: "#ffffff",
      primaryBorderColor: "#818cf8",
      secondaryColor: "#8b5cf6",
      tertiaryColor: "#a855f7",
      lineColor: "#64748b",
      fontFamily: "'Inter', system-ui, sans-serif",
      fontSize: "14px",
    },
  });
  
  mermaidInitialized = true;
}

function canAttemptRender(code: string): boolean {
  const trimmed = code.trim();
  if (trimmed.length < 50) return false;
  const hasDiagramType = DIAGRAM_KEYWORDS.some(k => trimmed.toLowerCase().includes(k.toLowerCase()));
  if (!hasDiagramType) return false;
  const openBrackets = (trimmed.match(/\[/g) || []).length;
  const closeBrackets = (trimmed.match(/\]/g) || []).length;
  return openBrackets - closeBrackets <= 2;
}

function sanitizeMermaidCode(code: string): string {
  let cleanCode = code.trim();
  if (cleanCode.startsWith("```mermaid")) cleanCode = cleanCode.slice(10);
  else if (cleanCode.startsWith("```")) cleanCode = cleanCode.slice(3);
  if (cleanCode.endsWith("```")) cleanCode = cleanCode.slice(0, -3);
  if (cleanCode.includes('\\n')) cleanCode = cleanCode.replace(/\\n/g, '\n');
  
  const lines = cleanCode.split("\n");
  const cleanLines: string[] = [];
  let inDiagram = false;
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (DIAGRAM_KEYWORDS.some(k => trimmed.toLowerCase().startsWith(k.toLowerCase()) || trimmed.toLowerCase().includes(k.toLowerCase() + " "))) {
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
  cleanCode = cleanCode.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "");
  cleanCode = cleanCode.replace(/\]class\s/gi, '] class ').replace(/\]class$/gim, '] class');
  
  return cleanCode.split("\n").filter(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith("classDef ")) {
      const content = trimmed.substring(9).trim();
      return content.includes(":") && /\w+:\S+/.test(content);
    }
    return true;
  }).join("\n");
}

function fixIncompleteCode(code: string): string {
  let fixed = code;
  const openBrackets = (fixed.match(/\[/g) || []).length;
  const closeBrackets = (fixed.match(/\]/g) || []).length;
  if (openBrackets > closeBrackets) {
    const lastOpenIndex = fixed.lastIndexOf("[");
    if (lastOpenIndex > -1) {
      const content = fixed.substring(lastOpenIndex + 1).trim();
      const stop = content.search(/[,，\s]/);
      fixed = stop > -1 ? fixed.substring(0, lastOpenIndex + 1 + stop) + "]" : fixed + "]";
    }
  }
  if (!fixed.toLowerCase().includes("erdiagram")) {
    const openBraces = (fixed.match(/\{/g) || []).length;
    const closeBraces = (fixed.match(/\}/g) || []).length;
    for (let i = closeBraces; i < openBraces; i++) fixed += "\n}";
  }
  const subgraphCount = (fixed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (fixed.match(/\bend\b/gi) || []).length;
  for (let i = endCount; i < subgraphCount; i++) fixed += "\n  end";
  
  return fixed.split("\n").map(line => {
    const trimmed = line.trim();
    if (/(-->|-->>|---|->>|->|\.\.>|==>|<-->)\s*$/.test(trimmed)) return "";
    if (/\|[\s]*$/.test(trimmed) || /\&[\s]*$/.test(trimmed)) return "";
    return line;
  }).filter(l => l.trim()).join("\n");
}

// 粒子网络背景
function ParticleNetwork() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      canvas.width = canvas.offsetWidth * dpr;
      canvas.height = canvas.offsetHeight * dpr;
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener('resize', resize);
    
    const particles = Array.from({ length: 60 }, () => ({
      x: Math.random() * canvas.offsetWidth,
      y: Math.random() * canvas.offsetHeight,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      radius: Math.random() * 1.5 + 0.5,
      opacity: Math.random() * 0.4 + 0.1,
    }));
    
    let animationId: number;
    
    const draw = () => {
      ctx.clearRect(0, 0, canvas.offsetWidth, canvas.offsetHeight);
      
      // 绘制连线
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.08)';
      ctx.lineWidth = 0.5;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.globalAlpha = (1 - dist / 120) * 0.5;
            ctx.stroke();
          }
        }
      }
      
      // 绘制粒子
      ctx.globalAlpha = 1;
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.offsetWidth) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.offsetHeight) p.vy *= -1;
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(167, 139, 250, ${p.opacity})`;
        ctx.fill();
      });
      
      animationId = requestAnimationFrame(draw);
    };
    
    draw();
    
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationId);
    };
  }, []);
  
  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
}

// 骨架屏
function SkeletonLoader() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#0a0a0f] via-[#0f0f18] to-[#0a0a0f] overflow-hidden">
      <ParticleNetwork />
      
      {/* 装饰光晕 */}
      <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-violet-500/10 rounded-full blur-[100px] animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-indigo-500/10 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: '1s' }} />
      
      <div className="relative z-10 flex flex-col items-center gap-6">
        {/* 加载动画 */}
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full blur-xl opacity-50 animate-pulse" />
          <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-2xl shadow-violet-500/30">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          </div>
        </div>
        
        {/* 文字 */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <span className="text-base font-medium bg-gradient-to-r from-violet-300 to-indigo-300 bg-clip-text text-transparent">
              正在生成图表
            </span>
          </div>
          <p className="text-xs text-slate-500">AI 正在分析您的需求...</p>
        </div>
        
        {/* 进度点 */}
        <div className="flex gap-1.5">
          {[0, 1, 2].map(i => (
            <div
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-violet-400 to-indigo-400"
              style={{ animation: 'bounce 1s ease-in-out infinite', animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
      </div>
      
      {/* 骨架结构 */}
      <div className="absolute inset-0 flex items-center justify-center opacity-20">
        <div className="w-full max-w-2xl p-8">
          <div className="flex justify-center gap-8 mb-16">
            {[0, 1, 2].map(i => (
              <div key={i} className="h-12 w-28 bg-slate-700/50 rounded-lg animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} />
            ))}
          </div>
          <div className="flex justify-center gap-6 mb-16">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="h-14 w-24 bg-slate-700/50 rounded-lg animate-pulse" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
          <div className="flex justify-center gap-10">
            {[0, 1, 2].map(i => (
              <div key={i} className="h-10 w-20 bg-slate-700/50 rounded-lg animate-pulse" style={{ animationDelay: `${i * 0.25}s` }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// 完成动画
function CompleteAnimation() {
  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
      {/* 中心光晕 */}
      <div 
        className="absolute inset-0 flex items-center justify-center"
        style={{ animation: 'completeGlow 0.8s ease-out forwards' }}
      >
        <div className="w-32 h-32 rounded-full bg-gradient-to-r from-violet-500/40 to-indigo-500/40 blur-2xl" />
      </div>
      
      {/* 粒子爆发 */}
      <div className="absolute inset-0 flex items-center justify-center">
        {Array.from({ length: 16 }).map((_, i) => {
          const angle = (i * 22.5) * Math.PI / 180;
          const distance = 80 + Math.random() * 40;
          return (
            <div
              key={i}
              className="absolute w-1.5 h-1.5 rounded-full"
              style={{
                background: `linear-gradient(135deg, ${['#8b5cf6', '#6366f1', '#a855f7', '#ec4899'][i % 4]})`,
                animation: `particleExplode 0.6s ease-out ${i * 0.03}s forwards`,
                '--tx': `${Math.cos(angle) * distance}px`,
                '--ty': `${Math.sin(angle) * distance}px`,
              } as React.CSSProperties}
            />
          );
        })}
      </div>
      
      <style jsx>{`
        @keyframes completeGlow {
          0% { opacity: 0; transform: scale(0.5); }
          50% { opacity: 1; transform: scale(1.5); }
          100% { opacity: 0; transform: scale(2); }
        }
        @keyframes particleExplode {
          0% { opacity: 1; transform: translate(0, 0) scale(1); }
          100% { opacity: 0; transform: translate(var(--tx), var(--ty)) scale(0); }
        }
      `}</style>
    </div>
  );
}

export function MermaidRenderer({ code, className = "", isStreaming = true }: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>("");
  const [isRendering, setIsRendering] = useState(false);
  const [showComplete, setShowComplete] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const renderCountRef = useRef(0);
  const lastCodeRef = useRef<string>("");
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const wasStreamingRef = useRef(false);
  
  // 缩放和平移
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });

  useEffect(() => { initMermaid(); }, []);

  // 追踪流式状态
  useEffect(() => {
    if (wasStreamingRef.current && !isStreaming && svgContent) {
      setShowComplete(true);
      setTimeout(() => setShowComplete(false), 800);
    }
    wasStreamingRef.current = isStreaming;
  }, [isStreaming, svgContent]);

  // 重置
  useEffect(() => {
    if (!isStreaming && svgContent) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setTimeout(() => setIsReady(true), 100);
    }
  }, [isStreaming, svgContent]);

  // 渲染
  const renderDiagram = useCallback(async (codeToRender: string) => {
    if (!codeToRender || codeToRender === lastCodeRef.current) return;
    lastCodeRef.current = codeToRender;
    
    setIsRendering(true);
    
    try {
      let processedCode = sanitizeMermaidCode(codeToRender);
      if (isStreaming) processedCode = fixIncompleteCode(processedCode);
      if (!canAttemptRender(processedCode)) { setIsRendering(false); return; }
      
      const id = `mermaid-${++renderCountRef.current}`;
      let svg = "";
      
      try {
        const result = await mermaid.render(id, processedCode);
        svg = result.svg;
      } catch {
        document.querySelectorAll('[id^="dmermaid"]').forEach(el => el.remove());
        setIsRendering(false);
        return;
      }
      
      document.querySelectorAll('[id^="dmermaid"]').forEach(el => el.remove());
      
      if (!svg || svg.includes('Syntax error') || svg.includes('Parse error') || svg.includes('Error in text')) {
        setIsRendering(false);
        return;
      }
      
      // 思维导图连线优化
      if (processedCode.toLowerCase().includes('mindmap')) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = svg;
        const svgEl = tempDiv.querySelector('svg');
        if (svgEl) {
          svgEl.querySelectorAll('path, line').forEach(el => {
            const stroke = el.getAttribute('stroke');
            if (stroke && stroke !== 'none') {
              el.setAttribute('stroke', '#60a5fa');
              el.setAttribute('stroke-width', '2.5');
            }
          });
          svg = svgEl.outerHTML;
        }
      }
      
      setSvgContent(svg);
    } catch {
      // 静默处理
    } finally {
      setIsRendering(false);
    }
  }, [isStreaming]);

  useEffect(() => {
    if (!code) { setSvgContent(""); setIsReady(false); return; }
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => renderDiagram(code), isStreaming ? 150 : 50);
    return () => { if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current); };
  }, [code, isStreaming, renderDiagram]);

  // 全局鼠标事件
  useEffect(() => {
    if (isStreaming || !svgContent) return;
    
    const handleMouseMove = (e: MouseEvent) => {
      if (!isPanning) return;
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPosition({ x: panStartRef.current.posX + dx, y: panStartRef.current.posY + dy });
    };
    
    const handleMouseUp = () => setIsPanning(false);
    
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isPanning, isStreaming, svgContent]);

  // 滚轮缩放
  useEffect(() => {
    if (isStreaming || !svgContent) return;
    const container = containerRef.current;
    if (!container) return;
    
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.92 : 1.08;
      setScale(prev => Math.max(0.2, Math.min(5, prev * delta)));
    };
    
    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [isStreaming, svgContent]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (isStreaming) return;
    e.preventDefault();
    panStartRef.current = { x: e.clientX, y: e.clientY, posX: position.x, posY: position.y };
    setIsPanning(true);
  }, [isStreaming, position]);

  const zoomIn = useCallback(() => setScale(prev => Math.min(5, prev * 1.25)), []);
  const zoomOut = useCallback(() => setScale(prev => Math.max(0.2, prev / 1.25)), []);
  const resetView = useCallback(() => { setScale(1); setPosition({ x: 0, y: 0 }); }, []);

  const hasMinContent = useMemo(() => code && code.trim().length >= 50, [code]);

  return (
    <div 
      ref={containerRef} 
      className={`relative overflow-hidden select-none bg-gradient-to-br from-[#0a0a0f] via-[#0e0e18] to-[#0a0a0f] ${className}`}
      style={{ minHeight: "400px" }}
    >
      {/* 背景纹理 */}
      <div className="absolute inset-0 opacity-30" style={{
        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(139, 92, 246, 0.15) 1px, transparent 0)',
        backgroundSize: '40px 40px'
      }} />
      
      {/* 骨架屏 */}
      {isStreaming && !svgContent && hasMinContent && <SkeletonLoader />}
      
      {/* 空状态 */}
      {!code && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-500/20 to-indigo-500/20 flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-violet-400" />
            </div>
            <p className="text-slate-500">输入描述后生成图表</p>
          </div>
        </div>
      )}
      
      {/* 完成动画 */}
      {showComplete && <CompleteAnimation />}
      
      {/* SVG 内容 */}
      {svgContent && (
        <div 
          className={`w-full h-full min-h-[400px] ${isStreaming ? "cursor-default" : isPanning ? "cursor-grabbing" : "cursor-grab"}`}
          onMouseDown={handleMouseDown}
        >
          <div 
            className="w-full h-full flex items-center justify-center p-6"
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
              transition: isPanning ? 'none' : 'transform 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
            }}
          >
            <div 
              className={`transition-all duration-700 ${isReady && !isStreaming ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}
              dangerouslySetInnerHTML={{ __html: svgContent }}
            />
          </div>
        </div>
      )}
      
      {/* 缩放控制 */}
      {svgContent && !isStreaming && (
        <div 
          className="absolute bottom-5 right-5 flex items-center gap-0.5 bg-[#12121a]/95 backdrop-blur-xl rounded-2xl p-1 border border-white/[0.08] shadow-2xl shadow-black/50"
          style={{ animation: 'slideUp 0.4s ease-out' }}
        >
          <button onClick={zoomOut} className="group p-2.5 hover:bg-white/[0.06] rounded-xl transition-all duration-200" title="缩小">
            <ZoomOut className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
          </button>
          <div className="px-2 min-w-[52px] text-center">
            <span className="text-xs font-medium text-slate-300 tabular-nums">{Math.round(scale * 100)}%</span>
          </div>
          <button onClick={zoomIn} className="group p-2.5 hover:bg-white/[0.06] rounded-xl transition-all duration-200" title="放大">
            <ZoomIn className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
          </button>
          <div className="w-px h-6 bg-white/[0.08] mx-1" />
          <button onClick={resetView} className="group p-2.5 hover:bg-white/[0.06] rounded-xl transition-all duration-200" title="重置视图">
            <Maximize2 className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
          </button>
        </div>
      )}
      
      {/* 操作提示 */}
      {svgContent && !isStreaming && (
        <div 
          className="absolute bottom-5 left-5 flex items-center gap-3 bg-[#12121a]/95 backdrop-blur-xl px-4 py-2.5 rounded-2xl border border-white/[0.08] shadow-2xl shadow-black/50"
          style={{ animation: 'slideUp 0.4s ease-out 0.1s backwards' }}
        >
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Move className="w-3.5 h-3.5" />
            <span>拖拽平移</span>
          </div>
          <div className="w-px h-4 bg-white/[0.08]" />
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="text-base">🖱️</span>
            <span>滚轮缩放</span>
          </div>
        </div>
      )}
      
      {/* 渲染中指示器 */}
      {isRendering && svgContent && (
        <div className="absolute top-4 right-4 flex items-center gap-2 bg-violet-500/20 backdrop-blur-sm px-3 py-2 rounded-xl border border-violet-500/20">
          <Loader2 className="w-4 h-4 text-violet-400 animate-spin" />
          <span className="text-xs text-violet-300 font-medium">更新中...</span>
        </div>
      )}
      
      {/* 全局样式 */}
      <style jsx global>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .mermaid svg { max-width: none; height: auto; }
        
        /* 节点样式 */
        .mermaid .node rect,
        .mermaid .node circle,
        .mermaid .node ellipse,
        .mermaid .node polygon,
        .mermaid .node path {
          filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3));
          transition: all 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        }
        
        .mermaid .node:hover rect,
        .mermaid .node:hover circle,
        .mermaid .node:hover ellipse,
        .mermaid .node:hover polygon,
        .mermaid .node:hover path {
          filter: drop-shadow(0 8px 16px rgba(139, 92, 246, 0.4)) brightness(1.1);
          transform: scale(1.02);
        }
        
        /* 连接线 */
        .mermaid .edgePath path {
          transition: stroke 0.3s ease, stroke-width 0.3s ease;
        }
        
        .mermaid .edgePath:hover path {
          stroke: #8b5cf6 !important;
          stroke-width: 2.5px !important;
        }
        
        /* 标签 */
        .mermaid .label {
          font-family: 'Inter', system-ui, sans-serif !important;
          transition: color 0.2s ease;
        }
        
        .mermaid .node:hover .label {
          color: #fff !important;
        }
        
        /* 思维导图 */
        .mermaid .mindmap-node {
          transition: transform 0.2s ease, filter 0.2s ease;
        }
        
        .mermaid .mindmap-node:hover {
          transform: scale(1.05);
          filter: brightness(1.2);
        }
        
        /* 时序图 */
        .mermaid .actor {
          transition: filter 0.2s ease;
        }
        
        .mermaid .actor:hover {
          filter: brightness(1.2) drop-shadow(0 0 8px rgba(139, 92, 246, 0.3));
        }
        
        /* 状态图 */
        .mermaid .statediagram-state {
          transition: filter 0.2s ease;
        }
        
        .mermaid .statediagram-state:hover {
          filter: brightness(1.2);
        }
      `}</style>
    </div>
  );
}
