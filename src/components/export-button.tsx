"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toPng, toJpeg } from "html-to-image";
import { Download, FileImage, FileCode, FileText, Check } from "lucide-react";

interface ExportButtonProps {
  mermaidCode: string;
  containerRef: React.RefObject<HTMLDivElement | null>;
  filename?: string;
}

export function ExportButton({
  mermaidCode,
  containerRef,
  filename = "architecture-diagram",
}: ExportButtonProps) {
  const [exporting, setExporting] = useState<string | null>(null);

  const exportAsPNG = async () => {
    if (!containerRef.current || exporting) return;

    setExporting("png");
    try {
      const dataUrl = await toPng(containerRef.current, {
        backgroundColor: "#ffffff",
        pixelRatio: 2,
        quality: 1,
        skipFonts: true, // 跳过字体处理，避免 CSS 安全问题
        fontEmbedCSS: "", // 禁用字体嵌入
        filter: (node) => {
          // 过滤掉可能导致问题的元素
          if (node.tagName === "STYLE") return false;
          if (node.tagName === "LINK") return false;
          return true;
        },
      });

      downloadFile(dataUrl, `${filename}.png`);
    } catch (error) {
      console.error("Export PNG failed:", error);
      alert("导出 PNG 失败，请尝试 SVG 格式");
    } finally {
      setExporting(null);
    }
  };

  const exportAsJPG = async () => {
    if (!containerRef.current || exporting) return;

    setExporting("jpg");
    try {
      const dataUrl = await toJpeg(containerRef.current, {
        backgroundColor: "#ffffff",
        pixelRatio: 2,
        quality: 0.95,
        skipFonts: true, // 跳过字体处理
        fontEmbedCSS: "", // 禁用字体嵌入
        filter: (node) => {
          if (node.tagName === "STYLE") return false;
          if (node.tagName === "LINK") return false;
          return true;
        },
      });

      downloadFile(dataUrl, `${filename}.jpg`);
    } catch (error) {
      console.error("Export JPG failed:", error);
      alert("导出 JPG 失败，请尝试 SVG 格式");
    } finally {
      setExporting(null);
    }
  };

  const exportAsSVG = async () => {
    if (!containerRef.current || exporting) return;

    setExporting("svg");
    try {
      // 直接获取 Mermaid 生成的 SVG 元素
      const svgElement = containerRef.current.querySelector("svg");
      
      if (svgElement) {
        // 克隆 SVG 元素
        const clonedSvg = svgElement.cloneNode(true) as SVGElement;
        
        // 获取实际尺寸
        const bbox = svgElement.getBoundingClientRect();
        const width = Math.ceil(bbox.width);
        const height = Math.ceil(bbox.height);
        
        // 设置明确的尺寸
        clonedSvg.setAttribute("width", String(width));
        clonedSvg.setAttribute("height", String(height));
        clonedSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        
        // 添加必要的命名空间
        clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        
        // 移除所有可能导致安全问题的属性
        clonedSvg.removeAttribute("xmlns:xlink");
        
        // 移除所有 <use> 元素（它们引用外部资源）
        clonedSvg.querySelectorAll("use").forEach(el => el.remove());
        
        // 移除所有 <style> 元素中的 @import 和 url() 引用
        clonedSvg.querySelectorAll("style").forEach(el => {
          let css = el.textContent || "";
          // 移除 @import 语句
          css = css.replace(/@import[^;]+;/g, "");
          // 移除 url() 引用
          css = css.replace(/url\([^)]+\)/g, "none");
          el.textContent = css;
        });
        
        // 移除所有 xlink:href 属性
        clonedSvg.querySelectorAll("[xlink\\:href]").forEach(el => {
          el.removeAttribute("xlink:href");
        });
        clonedSvg.querySelectorAll("[href]").forEach(el => {
          if (el.getAttribute("href")?.startsWith("#")) {
            el.removeAttribute("href");
          }
        });
        
        // 添加内联样式，确保 SVG 独立可用
        const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
        style.textContent = `
          .node rect, .node circle, .node ellipse, .node polygon, .node path { 
            fill: #1e293b; 
            stroke: #8b5cf6; 
            stroke-width: 2px; 
          }
          .nodeLabel, .label { 
            fill: #e2e8f0; 
            font-family: system-ui, -apple-system, sans-serif; 
            font-size: 14px;
          }
          .edgePath .path { 
            stroke: #64748b; 
            stroke-width: 2px; 
          }
          .edgeLabel {
            fill: #94a3b8;
            font-size: 12px;
          }
          .cluster rect { 
            fill: #0f172a; 
            stroke: #475569; 
            stroke-width: 1px; 
          }
          .cluster-label { 
            fill: #e2e8f0; 
            font-size: 14px;
            font-weight: 600;
          }
          .label text, text { 
            fill: #e2e8f0; 
          }
          .arrowheadPath {
            fill: #64748b;
          }
        `;
        clonedSvg.insertBefore(style, clonedSvg.firstChild);
        
        // 设置背景色
        const background = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        background.setAttribute("width", String(width));
        background.setAttribute("height", String(height));
        background.setAttribute("fill", "#0a0a0f");
        clonedSvg.insertBefore(background, clonedSvg.firstChild);
        
        // 序列化为字符串，使用 XMLSerializer
        const svgString = new XMLSerializer().serializeToString(clonedSvg);
        
        // 使用 data URL 而不是 blob URL，避免安全限制
        const dataUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgString);
        
        downloadFile(dataUrl, `${filename}.svg`);
      } else {
        throw new Error("SVG element not found");
      }
    } catch (error) {
      console.error("Export SVG failed:", error);
      alert("导出 SVG 失败，请尝试 PNG 格式");
    } finally {
      setExporting(null);
    }
  };

  const exportAsHTML = async () => {
    if (!containerRef.current) return;

    setExporting("html");
    try {
      // 获取已渲染的 SVG
      const svgElement = containerRef.current.querySelector("svg");
      
      if (svgElement) {
        const clonedSvg = svgElement.cloneNode(true) as SVGElement;
        
        // 获取实际尺寸
        const bbox = svgElement.getBoundingClientRect();
        const width = Math.ceil(bbox.width);
        const height = Math.ceil(bbox.height);
        
        // 设置明确的尺寸
        clonedSvg.setAttribute("width", String(width));
        clonedSvg.setAttribute("height", String(height));
        clonedSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        
        // 添加命名空间
        clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clonedSvg.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
        
        // 序列化 SVG
        const svgString = new XMLSerializer().serializeToString(clonedSvg);
        
        const htmlContent = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${filename}</title>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: #0a0a0f;
      padding: 20px;
    }
    .container {
      background: #0e0e14;
      padding: 2rem;
      border-radius: 1rem;
      border: 1px solid rgba(255,255,255,0.1);
      max-width: 100%;
      overflow: auto;
    }
    .diagram-title {
      text-align: center;
      color: #e2e8f0;
      font-size: 1.5rem;
      font-weight: 600;
      margin-bottom: 1.5rem;
      padding-bottom: 1rem;
      border-bottom: 1px solid rgba(255,255,255,0.1);
    }
    .svg-container {
      display: flex;
      justify-content: center;
      align-items: center;
    }
    svg {
      max-width: 100%;
      height: auto;
    }
    .code-section {
      margin-top: 2rem;
      padding: 1rem;
      background: #1a1a24;
      border-radius: 0.5rem;
      border: 1px solid rgba(255,255,255,0.1);
    }
    .code-section h3 {
      color: #a78bfa;
      margin-bottom: 0.5rem;
    }
    pre {
      color: #94a3b8;
      font-size: 0.75rem;
      overflow-x: auto;
      white-space: pre-wrap;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1 class="diagram-title">${filename}</h1>
    <div class="svg-container">
      ${svgString}
    </div>
    <div class="code-section">
      <h3>Mermaid 代码</h3>
      <pre>${mermaidCode}</pre>
    </div>
  </div>
</body>
</html>`;

        const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        downloadFile(url, `${filename}.html`);
        URL.revokeObjectURL(url);
      } else {
        throw new Error("SVG element not found");
      }
    } catch (error) {
      console.error("Export HTML failed:", error);
      alert("导出 HTML 失败，请尝试其他格式");
    } finally {
      setExporting(null);
    }
  };

  const exportAsMarkdown = () => {
    const markdownContent = `# ${filename}

\`\`\`mermaid
${mermaidCode}
\`\`\`

---
*Generated by AI Architecture Diagram Generator*
`;

    const blob = new Blob([markdownContent], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    downloadFile(url, `${filename}.md`);
    URL.revokeObjectURL(url);
  };

  const downloadFile = (url: string, name: string) => {
    const link = document.createElement("a");
    link.download = name;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2" disabled={!!exporting}>
          <Download className="h-4 w-4" />
          {exporting ? "导出中..." : "导出"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onClick={exportAsPNG} className="gap-2" disabled={exporting === "png"}>
          <FileImage className="h-4 w-4 text-blue-500" />
          PNG 图片（高清）
          {exporting === "png" && <Check className="h-3 w-3 ml-auto text-green-500" />}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsJPG} className="gap-2" disabled={exporting === "jpg"}>
          <FileImage className="h-4 w-4 text-green-500" />
          JPG 图片（高清）
          {exporting === "jpg" && <Check className="h-3 w-3 ml-auto text-green-500" />}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsSVG} className="gap-2" disabled={exporting === "svg"}>
          <FileImage className="h-4 w-4 text-purple-500" />
          SVG 矢量图
          {exporting === "svg" && <Check className="h-3 w-3 ml-auto text-green-500" />}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsHTML} className="gap-2">
          <FileCode className="h-4 w-4 text-orange-500" />
          HTML 文件
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsMarkdown} className="gap-2">
          <FileText className="h-4 w-4 text-gray-500" />
          Markdown
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
