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
        // 深度克隆 SVG
        const clonedSvg = svgElement.cloneNode(true) as SVGElement;
        
        // 获取实际尺寸
        const bbox = svgElement.getBoundingClientRect();
        const width = Math.ceil(bbox.width);
        const height = Math.ceil(bbox.height);
        
        // 设置 SVG 属性
        clonedSvg.setAttribute("width", String(width));
        clonedSvg.setAttribute("height", String(height));
        clonedSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        
        // === 关键：处理 foreignObject 元素 ===
        // foreignObject 包含 HTML 内容，在本地文件中无法渲染
        // 需要将其转换为纯 SVG text 元素
        const foreignObjects = clonedSvg.querySelectorAll('foreignObject');
        console.log(`Found ${foreignObjects.length} foreignObject elements to convert`);
        
        foreignObjects.forEach(fo => {
          // 获取 foreignObject 的位置和尺寸
          const x = parseFloat(fo.getAttribute('x') || '0');
          const y = parseFloat(fo.getAttribute('y') || '0');
          const foWidth = parseFloat(fo.getAttribute('width') || '100');
          const foHeight = parseFloat(fo.getAttribute('height') || '30');
          
          // 获取文字内容
          const textContent = fo.textContent || '';
          
          if (textContent.trim()) {
            // 创建一个 group 来替代 foreignObject
            const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
            
            // 从 foreignObject 的样式获取文字样式
            const foStyle = fo.getAttribute('style') || '';
            
            // 创建 text 元素
            const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
            text.textContent = textContent;
            
            // 设置文字位置（居中）
            text.setAttribute('x', String(x + foWidth / 2));
            text.setAttribute('y', String(y + foHeight / 2 + 5)); // +5 用于垂直居中调整
            text.setAttribute('text-anchor', 'middle');
            text.setAttribute('dominant-baseline', 'middle');
            
            // 设置文字样式
            text.setAttribute('fill', '#ffffff'); // 白色文字
            text.setAttribute('font-size', '14');
            text.setAttribute('font-family', 'system-ui, -apple-system, sans-serif');
            
            // 将 style 属性复制过来
            if (foStyle) {
              text.setAttribute('style', foStyle);
            }
            
            g.appendChild(text);
            
            // 替换 foreignObject
            fo.parentNode?.replaceChild(g, fo);
          } else {
            // 如果没有内容，直接移除
            fo.remove();
          }
        });
        
        // === 不收集页面样式，避免外部资源引用 ===
        // 直接进行内联样式处理，确保所有样式都是内联的
        
        // 强制内联所有元素的计算样式
        const allElements = clonedSvg.querySelectorAll("*");
        allElements.forEach(el => {
          if (el instanceof SVGElement || el instanceof Element) {
            const computedStyle = window.getComputedStyle(el);
            
            // 收集关键样式属性
            const importantStyles: string[] = [];
            
            // 颜色相关 - 最重要
            const fill = computedStyle.getPropertyValue("fill");
            if (fill && fill !== "none" && fill !== "") {
              importantStyles.push(`fill:${fill}`);
            }
            
            const stroke = computedStyle.getPropertyValue("stroke");
            if (stroke && stroke !== "none" && stroke !== "") {
              importantStyles.push(`stroke:${stroke}`);
            }
            
            const strokeWidth = computedStyle.getPropertyValue("stroke-width");
            if (strokeWidth && strokeWidth !== "0px" && strokeWidth !== "") {
              importantStyles.push(`stroke-width:${strokeWidth}`);
            }
            
            const strokeOpacity = computedStyle.getPropertyValue("stroke-opacity");
            if (strokeOpacity && strokeOpacity !== "1" && strokeOpacity !== "") {
              importantStyles.push(`stroke-opacity:${strokeOpacity}`);
            }
            
            const fillOpacity = computedStyle.getPropertyValue("fill-opacity");
            if (fillOpacity && fillOpacity !== "1" && fillOpacity !== "") {
              importantStyles.push(`fill-opacity:${fillOpacity}`);
            }
            
            const opacity = computedStyle.getPropertyValue("opacity");
            if (opacity && opacity !== "1" && opacity !== "") {
              importantStyles.push(`opacity:${opacity}`);
            }
            
            // 字体相关
            const fontFamily = computedStyle.getPropertyValue("font-family");
            if (fontFamily && fontFamily !== "") {
              importantStyles.push(`font-family:${fontFamily}`);
            }
            
            const fontSize = computedStyle.getPropertyValue("font-size");
            if (fontSize && fontSize !== "" && fontSize !== "16px") {
              importantStyles.push(`font-size:${fontSize}`);
            }
            
            const fontWeight = computedStyle.getPropertyValue("font-weight");
            if (fontWeight && fontWeight !== "400" && fontWeight !== "") {
              importantStyles.push(`font-weight:${fontWeight}`);
            }
            
            const color = computedStyle.getPropertyValue("color");
            if (color && color !== "" && color !== "rgb(0, 0, 0)") {
              importantStyles.push(`color:${color}`);
            }
            
            // 设置内联样式
            if (importantStyles.length > 0) {
              const existingStyle = el.getAttribute("style") || "";
              el.setAttribute("style", existingStyle + (existingStyle ? ";" : "") + importantStyles.join(";"));
            }
          }
        });
        
        // === 关键：展开所有 use 元素（这是导致 file:// 安全错误的根本原因）===
        // use 元素通过 xlink:href 引用 defs 中的定义，即使是同一个文件内的引用
        // 在 file:// 协议下也会被浏览器视为跨域问题
        const useElements = clonedSvg.querySelectorAll('use');
        console.log(`Found ${useElements.length} use elements to expand`);
        
        useElements.forEach(use => {
          const href = use.getAttribute('href') || use.getAttribute('xlink:href');
          if (href && href.startsWith('#')) {
            // 找到引用的元素
            const targetId = href.substring(1);
            const targetElement = clonedSvg.querySelector(`#${targetId}`) || 
                                  clonedSvg.querySelector(`[id="${targetId}"]`);
            
            if (targetElement) {
              // 克隆目标元素
              const clone = targetElement.cloneNode(true) as Element;
              
              // 复制 use 元素的属性到克隆元素
              const x = use.getAttribute('x') || '0';
              const y = use.getAttribute('y') || '0';
              const width = use.getAttribute('width');
              const height = use.getAttribute('height');
              const transform = use.getAttribute('transform');
              
              // 创建一个 group 来包装克隆的元素并应用变换
              const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
              g.innerHTML = clone.innerHTML;
              
              // 复制属性
              Array.from(clone.attributes).forEach(attr => {
                if (attr.name !== 'id') {
                  g.setAttribute(attr.name, attr.value);
                }
              });
              
              // 应用位置变换
              if (x !== '0' || y !== '0') {
                const existingTransform = g.getAttribute('transform') || '';
                g.setAttribute('transform', `translate(${x}, ${y}) ${existingTransform}`);
              }
              
              // 替换 use 元素
              use.parentNode?.replaceChild(g, use);
            } else {
              // 找不到目标元素，直接移除 use
              use.remove();
            }
          } else {
            // 无效的引用，移除 use
            use.remove();
          }
        });
        
        // === 移除 defs 元素（定义已经展开，不再需要）===
        // defs 元素可能包含外部引用，移除它们
        clonedSvg.querySelectorAll('defs').forEach(defs => defs.remove());
        
        // 移除所有 image 元素（可能引用外部资源）
        clonedSvg.querySelectorAll('image').forEach(image => image.remove());
        
        // 移除所有 script 元素
        clonedSvg.querySelectorAll('script').forEach(script => script.remove());
        
        // 移除所有 link 元素
        clonedSvg.querySelectorAll('link').forEach(link => link.remove());
        
        // 移除所有 iframe 元素
        clonedSvg.querySelectorAll('iframe').forEach(iframe => iframe.remove());
        
        // 移除所有 a 元素的 href 属性（保留文字）
        clonedSvg.querySelectorAll('a').forEach(a => {
          a.removeAttribute('href');
          a.removeAttribute('xlink:href');
        });
        
        // === 关键：清理所有 xlink:href 属性 ===
        clonedSvg.querySelectorAll('[xlink\\:href]').forEach(el => {
          el.removeAttribute('xlink:href');
        });
        
        // 清理所有 href 属性（非 a 元素）
        clonedSvg.querySelectorAll('[href]:not(a)').forEach(el => {
          el.removeAttribute('href');
        });
        
        // === 清理样式表中的外部引用 ===
        // 移除所有 @import 和 url() 引用外部资源
        const styleElements = clonedSvg.querySelectorAll('style');
        styleElements.forEach(styleEl => {
          let css = styleEl.textContent || '';
          // 移除 @import 语句
          css = css.replace(/@import\s+[^;]+;/gi, '');
          // 移除 url() 引用（保留数据 URL）
          css = css.replace(/url\(['"]?(?!data:)[^'")\s]+['"]?\)/gi, 'none');
          styleEl.textContent = css;
        });
        
        // === 移除所有 data: URL 以外的外部引用 ===
        clonedSvg.querySelectorAll('[style*="url("]').forEach(el => {
          let style = el.getAttribute('style') || '';
          // 移除 url() 引用（保留数据 URL）
          style = style.replace(/url\(['"]?(?!data:)[^'")\s]+['"]?\)/gi, 'none');
          el.setAttribute('style', style);
        });
        
        // 添加背景矩形
        const background = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        background.setAttribute("width", String(width));
        background.setAttribute("height", String(height));
        background.setAttribute("fill", "#0a0a0f");
        background.setAttribute("x", "0");
        background.setAttribute("y", "0");
        clonedSvg.insertBefore(background, clonedSvg.firstChild);
        
        // 序列化 SVG
        let svgString = new XMLSerializer().serializeToString(clonedSvg);
        
        // === 最终清理：移除所有可能导致 file:// 安全问题的内容 ===
        // 1. 移除所有 xlink:href 属性
        svgString = svgString.replace(/\s*xlink:href="[^"]*"/gi, '');
        svgString = svgString.replace(/\s*xlink:href='[^']*'/gi, '');
        
        // 2. 移除 xmlns:xlink 命名空间声明
        svgString = svgString.replace(/\s*xmlns:xlink="[^"]*"/gi, '');
        svgString = svgString.replace(/\s*xmlns:xlink='[^']*'/gi, '');
        
        // 3. 移除所有 href 属性（非 a 元素）
        svgString = svgString.replace(/\s*href="[^"]*"/gi, (match) => {
          // 保留空 href 或锚点 href
          if (match.includes('""') || match.includes('#')) return '';
          return match;
        });
        
        // 4. 移除任何剩余的 use 元素（可能引用内部定义）
        svgString = svgString.replace(/<use[^>]*>[\s\S]*?<\/use>/gi, '');
        svgString = svgString.replace(/<use[^>]*\/>/gi, '');
        
        // 5. 移除 defs 元素（包含渐变、图案等定义，可能被引用）
        svgString = svgString.replace(/<defs[^>]*>[\s\S]*?<\/defs>/gi, '');
        
        // 6. 移除所有带有 xlink 前缀的属性
        svgString = svgString.replace(/\s*xlink:[a-z]+="[^"]*"/gi, '');
        svgString = svgString.replace(/\s*xlink:[a-z]+='[^']*'/gi, '');
        
        // 7. 清理 style 中的 url() 引用
        svgString = svgString.replace(/url\(['"]?(?!data:)[^'")\s]+['"]?\)/gi, 'none');
        
        // 检查清理结果
        const foCount = (svgString.match(/<foreignObject/gi) || []).length;
        const useCount = (svgString.match(/<use/gi) || []).length;
        const defsCount = (svgString.match(/<defs/gi) || []).length;
        const xlinkCount = (svgString.match(/xlink:/gi) || []).length;
        console.log(`SVG export check - foreignObject: ${foCount}, use: ${useCount}, defs: ${defsCount}, xlink: ${xlinkCount}`);
        
        // 创建 Blob 并下载
        const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        
        downloadFile(url, `${filename}.svg`);
        
        // 延迟释放 URL
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        
        console.log("SVG export successful, size:", svgString.length);
      } else {
        throw new Error("SVG 元素未找到");
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error("Export SVG failed:", errorMessage, error);
      alert(`导出 SVG 失败: ${errorMessage}`);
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
          SVG 矢量图（暂无）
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
