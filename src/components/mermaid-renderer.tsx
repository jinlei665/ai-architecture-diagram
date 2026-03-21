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
  if (!trimmed) return false;
  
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
  if (/(-->|---|-\.->|->|<-->|==>)\s*$/.test(lastLineTrimmed)) {
    return false;
  }
  
  // 如果最后一行以 | 结尾（不完整的连接标签），说明代码不完整
  if (/\|[\s]*$/.test(lastLineTrimmed)) {
    return false;
  }
  
  // 如果最后一行以 & 结尾，说明代码不完整
  if (/\&[\s]*$/.test(lastLineTrimmed)) {
    return false;
  }
  
  // 对于 subgraph，检查是否有对应的 end
  const subgraphCount = (trimmed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (trimmed.match(/\bend\b/gi) || []).length;
  
  if (subgraphCount > endCount) {
    return false;
  }
  
  // 检查是否有未闭合的括号或引号
  const openBrackets = (trimmed.match(/\[/g) || []).length;
  const closeBrackets = (trimmed.match(/\]/g) || []).length;
  if (openBrackets !== closeBrackets) {
    return false;
  }
  
  return true;
}

// 清理和修复 Mermaid 代码
function sanitizeMermaidCode(code: string): string {
  let cleanCode = code.trim();
  
  // 首先尝试提取第一个完整的 mermaid 代码块
  // 模式: ```mermaid ... ``` 或 ``` ... ```
  const mermaidBlockMatch = cleanCode.match(/```(?:mermaid)?\s*([\s\S]*?)```/);
  if (mermaidBlockMatch) {
    cleanCode = mermaidBlockMatch[1].trim();
  } else {
    // 没有代码块标记，尝试移除开头和结尾的 ```
    if (cleanCode.startsWith("```mermaid")) {
      cleanCode = cleanCode.slice(10);
    } else if (cleanCode.startsWith("```")) {
      cleanCode = cleanCode.slice(3);
    }
    
    if (cleanCode.endsWith("```")) {
      cleanCode = cleanCode.slice(0, -3);
    }
    cleanCode = cleanCode.trim();
  }
  
  // 如果代码中有 ``` 标记，截取到第一个 ``` 之前的内容
  const endBlockIndex = cleanCode.indexOf("```");
  if (endBlockIndex !== -1) {
    cleanCode = cleanCode.slice(0, endBlockIndex).trim();
  }
  
  // 移除 markdown 标题和其他格式（如 ### 标题）
  const lines = cleanCode.split("\n");
  const cleanLines: string[] = [];
  let inDiagram = false;
  let detectedDiagramType: string | null = null;
  
  // 首先检测图表类型
  for (const line of lines) {
    const trimmedLine = line.trim().toLowerCase();
    if (DIAGRAM_KEYWORDS.some(keyword => 
      trimmedLine.startsWith(keyword.toLowerCase()) ||
      trimmedLine.includes(keyword.toLowerCase() + " ")
    )) {
      // 提取图表类型
      for (const keyword of DIAGRAM_KEYWORDS) {
        if (trimmedLine.includes(keyword.toLowerCase())) {
          detectedDiagramType = keyword.toLowerCase();
          break;
        }
      }
      break;
    }
  }
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    
    // 检测图表类型开始
    if (DIAGRAM_KEYWORDS.some(keyword => 
      trimmedLine.toLowerCase().startsWith(keyword.toLowerCase()) ||
      trimmedLine.toLowerCase().includes(keyword.toLowerCase() + " ")
    )) {
      inDiagram = true;
    }
    
    // 如果在图表内，保留该行
    if (inDiagram) {
      // 跳过纯 Markdown 格式的行（标题、列表等）
      if (trimmedLine.startsWith("#") && !trimmedLine.includes("classDef")) {
        continue;
      }
      if (trimmedLine.startsWith("###") || trimmedLine.startsWith("**")) {
        continue;
      }
      // 跳过空行后的说明文字
      if (trimmedLine.startsWith("1.") || trimmedLine.startsWith("- ")) {
        continue;
      }
      
      // 根据图表类型过滤不兼容的语法
      if (detectedDiagramType) {
        // 流程图/架构图：跳过状态图语法
        if ((detectedDiagramType === 'flowchart' || detectedDiagramType === 'graph') && 
            trimmedLine.startsWith('[*]')) {
          continue;
        }
        // 状态图：跳过流程图语法
        if (detectedDiagramType === 'statediagram' && 
            (trimmedLine.startsWith('subgraph') || trimmedLine.startsWith('classDef') || trimmedLine.startsWith('class '))) {
          continue;
        }
        // 时序图：跳过流程图连接符
        if (detectedDiagramType === 'sequencediagram' && 
            /^\w+\s*-->/.test(trimmedLine) && !trimmedLine.includes('->>')) {
          continue;
        }
        // 状态图：处理不完整的转换语法
        if (detectedDiagramType === 'statediagram') {
          // 跳过以 `[*]:` 结尾的不完整语句
          if (/\[\*\]\s*:/.test(trimmedLine)) {
            continue;
          }
          // 跳过以 `--> [*]:` 结尾的不完整语句
          if (/-->\s*\[\*\]\s*:/.test(trimmedLine)) {
            continue;
          }
        }
      }
      
      cleanLines.push(line);
    }
  }
  
  cleanCode = cleanLines.join("\n").trim();
  
  // 移除 HTML 标签
  cleanCode = cleanCode.replace(/<br\s*\/?>/gi, " ");
  cleanCode = cleanCode.replace(/<[^>]+>/g, "");
  
  // 状态图专用修复
  if (cleanCode.toLowerCase().includes("statediagram")) {
    cleanCode = cleanCode.split("\n").map(line => {
      const trimmed = line.trim();
      
      // 修复不完整的状态转换语法
      // 例如：State --> [*]: 转换为 State --> [*]
      if (/-->\s*\[\*\]\s*:/.test(trimmed)) {
        return line.replace(/\s*:\s*$/, "");
      }
      
      // 删除以 [*]: 结尾但没有内容的行
      if (/\[\*\]\s*:\s*$/.test(trimmed)) {
        return "";
      }
      
      return line;
    }).filter(l => l.trim()).join("\n");
  }
  
  // 修复时序图 participant 语法问题
  if (cleanCode.toLowerCase().includes("sequencediagram")) {
    const seqLines = cleanCode.split("\n");
    const fixedLines: string[] = [];
    
    for (let i = 0; i < seqLines.length; i++) {
      let line = seqLines[i];
      const trimmed = line.trim();
      
      // 检测 participant 语句
      if (trimmed.startsWith("participant ")) {
        // 检查是否是 "participant 中文" 格式（没有 as）
        // 或者 "participant 中文 as xxx" 格式（顺序错误）
        const participantMatch = trimmed.match(/^participant\s+(.+)$/);
        if (participantMatch) {
          const rest = participantMatch[1];
          
          // 如果包含 "as"，检查格式是否正确
          if (rest.includes(" as ")) {
            // 检查是否是 "participant 中文 as 英文" 的错误格式
            const parts = rest.split(" as ");
            if (parts.length === 2) {
              const first = parts[0].trim();
              const second = parts[1].trim();
              
              // 如果第一部分包含中文，说明格式错误
              if (/[\u4e00-\u9fa5]/.test(first) && !/[\u4e00-\u9fa5]/.test(second)) {
                // 修正为：英文ID as 中文名
                line = `  participant ${second} as ${first}`;
              }
            }
          } else if (!rest.includes(" as ") && /[\u4e00-\u9fa5]/.test(rest)) {
            // "participant 中文" 没有别名，生成一个英文ID
            const id = `P${fixedLines.length}`;
            line = `  participant ${id} as ${rest}`;
          }
        }
      }
      
      fixedLines.push(line);
    }
    
    cleanCode = fixedLines.join("\n");
  }
  
  // 修复 ER 图中的双重约束问题（如 "string id PK FK" -> "string id PK"）
  // Mermaid ER 图每个字段只能有一个约束
  cleanCode = cleanCode.replace(
    /(\w+)\s+(string|int|decimal|datetime|boolean|text)\s+(\w+)\s+(PK|FK|UK)\s+(PK|FK|UK)/gi,
    (match, fieldName, fieldType, fieldRest, constraint1, constraint2) => {
      // 保留第一个约束，忽略第二个
      return `${fieldName} ${fieldType} ${fieldRest} ${constraint1}`;
    }
  );
  
  // 修复节点文本中的特殊字符（非 ER 图）
  if (!cleanCode.toLowerCase().includes("erdiagram")) {
    cleanCode = cleanCode.replace(/\[([^\]]*)\]/g, (match, content) => {
      let fixed = content;
      fixed = fixed.replace(/\(/g, "（").replace(/\)/g, "）");
      fixed = fixed.replace(/[<>{}|\\\/]/g, "");
      return `[${fixed}]`;
    });
  }
  
  // 修复无效的 & 操作符用法
  // Mermaid 的 & 只能用于连接语句中，如 A & B --> C
  // 不能用于行尾或单独使用
  
  // 修复行尾的 &（删除或补全）
  cleanCode = cleanCode.split("\n").map(line => {
    const trimmed = line.trim();
    
    // 如果行以 & 结尾，尝试修复
    if (trimmed.endsWith("&")) {
      // 删除行尾的 &
      return line.replace(/\s*&\s*$/, "");
    }
    
    // 如果行只有 & 开头（孤立），删除整行
    if (trimmed === "&" || trimmed.startsWith("& ") || trimmed.startsWith("&\t")) {
      return "";
    }
    
    return line;
  }).filter(l => l.trim()).join("\n");
  
  // 修复时序图中不完整的消息语句（如 `A->>B:` 后面没有内容）
  if (cleanCode.toLowerCase().includes("sequencediagram")) {
    cleanCode = cleanCode.split("\n").map(line => {
      const trimmed = line.trim();
      
      // 检测不完整的消息语句：以箭头操作符结尾但没有消息内容
      // 如：A->>B: 或 A-->>B: 后面为空
      if (/(->>|-->>|--x|->|-->)\s*:\s*$/.test(trimmed)) {
        return ""; // 删除不完整的消息行
      }
      
      // 检测只有箭头没有目标的情况
      if (/(->>|-->>|--x|->|-->)\s*$/.test(trimmed)) {
        return "";
      }
      
      return line;
    }).filter(l => l.trim()).join("\n");
  }
  
  // 修复不完整的 class 语句（如 `class A,B,` 后面换行）
  cleanCode = cleanCode.split("\n").map(line => {
    const trimmed = line.trim();
    
    // 检测以逗号结尾的 class 语句
    if (trimmed.startsWith("class ") && trimmed.endsWith(",")) {
      // 删除行尾的逗号
      return line.replace(/,\s*$/, "");
    }
    
    return line;
  }).join("\n");
  
  // 修复不完整的连接语句（如 `A -->` 或 `A -->|text` 后面没有节点）
  cleanCode = cleanCode.split("\n").map(line => {
    const trimmed = line.trim();
    
    // 检测不完整的连接语句
    const incompleteConnectors = [
      /-->\s*$/,
      /-->\s*\|[^|]*$/,
      /-->\s*\|[^|]*\s*$/,
      /->\s*$/,
      /<-->\s*$/,
      /==>\s*$/,
      /-\.\->\s*$/,
      /---\s*$/,
    ];
    
    for (const pattern of incompleteConnectors) {
      if (pattern.test(trimmed)) {
        // 删除不完整的连接语句
        return "";
      }
    }
    
    return line;
  }).filter(l => l.trim()).join("\n");
  
  // 验证 subgraph/end 配对
  const subgraphCount = (cleanCode.match(/\bsubgraph\b/gi) || []).length;
  let endCount = (cleanCode.match(/\bend\b/gi) || []).length;
  
  // 如果缺少 end，添加缺失的
  if (subgraphCount > endCount) {
    for (let i = 0; i < subgraphCount - endCount; i++) {
      cleanCode += "\nend";
    }
  }
  
  // 修复 alt/loop/end 配对（时序图）
  if (cleanCode.toLowerCase().includes("sequencediagram")) {
    const altCount = (cleanCode.match(/\balt\b/gi) || []).length;
    const loopCount = (cleanCode.match(/\bloop\b/gi) || []).length;
    const optCount = (cleanCode.match(/\bopt\b/gi) || []).length;
    const endCountSeq = (cleanCode.match(/\bend\b/gi) || []).length;
    
    const neededEnds = altCount + loopCount + optCount;
    if (neededEnds > endCountSeq) {
      for (let i = 0; i < neededEnds - endCountSeq; i++) {
        cleanCode += "\nend";
      }
    }
  }
  
  return cleanCode;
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
      theme: "base",
      themeVariables: {
        primaryColor: "#3b82f6",
        primaryTextColor: "#1e293b",
        primaryBorderColor: "#2563eb",
        lineColor: "#64748b",
        secondaryColor: "#f1f5f9",
        tertiaryColor: "#e2e8f0",
        background: "#ffffff",
        mainBkg: "#ffffff",
        nodeBorder: "#3b82f6",
        clusterBkg: "#f8fafc",
        clusterBorder: "#cbd5e1",
        titleColor: "#1e293b",
        edgeLabelBackground: "#ffffff",
        fontFamily: "system-ui, -apple-system, sans-serif",
      },
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
        curve: "basis",
        padding: 20,
        nodeSpacing: 50,
        rankSpacing: 80,
        diagramPadding: 20,
      },
      sequence: {
        useMaxWidth: true,
        diagramMarginX: 50,
        diagramMarginY: 10,
        actorMargin: 60,
        width: 180,
        height: 65,
        boxMargin: 10,
        boxTextMargin: 5,
        noteMargin: 10,
        messageMargin: 35,
        mirrorActors: false,
      },
      class: {
        useMaxWidth: true,
      },
      er: {
        useMaxWidth: true,
      },
      securityLevel: "loose",
      logLevel: "error",
    });
  }, []);

  // 渲染图表
  useEffect(() => {
    if (renderTimeoutRef.current) {
      clearTimeout(renderTimeoutRef.current);
    }

    if (!code || !code.trim()) {
      setSvgContent("");
      setError(null);
      setIsLoading(true);
      lastRenderedCodeRef.current = "";
      return;
    }

    const complete = isCodeComplete(code);
    
    if (!complete) {
      setIsLoading(true);
      setError(null);
      setSvgContent("");
      return;
    }

    if (code === lastRenderedCodeRef.current && svgContent) {
      setIsLoading(false);
      return;
    }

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
        // 添加动画类
        processedSvg = processedSvg.replace("<svg ", `<svg class="mermaid-svg" `);
        processedSvg = processedSvg.replace(/class="node/g, `class="node node-animate`);
        processedSvg = processedSvg.replace(/class="edgePath/g, `class="edgePath edge-animate`);
        processedSvg = processedSvg.replace(/class="cluster/g, `class="cluster cluster-animate`);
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
      <div className="flex items-center justify-center p-16 bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl min-h-[300px]">
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-14 h-14">
            <div className="absolute inset-0 rounded-full border-4 border-blue-200"></div>
            <div className="absolute inset-0 rounded-full border-4 border-blue-500 border-t-transparent animate-spin"></div>
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-slate-700">正在渲染图表</p>
            <p className="text-xs text-slate-500 mt-1">请稍候...</p>
          </div>
        </div>
      </div>
    );
  }

  // 错误状态
  if (error && !svgContent) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div className="flex-1">
            <p className="text-red-800 font-medium">{error}</p>
            <details className="mt-3">
              <summary className="text-xs text-red-600 cursor-pointer hover:text-red-800">
                查看原始代码
              </summary>
              <pre className="mt-2 p-3 bg-white rounded-lg text-xs overflow-auto max-h-40 font-mono border border-red-100">
                {code}
              </pre>
            </details>
          </div>
        </div>
      </div>
    );
  }

  // 空状态
  if (!svgContent) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-500 min-h-[200px]">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-slate-100 flex items-center justify-center">
            <svg className="w-6 h-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
            </svg>
          </div>
          <p className="text-sm">等待图表代码...</p>
        </div>
      </div>
    );
  }

  // 渲染图表
  return (
    <div className="mermaid-wrapper">
      <style jsx global>{`
        .mermaid-wrapper {
          --anim-duration: 0.5s;
          --anim-easing: cubic-bezier(0.22, 1, 0.36, 1);
        }
        
        /* SVG 整体动画 */
        .mermaid-svg {
          animation: fadeInScale var(--anim-duration) ease-out forwards;
        }
        
        @keyframes fadeInScale {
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
        .node-animate {
          animation: nodeReveal var(--anim-duration) var(--anim-easing) forwards;
          opacity: 0;
        }
        
        @keyframes nodeReveal {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        /* 节点悬停效果 */
        .node-animate:hover {
          filter: drop-shadow(0 4px 12px rgba(59, 130, 246, 0.25));
          cursor: pointer;
          transition: filter 0.2s ease;
        }
        
        /* 边线动画 */
        .edge-animate {
          animation: edgeDraw 0.8s ease-out forwards;
          opacity: 0;
        }
        
        @keyframes edgeDraw {
          from {
            opacity: 0;
            stroke-dashoffset: 1000;
          }
          to {
            opacity: 1;
            stroke-dashoffset: 0;
          }
        }
        
        /* 边线流动效果 */
        .edge-animate path {
          stroke-dasharray: 8, 4;
          animation: edgeFlow 2s linear infinite;
        }
        
        @keyframes edgeFlow {
          from {
            stroke-dashoffset: 0;
          }
          to {
            stroke-dashoffset: -24;
          }
        }
        
        /* 集群/容器动画 */
        .cluster-animate {
          animation: clusterFade var(--anim-duration) ease-out forwards;
          opacity: 0;
        }
        
        @keyframes clusterFade {
          from {
            opacity: 0;
            transform: scale(0.98);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        
        /* 依次出现延迟 */
        .node-animate:nth-child(1) { animation-delay: 0.05s; }
        .node-animate:nth-child(2) { animation-delay: 0.1s; }
        .node-animate:nth-child(3) { animation-delay: 0.15s; }
        .node-animate:nth-child(4) { animation-delay: 0.2s; }
        .node-animate:nth-child(5) { animation-delay: 0.25s; }
        .node-animate:nth-child(6) { animation-delay: 0.3s; }
        .node-animate:nth-child(7) { animation-delay: 0.35s; }
        .node-animate:nth-child(8) { animation-delay: 0.4s; }
        .node-animate:nth-child(n+9) { animation-delay: 0.45s; }
        
        .edge-animate:nth-child(1) { animation-delay: 0.3s; }
        .edge-animate:nth-child(2) { animation-delay: 0.35s; }
        .edge-animate:nth-child(3) { animation-delay: 0.4s; }
        .edge-animate:nth-child(n+4) { animation-delay: 0.45s; }
        
        .cluster-animate:nth-child(1) { animation-delay: 0s; }
        .cluster-animate:nth-child(2) { animation-delay: 0.05s; }
        .cluster-animate:nth-child(n+3) { animation-delay: 0.1s; }
      `}</style>
      <div
        ref={containerRef}
        className={`mermaid-container overflow-auto ${className}`}
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />
    </div>
  );
}
