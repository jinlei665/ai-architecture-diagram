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
    
    const particles = Array.from({ length: 50 }, () => ({
      x: Math.random() * canvas.offsetWidth,
      y: Math.random() * canvas.offsetHeight,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      radius: Math.random() * 2 + 1,
      opacity: Math.random() * 0.5 + 0.2,
      hue: Math.random() * 60 + 240, // 紫色到蓝色范围
    }));
    
    let animationId: number;
    
    const draw = () => {
      ctx.clearRect(0, 0, canvas.offsetWidth, canvas.offsetHeight);
      
      // 绘制连线
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 150) {
            const alpha = (1 - dist / 150) * 0.15;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(139, 92, 246, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      
      // 绘制粒子
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.offsetWidth) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.offsetHeight) p.vy *= -1;
        
        // 发光效果
        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 3);
        gradient.addColorStop(0, `hsla(${p.hue}, 80%, 70%, ${p.opacity})`);
        gradient.addColorStop(1, `hsla(${p.hue}, 80%, 70%, 0)`);
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 3, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        
        // 核心
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 80%, 80%, ${p.opacity + 0.3})`;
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
      <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-violet-500/10 rounded-full blur-[120px] animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-indigo-500/10 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '1s' }} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-60 h-60 bg-purple-500/15 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: '0.5s' }} />
      
      <div className="relative z-10 flex flex-col items-center gap-6">
        {/* 加载动画 */}
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-500 rounded-full blur-2xl opacity-60 animate-pulse" />
          <div className="absolute inset-0 bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-500 rounded-full blur-xl opacity-40 animate-spin" style={{ animationDuration: '3s' }} />
          <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-600 flex items-center justify-center shadow-2xl shadow-violet-500/40">
            <Loader2 className="w-10 h-10 text-white animate-spin" />
          </div>
        </div>
        
        {/* 文字 */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Sparkles className="w-5 h-5 text-violet-400 animate-pulse" />
            <span className="text-lg font-semibold bg-gradient-to-r from-violet-300 via-purple-300 to-indigo-300 bg-clip-text text-transparent">
              正在生成图表
            </span>
          </div>
          <p className="text-sm text-slate-500">AI 正在分析您的需求...</p>
        </div>
        
        {/* 进度条 */}
        <div className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map(i => (
            <div
              key={i}
              className="w-2 h-2 rounded-full bg-gradient-to-r from-violet-400 to-indigo-400"
              style={{ 
                animation: 'pulse 1s ease-in-out infinite', 
                animationDelay: `${i * 0.1}s` 
              }}
            />
          ))}
        </div>
      </div>
      
      {/* 骨架结构动画 */}
      <div className="absolute inset-0 flex items-center justify-center opacity-15">
        <div className="w-full max-w-3xl p-8">
          {/* 第一层节点 */}
          <div className="flex justify-center gap-6 mb-12">
            {[0, 1, 2].map(i => (
              <div 
                key={i} 
                className="h-14 w-32 bg-gradient-to-r from-violet-600/30 to-indigo-600/30 rounded-xl animate-pulse border border-violet-500/20" 
                style={{ animationDelay: `${i * 0.15}s` }} 
              />
            ))}
          </div>
          {/* 连接线 */}
          <div className="flex justify-center mb-12">
            <div className="w-px h-16 bg-gradient-to-b from-violet-500/30 to-transparent animate-pulse" />
          </div>
          {/* 第二层节点 */}
          <div className="flex justify-center gap-4 mb-12">
            {[0, 1, 2, 3, 4].map(i => (
              <div 
                key={i} 
                className="h-16 w-28 bg-gradient-to-r from-purple-600/30 to-violet-600/30 rounded-xl animate-pulse border border-purple-500/20" 
                style={{ animationDelay: `${i * 0.1}s` }} 
              />
            ))}
          </div>
          {/* 第三层节点 */}
          <div className="flex justify-center gap-8">
            {[0, 1, 2].map(i => (
              <div 
                key={i} 
                className="h-12 w-24 bg-gradient-to-r from-indigo-600/30 to-violet-600/30 rounded-xl animate-pulse border border-indigo-500/20" 
                style={{ animationDelay: `${i * 0.2}s` }} 
              />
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
      {/* 多层光晕 */}
      <div className="absolute inset-0 flex items-center justify-center">
        {[0, 1, 2].map(i => (
          <div
            key={i}
            className="absolute rounded-full bg-gradient-to-r from-violet-500/30 via-purple-500/30 to-indigo-500/30 blur-3xl"
            style={{
              width: `${200 + i * 80}px`,
              height: `${200 + i * 80}px`,
              animation: `completeGlow 1s ease-out ${i * 0.1}s forwards`,
            }}
          />
        ))}
      </div>
      
      {/* 粒子爆发 - 更多粒子 */}
      <div className="absolute inset-0 flex items-center justify-center">
        {Array.from({ length: 24 }).map((_, i) => {
          const angle = (i * 15) * Math.PI / 180;
          const distance = 100 + Math.random() * 60;
          const colors = ['#8b5cf6', '#6366f1', '#a855f7', '#ec4899', '#3b82f6', '#06b6d4'];
          return (
            <div
              key={i}
              className="absolute rounded-full"
              style={{
                width: `${4 + Math.random() * 4}px`,
                height: `${4 + Math.random() * 4}px`,
                background: `radial-gradient(circle, ${colors[i % colors.length]}, transparent)`,
                boxShadow: `0 0 10px ${colors[i % colors.length]}`,
                animation: `particleExplode 0.8s ease-out ${i * 0.02}s forwards`,
                '--tx': `${Math.cos(angle) * distance}px`,
                '--ty': `${Math.sin(angle) * distance}px`,
              } as React.CSSProperties}
            />
          );
        })}
      </div>
      
      {/* 成功图标闪烁 */}
      <div 
        className="absolute inset-0 flex items-center justify-center"
        style={{ animation: 'successPop 0.5s ease-out forwards' }}
      >
        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-emerald-400/40 to-green-500/40 blur-2xl" />
      </div>
      
      <style jsx>{`
        @keyframes completeGlow {
          0% { opacity: 0; transform: scale(0.3); }
          40% { opacity: 1; transform: scale(1.2); }
          100% { opacity: 0; transform: scale(2.5); }
        }
        @keyframes particleExplode {
          0% { opacity: 1; transform: translate(0, 0) scale(1); }
          100% { opacity: 0; transform: translate(var(--tx), var(--ty)) scale(0); }
        }
        @keyframes successPop {
          0% { opacity: 0; transform: scale(0); }
          50% { opacity: 1; transform: scale(1.3); }
          100% { opacity: 0; transform: scale(1.5); }
        }
      `}</style>
    </div>
  );
}

export function MermaidRenderer({ code, className = "", isStreaming = true }: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>("");
  const [isRendering, setIsRendering] = useState(false);
  const [showComplete, setShowComplete] = useState(false);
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
      setTimeout(() => setShowComplete(false), 1000);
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

  // 渲染
  const renderDiagram = useCallback(async (codeToRender: string) => {
    if (!codeToRender) return;
    
    // 流式输出时，允许重新渲染相同的代码（因为可能是增量更新）
    if (!isStreaming && codeToRender === lastCodeRef.current) return;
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
        lastCodeRef.current = ""; // 允许重试
        return;
      }
      
      document.querySelectorAll('[id^="dmermaid"]').forEach(el => el.remove());
      
      if (!svg || svg.includes('Syntax error') || svg.includes('Parse error') || svg.includes('Error in text')) {
        setIsRendering(false);
        lastCodeRef.current = ""; // 允许重试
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
      lastCodeRef.current = ""; // 允许重试
    } finally {
      setIsRendering(false);
    }
  }, [isStreaming]);

  useEffect(() => {
    if (!code) { 
      setSvgContent(""); 
      lastCodeRef.current = "";
      return; 
    }
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => renderDiagram(code), isStreaming ? 100 : 30);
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
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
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

  const zoomIn = useCallback(() => setScale(prev => Math.min(5, prev * 1.2)), []);
  const zoomOut = useCallback(() => setScale(prev => Math.max(0.2, prev / 1.2)), []);
  const resetView = useCallback(() => { setScale(1); setPosition({ x: 0, y: 0 }); }, []);

  const hasMinContent = useMemo(() => code && code.trim().length >= 50, [code]);

  return (
    <div 
      ref={containerRef} 
      className={`relative overflow-hidden select-none bg-gradient-to-br from-[#0a0a0f] via-[#0e0e18] to-[#0a0a0f] ${className}`}
      style={{ minHeight: "400px" }}
    >
      {/* 背景纹理 */}
      <div className="absolute inset-0 opacity-20" style={{
        backgroundImage: `
          radial-gradient(circle at 1px 1px, rgba(139, 92, 246, 0.3) 1px, transparent 0),
          radial-gradient(circle at 20px 20px, rgba(99, 102, 241, 0.15) 1px, transparent 0)
        `,
        backgroundSize: '40px 40px, 60px 60px'
      }} />
      
      {/* 装饰光晕 */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-violet-600/5 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-indigo-600/5 rounded-full blur-[150px] pointer-events-none" />
      
      {/* 骨架屏 */}
      {isStreaming && !svgContent && hasMinContent && <SkeletonLoader />}
      
      {/* 空状态 */}
      {!code && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="w-20 h-20 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-violet-500/20 via-purple-500/20 to-indigo-500/20 flex items-center justify-center border border-violet-500/10 shadow-lg shadow-violet-500/10">
              <Sparkles className="w-10 h-10 text-violet-400" />
            </div>
            <p className="text-slate-400 text-lg font-medium mb-2">输入描述后生成图表</p>
            <p className="text-slate-600 text-sm">支持流程图、架构图、时序图等多种图表类型</p>
          </div>
        </div>
      )}
      
      {/* 完成动画 */}
      {showComplete && <CompleteAnimation />}
      
      {/* SVG 内容 */}
      {svgContent && (
        <div 
          ref={svgContainerRef}
          className={`w-full h-full min-h-[400px] ${isStreaming ? "cursor-default" : isPanning ? "cursor-grabbing" : "cursor-grab"}`}
          onMouseDown={handleMouseDown}
        >
          <div 
            className="w-full h-full flex items-center justify-center p-6"
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
              transition: isPanning ? 'none' : 'transform 0.15s ease-out',
            }}
          >
            <div 
              className={isStreaming ? "mermaid-diagram streaming" : "mermaid-diagram"}
              dangerouslySetInnerHTML={{ __html: svgContent }}
            />
          </div>
        </div>
      )}
      
      {/* 缩放控制 */}
      {svgContent && !isStreaming && (
        <div 
          className="absolute bottom-5 right-5 flex items-center gap-1 bg-[#1a1a2e]/95 backdrop-blur-xl rounded-2xl p-1.5 border border-white/[0.06] shadow-2xl shadow-black/60"
          style={{ animation: 'fadeInUp 0.3s ease-out' }}
        >
          <button 
            onClick={zoomOut} 
            className="group p-2.5 hover:bg-white/[0.08] rounded-xl transition-all duration-200 active:scale-95" 
            title="缩小"
          >
            <ZoomOut className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
          </button>
          <div className="px-3 min-w-[56px] text-center">
            <span className="text-xs font-semibold text-slate-200 tabular-nums">{Math.round(scale * 100)}%</span>
          </div>
          <button 
            onClick={zoomIn} 
            className="group p-2.5 hover:bg-white/[0.08] rounded-xl transition-all duration-200 active:scale-95" 
            title="放大"
          >
            <ZoomIn className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
          </button>
          <div className="w-px h-5 bg-white/[0.06] mx-1" />
          <button 
            onClick={resetView} 
            className="group p-2.5 hover:bg-white/[0.08] rounded-xl transition-all duration-200 active:scale-95" 
            title="重置视图"
          >
            <Maximize2 className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
          </button>
        </div>
      )}
      
      {/* 操作提示 */}
      {svgContent && !isStreaming && (
        <div 
          className="absolute bottom-5 left-5 flex items-center gap-4 bg-[#1a1a2e]/95 backdrop-blur-xl px-4 py-3 rounded-2xl border border-white/[0.06] shadow-2xl shadow-black/60"
          style={{ animation: 'fadeInUp 0.3s ease-out 0.05s backwards' }}
        >
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Move className="w-4 h-4 text-violet-400" />
            <span>拖拽平移</span>
          </div>
          <div className="w-px h-4 bg-white/[0.06]" />
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="text-sm">🖱️</span>
            <span>滚轮缩放</span>
          </div>
        </div>
      )}
      
      {/* 渲染中指示器 */}
      {isRendering && svgContent && (
        <div 
          className="absolute top-4 right-4 flex items-center gap-2 bg-violet-500/20 backdrop-blur-md px-4 py-2.5 rounded-xl border border-violet-500/20 shadow-lg shadow-violet-500/10"
          style={{ animation: 'pulse 1.5s ease-in-out infinite' }}
        >
          <Loader2 className="w-4 h-4 text-violet-300 animate-spin" />
          <span className="text-sm text-violet-200 font-medium">更新中...</span>
        </div>
      )}
      
      {/* 全局样式 */}
      <style jsx global>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .mermaid-diagram svg { 
          max-width: none; 
          height: auto;
        }
        
        /* ===== 实时渲染时禁用所有动画 ===== */
        .mermaid-diagram.streaming * {
          animation: none !important;
          transition: none !important;
        }
        
        .mermaid-diagram.streaming .edgePath path {
          stroke-dasharray: none !important;
          stroke-dashoffset: 0 !important;
        }
        
        /* ===== 完成后的动画效果 ===== */
        
        /* 节点出现动画 - 仅在非流式时 */
        .mermaid-diagram:not(.streaming) .node {
          animation: nodeAppear 0.4s ease-out backwards;
        }
        
        .mermaid-diagram:not(.streaming) .node:nth-child(1) { animation-delay: 0.02s; }
        .mermaid-diagram:not(.streaming) .node:nth-child(2) { animation-delay: 0.04s; }
        .mermaid-diagram:not(.streaming) .node:nth-child(3) { animation-delay: 0.06s; }
        .mermaid-diagram:not(.streaming) .node:nth-child(4) { animation-delay: 0.08s; }
        .mermaid-diagram:not(.streaming) .node:nth-child(5) { animation-delay: 0.1s; }
        .mermaid-diagram:not(.streaming) .node:nth-child(n+6) { animation-delay: 0.12s; }
        
        @keyframes nodeAppear {
          from { 
            opacity: 0; 
            transform: translateY(8px);
          }
          to { 
            opacity: 1; 
            transform: translateY(0);
          }
        }
        
        /* 节点基础样式 */
        .mermaid-diagram .node rect,
        .mermaid-diagram .node circle,
        .mermaid-diagram .node ellipse,
        .mermaid-diagram .node polygon,
        .mermaid-diagram .node path {
          filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.4));
        }
        
        /* 节点悬停效果 - 仅在非流式时 */
        .mermaid-diagram:not(.streaming) .node rect,
        .mermaid-diagram:not(.streaming) .node circle,
        .mermaid-diagram:not(.streaming) .node ellipse,
        .mermaid-diagram:not(.streaming) .node polygon,
        .mermaid-diagram:not(.streaming) .node path {
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .mermaid-diagram:not(.streaming) .node:hover rect,
        .mermaid-diagram:not(.streaming) .node:hover circle,
        .mermaid-diagram:not(.streaming) .node:hover ellipse,
        .mermaid-diagram:not(.streaming) .node:hover polygon,
        .mermaid-diagram:not(.streaming) .node:hover path {
          filter: drop-shadow(0 8px 20px rgba(139, 92, 246, 0.5)) brightness(1.15);
          transform: scale(1.02);
        }
        
        /* 连接线 - 实时渲染时无动画 */
        .mermaid-diagram.streaming .edgePath path {
          stroke-dasharray: none !important;
        }
        
        /* 连接线动画 - 仅在非流式时 */
        .mermaid-diagram:not(.streaming) .edgePath path {
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: drawLine 0.8s ease-out forwards;
        }
        
        @keyframes drawLine {
          to { stroke-dashoffset: 0; }
        }
        
        .mermaid-diagram:not(.streaming) .edgePath path {
          transition: stroke 0.2s ease, stroke-width 0.2s ease;
        }
        
        .mermaid-diagram:not(.streaming) .edgePath:hover path {
          stroke: #a78bfa !important;
          stroke-width: 3px !important;
          filter: drop-shadow(0 0 8px rgba(167, 139, 250, 0.6));
        }
        
        /* 标签样式 */
        .mermaid-diagram .label {
          font-family: 'Inter', system-ui, sans-serif !important;
        }
        
        .mermaid-diagram:not(.streaming) .label {
          transition: text-shadow 0.2s ease;
        }
        
        .mermaid-diagram:not(.streaming) .node:hover .label {
          text-shadow: 0 0 10px rgba(255, 255, 255, 0.5);
        }
        
        /* 思维导图 */
        .mermaid-diagram:not(.streaming) .mindmap-node {
          transition: transform 0.25s ease, filter 0.25s ease;
        }
        
        .mermaid-diagram:not(.streaming) .mindmap-node:hover {
          transform: scale(1.05);
          filter: brightness(1.2) drop-shadow(0 0 12px rgba(139, 92, 246, 0.4));
        }
        
        /* 时序图参与者 */
        .mermaid-diagram:not(.streaming) .actor {
          transition: filter 0.2s ease, transform 0.2s ease;
        }
        
        .mermaid-diagram:not(.streaming) .actor:hover {
          filter: brightness(1.2) drop-shadow(0 0 10px rgba(139, 92, 246, 0.4));
          transform: scale(1.02);
        }
        
        /* 状态图 */
        .mermaid-diagram:not(.streaming) .statediagram-state {
          transition: filter 0.2s ease;
        }
        
        .mermaid-diagram:not(.streaming) .statediagram-state:hover {
          filter: brightness(1.2);
        }
        
        /* ER图实体 */
        .mermaid-diagram:not(.streaming) .entity {
          transition: filter 0.2s ease;
        }
        
        .mermaid-diagram:not(.streaming) .entity:hover {
          filter: brightness(1.15) drop-shadow(0 0 8px rgba(139, 92, 246, 0.3));
        }
      `}</style>
    </div>
  );
}
