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
      // 先检查 SVG 是否存在
      const svgElement = containerRef.current.querySelector("svg");
      if (!svgElement) {
        throw new Error("SVG 元素未找到");
      }

      console.log("Starting PNG export, SVG dimensions:", svgElement.getBoundingClientRect());

      const dataUrl = await toPng(containerRef.current, {
        backgroundColor: "#0a0a0f", // 深色背景，与页面主题一致
        pixelRatio: 2,
        quality: 1,
        skipFonts: true, // 跳过字体处理，避免 CSS 安全问题
        fontEmbedCSS: "", // 禁用字体嵌入
        cacheBust: true, // 缓存破坏
        filter: (node) => {
          // 过滤掉可能导致问题的元素
          if (node.tagName === "LINK") return false;
          if (node.tagName === "SCRIPT") return false;
          if (node.tagName === "IFRAME") return false;
          return true;
        },
      });

      if (!dataUrl || dataUrl === "data:,") {
        throw new Error("生成的图片数据为空");
      }

      downloadFile(dataUrl, `${filename}.png`);
      console.log("PNG export successful");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error("Export PNG failed:", errorMessage, error);
      alert(`导出 PNG 失败: ${errorMessage}\n请尝试 SVG 格式导出`);
    } finally {
      setExporting(null);
    }
  };

  const exportAsJPG = async () => {
    if (!containerRef.current || exporting) return;

    setExporting("jpg");
    try {
      const svgElement = containerRef.current.querySelector("svg");
      if (!svgElement) {
        throw new Error("SVG 元素未找到");
      }

      console.log("Starting JPG export, SVG dimensions:", svgElement.getBoundingClientRect());

      const dataUrl = await toJpeg(containerRef.current, {
        backgroundColor: "#0a0a0f", // 深色背景，与页面主题一致
        pixelRatio: 2,
        quality: 0.95,
        skipFonts: true, // 跳过字体处理
        fontEmbedCSS: "", // 禁用字体嵌入
        cacheBust: true,
        filter: (node) => {
          // 过滤掉可能导致问题的元素
          if (node.tagName === "LINK") return false;
          if (node.tagName === "SCRIPT") return false;
          if (node.tagName === "IFRAME") return false;
          return true;
        },
      });

      if (!dataUrl || dataUrl === "data:,") {
        throw new Error("生成的图片数据为空");
      }

      downloadFile(dataUrl, `${filename}.jpg`);
      console.log("JPG export successful");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error("Export JPG failed:", errorMessage, error);
      alert(`导出 JPG 失败: ${errorMessage}\n请尝试 SVG 格式导出`);
    } finally {
      setExporting(null);
    }
  };

  const exportAsSVG = async () => {
    if (!containerRef.current || exporting) return;

    setExporting("svg");
    try {
      const svgElement = containerRef.current.querySelector("svg");
      
      if (svgElement) {
        // 完整克隆SVG，不修改任何结构
        const clonedSvg = svgElement.cloneNode(true) as SVGElement;
        
        // 获取实际尺寸
        const bbox = svgElement.getBoundingClientRect();
        const width = Math.ceil(bbox.width);
        const height = Math.ceil(bbox.height);
        
        // 设置尺寸
        clonedSvg.setAttribute("width", String(width));
        clonedSvg.setAttribute("height", String(height));
        clonedSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        
        // 内联所有CSS样式到SVG中
        // 这样可以确保SVG在本地打开时样式仍然生效
        const allElements = clonedSvg.querySelectorAll("*");
        allElements.forEach(el => {
          if (el instanceof SVGElement) {
            const computedStyle = window.getComputedStyle(el);
            
            // 收集所有非默认样式
            const styles: string[] = [];
            
            // 颜色和填充
            const fill = computedStyle.getPropertyValue("fill");
            if (fill && fill !== "none" && fill !== "rgb(0, 0, 0)") {
              styles.push(`fill:${fill}`);
            }
            
            const stroke = computedStyle.getPropertyValue("stroke");
            if (stroke && stroke !== "none") {
              styles.push(`stroke:${stroke}`);
            }
            
            const strokeWidth = computedStyle.getPropertyValue("stroke-width");
            if (strokeWidth && strokeWidth !== "0px") {
              styles.push(`stroke-width:${strokeWidth}`);
            }
            
            // 字体
            const fontFamily = computedStyle.getPropertyValue("font-family");
            if (fontFamily) {
              styles.push(`font-family:${fontFamily}`);
            }
            
            const fontSize = computedStyle.getPropertyValue("font-size");
            if (fontSize) {
              styles.push(`font-size:${fontSize}`);
            }
            
            const fontWeight = computedStyle.getPropertyValue("font-weight");
            if (fontWeight && fontWeight !== "400") {
              styles.push(`font-weight:${fontWeight}`);
            }
            
            // 透明度
            const opacity = computedStyle.getPropertyValue("opacity");
            if (opacity && opacity !== "1") {
              styles.push(`opacity:${opacity}`);
            }
            
            // 设置内联样式
            if (styles.length > 0) {
              el.setAttribute("style", styles.join(";"));
            }
          }
        });
        
        // 添加背景
        const background = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        background.setAttribute("width", String(width));
        background.setAttribute("height", String(height));
        background.setAttribute("fill", "#0a0a0f");
        clonedSvg.insertBefore(background, clonedSvg.firstChild);
        
        // 序列化
        const svgString = new XMLSerializer().serializeToString(clonedSvg);
        
        // 使用 Blob URL（而不是 data URL）
        const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        
        downloadFile(url, `${filename}.svg`);
        
        // 延迟释放URL
        setTimeout(() => URL.revokeObjectURL(url), 1000);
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
      const svgElement = containerRef.current.querySelector("svg");
      
      if (svgElement) {
        const clonedSvg = svgElement.cloneNode(true) as SVGElement;
        
        const bbox = svgElement.getBoundingClientRect();
        const width = Math.ceil(bbox.width);
        const height = Math.ceil(bbox.height);
        
        clonedSvg.setAttribute("width", String(width));
        clonedSvg.setAttribute("height", String(height));
        clonedSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        
        // 内联样式（与SVG导出相同）
        const allElements = clonedSvg.querySelectorAll("*");
        allElements.forEach(el => {
          if (el instanceof SVGElement) {
            const computedStyle = window.getComputedStyle(el);
            const styles: string[] = [];
            
            const fill = computedStyle.getPropertyValue("fill");
            if (fill && fill !== "none" && fill !== "rgb(0, 0, 0)") {
              styles.push(`fill:${fill}`);
            }
            
            const stroke = computedStyle.getPropertyValue("stroke");
            if (stroke && stroke !== "none") {
              styles.push(`stroke:${stroke}`);
            }
            
            const strokeWidth = computedStyle.getPropertyValue("stroke-width");
            if (strokeWidth && strokeWidth !== "0px") {
              styles.push(`stroke-width:${strokeWidth}`);
            }
            
            const fontFamily = computedStyle.getPropertyValue("font-family");
            if (fontFamily) {
              styles.push(`font-family:${fontFamily}`);
            }
            
            const fontSize = computedStyle.getPropertyValue("font-size");
            if (fontSize) {
              styles.push(`font-size:${fontSize}`);
            }
            
            const fontWeight = computedStyle.getPropertyValue("font-weight");
            if (fontWeight && fontWeight !== "400") {
              styles.push(`font-weight:${fontWeight}`);
            }
            
            const opacity = computedStyle.getPropertyValue("opacity");
            if (opacity && opacity !== "1") {
              styles.push(`opacity:${opacity}`);
            }
            
            if (styles.length > 0) {
              el.setAttribute("style", styles.join(";"));
            }
          }
        });
        
        const svgString = new XMLSerializer().serializeToString(clonedSvg);
        
        const htmlContent = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${filename}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex;
      flex-direction: column;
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
    svg { max-width: 100%; height: auto; }
    .code-section {
      margin-top: 2rem;
      padding: 1rem;
      background: #1a1a24;
      border-radius: 0.5rem;
      border: 1px solid rgba(255,255,255,0.1);
    }
    .code-section h3 { color: #a78bfa; margin-bottom: 0.5rem; }
    pre {
      color: #94a3b8;
      font-size: 0.75rem;
      overflow-x: auto;
      white-space: pre-wrap;
    }
    .note {
      margin-top: 1rem;
      padding: 0.75rem;
      background: #1e1e2e;
      border-radius: 0.5rem;
      border-left: 3px solid #8b5cf6;
      color: #94a3b8;
      font-size: 0.875rem;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1 class="diagram-title">${filename}</h1>
    <div class="svg-container">${svgString}</div>
    <div class="code-section">
      <h3>📝 Mermaid 源代码</h3>
      <pre>${mermaidCode.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
      <div class="note">
        💡 提示：可以将上面的 Mermaid 代码复制到支持 Mermaid 的编辑器中（如 VS Code + Mermaid 插件、Typora、Notion 等）进行编辑和渲染。
      </div>
    </div>
  </div>
</body>
</html>`;

        const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        downloadFile(url, `${filename}.html`);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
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
      <DropdownMenuContent align="end" className="w-48">
        <div className="px-2 py-1.5 text-xs text-slate-500 border-b mb-1">
          💡 推荐使用 PNG/JPG 格式
        </div>
        <DropdownMenuItem onClick={exportAsPNG} className="gap-2" disabled={exporting === "png"}>
          <FileImage className="h-4 w-4 text-blue-500" />
          PNG 图片（高清）✓
          {exporting === "png" && <Check className="h-3 w-3 ml-auto text-green-500" />}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsJPG} className="gap-2" disabled={exporting === "jpg"}>
          <FileImage className="h-4 w-4 text-green-500" />
          JPG 图片（高清）✓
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
