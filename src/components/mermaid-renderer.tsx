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

// 初始化 mermaid
let mermaidInitialized = false;

function initMermaid() {
  if (mermaidInitialized) return;
  
  mermaid.initialize({
    startOnLoad: false,
    theme: "dark",
    securityLevel: "loose",
    suppressErrorRendering: true,
    fontFamily: "system-ui, -apple-system, sans-serif",
    flowchart: { useMaxWidth: false, htmlLabels: true, curve: "basis", padding: 20 },
    sequence: { useMaxWidth: false, diagramMarginX: 10, diagramMarginY: 10, actorMargin: 50, width: 150, height: 65 },
    mindmap: { useMaxWidth: false, padding: 20 },
    er: { useMaxWidth: false },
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

function fixIncompleteCode(code: string): string {
  let fixed = code;
  
  const openBrackets = (fixed.match(/\[/g) || []).length;
  const closeBrackets = (fixed.match(/\]/g) || []).length;
  if (openBrackets > closeBrackets) {
    const lastOpenIndex = fixed.lastIndexOf("[");
    if (lastOpenIndex > -1) {
      const contentAfterOpen = fixed.substring(lastOpenIndex + 1).trim();
      const stopIndex = contentAfterOpen.search(/[,，\s]/);
      if (stopIndex > -1) fixed = fixed.substring(0, lastOpenIndex + 1 + stopIndex) + "]";
      else if (contentAfterOpen.length > 0) fixed = fixed + "]";
    }
  }
  
  if (!fixed.toLowerCase().includes("erdiagram")) {
    const openBraces = (fixed.match(/\{/g) || []).length;
    const closeBraces = (fixed.match(/\}/g) || []).length;
    for (let i = closeBraces; i < openBraces; i++) fixed = fixed + "\n}";
  }
  
  const subgraphCount = (fixed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (fixed.match(/\bend\b/gi) || []).length;
  for (let i = endCount; i < subgraphCount; i++) fixed = fixed + "\n  end";
  
  fixed = fixed.split("\n").map(line => {
    const trimmed = line.trim();
    if (/(-->|-->>|---|->>|->|\.\.>|==>|<-->)\s*$/.test(trimmed)) return "";
    if (/\|[\s]*$/.test(trimmed) || /\&[\s]*$/.test(trimmed)) return "";
    return line;
  }).filter(l => l.trim()).join("\n");
  
  return fixed;
}

// 粒子背景
function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.offsetWidth * dpr;
      canvas.height = canvas.offsetHeight * dpr;
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener('resize', resize);
    
    const particles = Array.from({ length: 50 }, () => ({
      x: Math.random() * canvas.offsetWidth,
      y: Math.random() * canvas.offsetHeight,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      size: Math.random() * 2 + 1,
      opacity: Math.random() * 0.5 + 0.2,
      hue: Math.random() * 60 + 240,
    }));
    
    let animationId: number;
    
    const animate = () => {
      ctx.clearRect(0, 0, canvas.offsetWidth, canvas.offsetHeight);
      
      particles.forEach((p, i) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.offsetWidth) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.offsetHeight) p.vy *= -1;
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 70%, 60%, ${p.opacity})`;
        ctx.fill();
        
        particles.slice(i + 1).forEach(p2 => {
          const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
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
      
      animationId = requestAnimationFrame(animate);
    };
    
    animate();
    
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationId);
    };
  }, []);
  
  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0.6 }} />;
}

// 骨架屏
function SkeletonLoader() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0f] overflow-hidden">
      <ParticleBackground />
      <div className="relative w-full h-full p-8">
        <div className="flex justify-center gap-6 mb-12">
          {[0, 1, 2].map(i => (
            <div key={i} style={{ animationDelay: `${i * 0.1}s` }}>
              <div className="h-14 w-36 bg-gradient-to-r from-violet-500/10 via-violet-500/20 to-violet-500/10 rounded-xl animate-pulse" />
            </div>
          ))}
        </div>
        <div className="flex justify-center gap-4 mb-12">
          {[0, 1, 2, 3].map(i => (
            <div key={i} style={{ animationDelay: `${i * 0.15}s` }}>
              <div className="h-16 w-32 bg-gradient-to-r from-blue-500/10 via-blue-500/20 to-blue-500/10 rounded-xl animate-pulse" />
            </div>
          ))}
        </div>
        <div className="flex justify-center gap-8">
          {[0, 1, 2].map(i => (
            <div key={i} style={{ animationDelay: `${i * 0.2}s` }}>
              <div className="h-12 w-28 bg-gradient-to-r from-emerald-500/10 via-emerald-500/20 to-emerald-500/10 rounded-xl animate-pulse" />
            </div>
          ))}
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4 bg-[#0a0a0f]/90 backdrop-blur-sm px-8 py-4 rounded-2xl border border-violet-500/20">
            <Loader2 className="h-8 w-8 text-violet-400 animate-spin" />
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-400 animate-pulse" />
              <span className="text-sm text-slate-300 font-medium">正在生成图表</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// 完成动画
function RenderCompleteOverlay({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onComplete, 600);
    return () => clearTimeout(timer);
  }, [onComplete]);
  
  const particles = useMemo(() => {
    return [...Array(12)].map((_, i) => {
      const angle = (i * 30) * Math.PI / 180;
      return { x: Math.cos(angle) * 50, y: Math.sin(angle) * 50, hue: 240 + i * 15, delay: i * 0.05 };
    });
  }, []);
  
  return (
    <div className="absolute inset-0 pointer-events-none z-10">
      <div className="absolute inset-0 bg-gradient-radial from-violet-500/20 via-transparent to-transparent animate-pulse" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative">
          {particles.map((p, i) => (
            <div
              key={i}
              className="absolute w-2 h-2 rounded-full"
              style={{
                background: `hsl(${p.hue}, 70%, 60%)`,
                animation: `particle-burst 0.5s ease-out ${p.delay}s forwards`,
                transform: `translate(${p.x}px, ${p.y}px)`,
                opacity: 0,
              }}
            />
          ))}
        </div>
      </div>
      <style jsx>{`
        @keyframes particle-burst {
          0% { opacity: 1; transform: translate(0, 0) scale(1); }
          100% { opacity: 0; transform: translate(var(--tx, 50px), var(--ty, 0)) scale(0); }
        }
      `}</style>
    </div>
  );
}

export function MermaidRenderer({ 
  code, 
  className = "", 
  isStreaming = true 
}: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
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
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });

  useEffect(() => { initMermaid(); }, []);

  // 追踪流式状态变化
  useEffect(() => {
    if (wasStreamingRef.current && !isStreaming && svgContent) {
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
    if (!codeToRender) return;
    if (codeToRender === lastCodeRef.current) return;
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
        return;
      }
      
      document.querySelectorAll('[id^="dmermaid"]').forEach(el => el.remove());
      
      if (!svg || svg.includes('Syntax error') || svg.includes('Parse error') || 
          svg.includes('Error in text') || svg.includes('mermaid version')) return;
      
      if (processedCode.toLowerCase().includes('mindmap')) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = svg;
        const svgEl = tempDiv.querySelector('svg');
        if (svgEl) {
          svgEl.querySelectorAll('path, line').forEach(el => {
            const stroke = el.getAttribute('stroke');
            if (stroke && stroke !== 'none') {
              el.setAttribute('stroke', '#60a5fa');
              el.setAttribute('stroke-width', '3');
            }
          });
          svg = svgEl.outerHTML;
        }
      }
      
      setSvgContent(svg);
      setHasRendered(true);
    } catch {
      // 静默处理
    } finally {
      setIsRendering(false);
    }
  }, [isStreaming]);

  useEffect(() => {
    if (!code) { setSvgContent(""); setHasRendered(false); return; }
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => renderDiagram(code), isStreaming ? 100 : 50);
    return () => { if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current); };
  }, [code, isStreaming, renderDiagram]);

  // 全局鼠标事件（拖拽平移）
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
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      setScale(prev => Math.max(0.25, Math.min(4, prev * delta)));
    };
    
    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [isStreaming, svgContent]);

  // 开始拖拽
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (isStreaming) return;
    e.preventDefault();
    panStartRef.current = { x: e.clientX, y: e.clientY, posX: position.x, posY: position.y };
    setIsPanning(true);
  }, [isStreaming, position]);

  const zoomIn = useCallback(() => setScale(prev => Math.min(4, prev * 1.2)), []);
  const zoomOut = useCallback(() => setScale(prev => Math.max(0.25, prev / 1.2)), []);
  const resetZoom = useCallback(() => { setScale(1); setPosition({ x: 0, y: 0 }); }, []);

  const hasMinimumContent = useMemo(() => code && code.trim().length >= 50, [code]);

  return (
    <div 
      ref={containerRef} 
      className={`relative overflow-hidden select-none ${className}`}
      style={{ minHeight: "300px" }}
    >
      {isStreaming && !svgContent && hasMinimumContent && <SkeletonLoader />}
      
      {!code && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500">
          <span>输入描述后生成图表</span>
        </div>
      )}
      
      {showCompleteAnimation && <RenderCompleteOverlay onComplete={() => setShowCompleteAnimation(false)} />}
      
      {svgContent && (
        <div 
          className={`
            w-full h-full min-h-[300px]
            ${isStreaming ? "cursor-default" : isPanning ? "cursor-grabbing" : "cursor-grab"}
          `}
          onMouseDown={handleMouseDown}
        >
          <div 
            className="w-full h-full flex items-center justify-center p-4"
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
              transition: isPanning ? 'none' : 'transform 0.15s ease-out',
            }}
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        </div>
      )}
      
      {/* 缩放控制 */}
      {svgContent && !isStreaming && (
        <div className="absolute bottom-4 right-4 flex items-center gap-1 bg-[#14141c]/95 backdrop-blur-md rounded-xl p-1.5 border border-white/10 shadow-xl">
          <button onClick={zoomOut} className="p-2 hover:bg-white/10 rounded-lg transition-colors" title="缩小">
            <ZoomOut className="h-4 w-4 text-slate-300" />
          </button>
          <span className="text-xs text-slate-300 w-12 text-center font-medium">{Math.round(scale * 100)}%</span>
          <button onClick={zoomIn} className="p-2 hover:bg-white/10 rounded-lg transition-colors" title="放大">
            <ZoomIn className="h-4 w-4 text-slate-300" />
          </button>
          <div className="w-px h-5 bg-white/10 mx-1" />
          <button onClick={resetZoom} className="p-2 hover:bg-white/10 rounded-lg transition-colors" title="重置">
            <Maximize2 className="h-4 w-4 text-slate-300" />
          </button>
        </div>
      )}
      
      {/* 操作提示 */}
      {svgContent && !isStreaming && (
        <div className="absolute bottom-4 left-4 flex items-center gap-2 bg-[#14141c]/95 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10">
          <span className="text-xs text-slate-400">🖱️ 拖拽平移 · 滚轮缩放</span>
        </div>
      )}
      
      {isRendering && svgContent && (
        <div className="absolute top-4 right-4 flex items-center gap-2 bg-violet-500/20 px-3 py-2 rounded-xl">
          <Loader2 className="h-4 w-4 text-violet-400 animate-spin" />
          <span className="text-xs text-violet-300">更新中...</span>
        </div>
      )}
      
      <style jsx global>{`
        .mermaid svg { max-width: none; height: auto; }
        .mermaid .node { transition: filter 0.2s ease, transform 0.2s ease; }
        .mermaid .node:hover { filter: brightness(1.15) drop-shadow(0 0 8px rgba(139, 92, 246, 0.3)); transform: scale(1.02); }
        .mermaid .edgePath { transition: filter 0.2s ease; }
        .mermaid .edgePath:hover { filter: brightness(1.3) drop-shadow(0 0 4px rgba(139, 92, 246, 0.5)); }
      `}</style>
    </div>
  );
}
