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
  console.log("=== isCodeComplete check ===");
  console.log("Code length:", trimmed.length);
  
  if (!trimmed) {
    console.log("Empty code, returning false");
    return false;
  }
  
  const lines = trimmed.split("\n");
  if (lines.length < 1) {
    console.log("No lines, returning false");
    return false;
  }
  
  // 检查是否包含图表类型声明
  const hasDiagramType = DIAGRAM_KEYWORDS.some((keyword) =>
    trimmed.toLowerCase().includes(keyword.toLowerCase())
  );
  
  if (!hasDiagramType) {
    console.log("No diagram type found, returning false");
    return false;
  }
  
  // 检测是否是简单图表类型
  const simpleDiagramTypes = ['erDiagram', 'pie', 'mindmap', 'gitGraph'];
  const isSimpleDiagram = simpleDiagramTypes.some(type => 
    trimmed.toLowerCase().includes(type.toLowerCase())
  );
  console.log("Is simple diagram:", isSimpleDiagram);
  
  // ===== 新增：检查代码是否太短（可能还在生成中）=====
  // 对于 flowchart/graph 等复杂图表，通常至少需要 200 个字符才能有基本内容
  // 但对于 ER 图、pie 图等简单图表，可能只需要 50-100 个字符
  const minRequiredLength = isSimpleDiagram ? 50 : 200;
  if (trimmed.length < minRequiredLength) {
    console.log(`Code too short (${trimmed.length} < ${minRequiredLength}), likely incomplete`);
    return false;
  }
  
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
  
  // ===== 新增：检查 classDef 是否完整 =====
  // classDef 必须有完整的样式定义，不能以 : 结尾
  const classDefMatches = trimmed.match(/classDef\s+\w+\s+[^\n]*/g) || [];
  for (const match of classDefMatches) {
    // 如果 classDef 语句以 : 结尾，说明样式值被截断
    if (match.trim().endsWith(':')) {
      console.log("Incomplete classDef detected:", match);
      return false;
    }
    // 如果 classDef 语句没有有效的样式属性（没有 : 或者 : 后面没有值）
    const styleMatch = match.match(/classDef\s+\w+\s+(.+)/);
    if (styleMatch) {
      const styleContent = styleMatch[1].trim();
      // 检查是否有有效的样式定义（至少有一个 属性:值 对）
      if (!/\w+:\S+/.test(styleContent)) {
        console.log("Invalid classDef style:", match);
        return false;
      }
    }
  }
  
  // 对于 subgraph，检查是否有对应的 end
  const subgraphCount = (trimmed.match(/\bsubgraph\b/gi) || []).length;
  const endCount = (trimmed.match(/\bend\b/gi) || []).length;
  
  if (subgraphCount > endCount) {
    return false;
  }
  
  // 检查是否有未闭合的方括号 []
  const openBrackets = (trimmed.match(/\[/g) || []).length;
  const closeBrackets = (trimmed.match(/\]/g) || []).length;
  if (openBrackets !== closeBrackets) {
    console.log("Unbalanced square brackets:", openBrackets, closeBrackets);
    return false;
  }
  
  // 检查是否有未闭合的圆括号 () - 用于圆形节点 ((...))
  const openParens = (trimmed.match(/\(/g) || []).length;
  const closeParens = (trimmed.match(/\)/g) || []).length;
  if (openParens !== closeParens) {
    console.log("Unbalanced parentheses:", openParens, closeParens);
    return false;
  }
  
  // 检查是否有未闭合的大括号 {} - 用于菱形节点 {...} 或 ER 图实体定义
  // 注意：ER 图使用 {} 定义实体属性，所以需要检查是否成对
  // 但是 ER 图的关系语法中也包含 { 和 }，如 ||--o{ 或 }o--||
  // 需要排除这些关系操作符中的大括号
  
  // 检测是否是 ER 图
  const isERDiagram = /\berdiagram\b/i.test(trimmed);
  
  // 对于 ER 图，跳过大括号检查
  // 原因：ER 图的关系语法包含 { 和 }，且格式复杂（如 }o--o{）
  // 实体定义块的大括号不匹配会导致 Mermaid 渲染错误，前端会显示错误信息
  // 所以这里可以安全地跳过检查
  if (!isERDiagram) {
    // 非 ER 图：检查是否有未闭合的大括号 {}
    const openBraces = (trimmed.match(/\{/g) || []).length;
    const closeBraces = (trimmed.match(/\}/g) || []).length;
    if (openBraces !== closeBraces) {
      console.log(`Unbalanced braces: {=${openBraces}, }=${closeBraces}, likely incomplete`);
      return false;
    }
  } else {
    console.log("ER diagram: skipping brace balance check due to relationship syntax");
  }
  
  // 检查是否有未闭合的引号
  const doubleQuotes = (trimmed.match(/"/g) || []).length;
  if (doubleQuotes % 2 !== 0) {
    console.log("Unbalanced double quotes");
    return false;
  }
  
  const singleQuotes = (trimmed.match(/'/g) || []).length;
  if (singleQuotes % 2 !== 0) {
    console.log("Unbalanced single quotes");
    return false;
  }
  
  console.log("=== isCodeComplete: ALL CHECKS PASSED ===");
  return true;
}

// 清理和修复 Mermaid代码
function sanitizeMermaidCode(code: string): string {
  console.log("=== sanitizeMermaidCode START ===");
  console.log("Input code length:", code.length);
  console.log("Input code has literal backslash-n:", code.includes('\\n'));
  console.log("Input code newline count:", (code.match(/\n/g) || []).length);
  console.log("Input code first 300 chars:", code.substring(0, 300));
  
  let cleanCode = code.trim();
  
  console.log("After trim - newline count:", (cleanCode.match(/\n/g) || []).length);
  
  // 首先尝试提取第一个完整的 mermaid 代码块
  // 模式: ```mermaid ... ``` 或 ``` ... ```
  const mermaidBlockMatch = cleanCode.match(/```(?:mermaid)?\s*([\s\S]*?)```/);
  if (mermaidBlockMatch) {
    console.log("Matched code block, extracting content...");
    cleanCode = mermaidBlockMatch[1].trim();
    console.log("After code block extraction - newline count:", (cleanCode.match(/\n/g) || []).length);
  } else {
    // 没有代码块标记，尝试移除开头和结尾的 ```
    console.log("No code block markers found, removing ``` markers...");
    if (cleanCode.startsWith("```mermaid")) {
      cleanCode = cleanCode.slice(10);
    } else if (cleanCode.startsWith("```")) {
      cleanCode = cleanCode.slice(3);
    }
    
    if (cleanCode.endsWith("```")) {
      cleanCode = cleanCode.slice(0, -3);
    }
    cleanCode = cleanCode.trim();
    console.log("After ``` removal - newline count:", (cleanCode.match(/\n/g) || []).length);
  }
  
  // 如果代码中有 ``` 标记，截取到第一个 ``` 之前的内容
  const endBlockIndex = cleanCode.indexOf("```");
  if (endBlockIndex !== -1) {
    console.log("Found additional ``` marker at index", endBlockIndex);
    cleanCode = cleanCode.slice(0, endBlockIndex).trim();
    console.log("After truncation - newline count:", (cleanCode.match(/\n/g) || []).length);
  }
  
  // ===== 关键修复：处理字面上的 \n 字符串 =====
  // LLM 可能生成 "\\n" 而不是真正的换行符
  if (cleanCode.includes('\\n')) {
    console.log("Converting literal \\n to actual newlines");
    cleanCode = cleanCode.replace(/\\n/g, '\n');
    console.log("After \\n conversion - newline count:", (cleanCode.match(/\n/g) || []).length);
  }
  
  // ===== 关键修复：确保代码有正确的换行符 =====
  const newlineCount = (cleanCode.match(/\n/g) || []).length;
  const keywordCount = (cleanCode.match(/\b(classDef|subgraph|class\s+\w)\b/g) || []).length;
  
  console.log("Keyword count:", keywordCount, "Newline count:", newlineCount);
  
  // 检测是否缺少必要的换行符（代码明显缺少换行）
  // 如果代码长度超过 100 且换行符太少，则需要添加
  const needsLineBreaks = cleanCode.length > 100 && newlineCount < 10;
  
  if (needsLineBreaks) {
    console.log("Code needs line breaks, applying aggressive line break insertion...");
    console.log("Before processing, code looks like:", cleanCode.substring(0, 200));
    
    // 策略1：在所有 classDef 前添加换行（如果还没有换行）
    cleanCode = cleanCode.replace(/([^\n])classDef\s/g, '$1\nclassDef ');
    
    // 策略2：在所有 subgraph 前添加换行（如果还没有换行）
    cleanCode = cleanCode.replace(/([^\n])subgraph\s/g, '$1\nsubgraph ');
    
    // 策略3：在所有 end 前添加换行（独立的 end）
    cleanCode = cleanCode.replace(/([^\n])\s+end(\s|$)/g, '$1\nend\n');
    
    // 策略4：在节点连接语句前添加换行
    // 匹配: NodeID --> 或 NodeID[...] -->
    // 但避免在已有换行的地方重复添加
    cleanCode = cleanCode.replace(/([^\n\s])(\w+)\s*(-->|-->>|---|->>|->|\.\.>|==>|<-->)/g, '$1\n  $2 $3');
    
    // 策略5：在节点定义前添加换行（匹配 NodeID[...] 格式）
    // 但避免在已有换行或 subgraph 后的地方添加
    cleanCode = cleanCode.replace(/([^\n\[\]])(\w+)\[/g, '$1\n  $2[');
    
    // 策略6：在 class 语句前添加换行（但不是 classDef）
    cleanCode = cleanCode.replace(/([^\n])class\s+(\w+\s+\w+)/g, '$1\nclass $2');
    
    // 清理开头可能的多余换行
    cleanCode = cleanCode.replace(/^\s*\n/, '');
    
    // 修复可能的多余换行
    cleanCode = cleanCode.replace(/\n{3,}/g, '\n\n');
    
    console.log("After adding line breaks, line count:", cleanCode.split('\n').length);
    console.log("After processing, first 300 chars:", cleanCode.substring(0, 300));
  }
  
  // 不再强制统一缩进，保留 LLM 生成的原始缩进结构
  // 因为嵌套的 subgraph 需要不同层级的缩进
  console.log("Preserving original indentation structure...");
  
  // 输出处理后的代码预览（显示换行符）
  console.log("Processed code first 500 chars with visible newlines:", 
    cleanCode.substring(0, 500).replace(/\n/g, '⏎\n'));
  
  // 移除 markdown 标题和其他格式
  const originalLines = cleanCode.split("\n");
  console.log("After split into lines, line count:", originalLines.length);
  const cleanLines: string[] = [];
  let inDiagram = false;
  let detectedDiagramType: string | null = null;
  
  // 首先检测图表类型
  for (const line of originalLines) {
    const trimmedLine = line.trim().toLowerCase();
    if (DIAGRAM_KEYWORDS.some(keyword => 
      trimmedLine.startsWith(keyword.toLowerCase()) ||
      trimmedLine.includes(keyword.toLowerCase() + " ")
    )) {
      for (const keyword of DIAGRAM_KEYWORDS) {
        if (trimmedLine.includes(keyword.toLowerCase())) {
          detectedDiagramType = keyword.toLowerCase();
          break;
        }
      }
      break;
    }
  }
  
  console.log("Detected diagram type:", detectedDiagramType);
  
  let linesProcessed = 0;
  let linesAdded = 0;
  let inDiagramSetAtLine = -1;
  for (const line of originalLines) {
    const trimmedLine = line.trim();
    linesProcessed++;
    
    // 检测图表类型开始
    if (DIAGRAM_KEYWORDS.some(keyword => 
      trimmedLine.toLowerCase().startsWith(keyword.toLowerCase()) ||
      trimmedLine.toLowerCase().includes(keyword.toLowerCase() + " ")
    )) {
      inDiagram = true;
      inDiagramSetAtLine = linesProcessed;
      console.log("inDiagram set to true at line:", linesProcessed, "Content:", trimmedLine.substring(0, 50));
    }
    
    // 如果在图表内，保留该行
    if (inDiagram) {
      linesAdded++;
      // 跳过纯 Markdown 格式的行
      if (trimmedLine.startsWith("#") && !trimmedLine.includes("classDef")) {
        continue;
      }
      if (trimmedLine.startsWith("###") || trimmedLine.startsWith("**")) {
        continue;
      }
      if (trimmedLine.startsWith("1.") || trimmedLine.startsWith("- ")) {
        continue;
      }
      
      // 检查并跳过不完整的 classDef 语句
      if (trimmedLine.startsWith("classDef ")) {
        const classDefContent = trimmedLine.substring(9).trim();
        // 必须有类名和样式定义
        if (!classDefContent || !classDefContent.includes(":")) {
          console.log("Skipping incomplete classDef:", trimmedLine);
          continue;
        }
        const parts = classDefContent.split(/\s+/);
        if (parts.length < 2 || !parts[1].includes(":")) {
          console.log("Skipping incomplete classDef:", trimmedLine);
          continue;
        }
      }
      
      // 检查并跳过不完整的 class 语句
      if (trimmedLine.startsWith("class ")) {
        const classContent = trimmedLine.substring(6).trim();
        const parts = classContent.split(/\s+/);
        if (parts.length < 2) {
          console.log("Skipping incomplete class:", trimmedLine);
          continue;
        }
      }
      
      // 修复 subgraph 语法：确保名称有效
      if (trimmedLine.startsWith("subgraph ")) {
        const subgraphName = trimmedLine.substring(9).trim();
        // 如果 subgraph 名称包含方括号，确保格式正确
        if (subgraphName.includes("[") && !subgraphName.includes("]")) {
          // 未闭合的 subgraph 名称，修复它
          cleanLines.push(`subgraph ${subgraphName}]`);
          continue;
        }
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
  
  console.log("Lines processed:", linesProcessed, "Lines added to cleanLines:", linesAdded, "cleanLines length:", cleanLines.length);
  console.log("inDiagram was set at line:", inDiagramSetAtLine);
  
  // 输出 cleanLines 的前 10 行用于调试
  console.log("First 10 lines in cleanLines:", cleanLines.slice(0, 10));
  
  cleanCode = cleanLines.join("\n").trim();
  console.log("After cleanLines.join, newline count:", (cleanCode.match(/\n/g) || []).length);
  console.log("After cleanLines.join, first 300 chars:\n", cleanCode.substring(0, 300));
  
  // 移除 HTML 标签
  cleanCode = cleanCode.replace(/<br\s*\/?>/gi, " ");
  cleanCode = cleanCode.replace(/<[^>]+>/g, "");
  
  // ===== 关键修复：处理节点定义跨行问题 =====
  // 错误示例：Client[WebClient,Android\niOS] 或 Client[WebClient,Android\n...
  // 这会导致 "Expecting 'SPACE'...got 'NEWLINE'" 错误
  
  // 第一步：合并被截断的节点定义行
  const lines = cleanCode.split("\n");
  const mergedLines: string[] = [];
  let i = 0;
  
  while (i < lines.length) {
    let currentLine = lines[i];
    const trimmed = currentLine.trim();
    
    // 检测是否是未闭合的节点定义
    // 模式：NodeID[... 中括号未闭合
    const nodeDefMatch = trimmed.match(/^(\w+)\s*\[([^\]]*)$/);
    
    if (nodeDefMatch && !trimmed.endsWith("]")) {
      // 这是一个未闭合的节点定义，尝试合并后续行
      let mergedContent = nodeDefMatch[2]; // 中括号内的内容
      let foundClose = false;
      let j = i + 1;
      
      while (j < lines.length && !foundClose) {
        const nextLine = lines[j].trim();
        // 如果下一行包含闭合括号
        if (nextLine.includes("]")) {
          const closeIndex = nextLine.indexOf("]");
          mergedContent += nextLine.substring(0, closeIndex);
          // 生成修复后的行
          currentLine = `${nodeDefMatch[1]}[${mergedContent}]`;
          // 如果闭合括号后面还有内容，作为新行添加
          const remaining = nextLine.substring(closeIndex + 1).trim();
          if (remaining) {
            // 处理闭合括号后的内容
          }
          foundClose = true;
          i = j; // 跳过已合并的行
        } else {
          // 继续合并内容
          mergedContent += nextLine;
          j++;
        }
      }
      
      // 如果没找到闭合括号，自动修复
      if (!foundClose) {
        // 只保留第一个逗号前的内容（或者全部内容如果没有逗号）
        const firstComma = mergedContent.indexOf(",");
        if (firstComma > -1) {
          mergedContent = mergedContent.substring(0, firstComma);
        }
        currentLine = `${nodeDefMatch[1]}[${mergedContent}]`;
      }
    }
    
    mergedLines.push(currentLine);
    i++;
  }
  
  cleanCode = mergedLines.join("\n");
  
  // 第二步：修复节点文本中的特殊字符和未闭合括号
  cleanCode = cleanCode.split("\n").map(line => {
    const trimmed = line.trim();
    
    // 跳过空行和注释
    if (!trimmed || trimmed.startsWith("%") || trimmed.startsWith("%%")) {
      return line;
    }
    
    // 跳过图表类型声明
    if (DIAGRAM_KEYWORDS.some(kw => trimmed.toLowerCase().startsWith(kw.toLowerCase()))) {
      return line;
    }
    
    // 检查 classDef 语句是否完整
    // 正确语法: classDef name fill:#xxx,stroke:#xxx,stroke-width:2px
    // 错误语法: classDef name (没有样式定义)
    if (trimmed.startsWith("classDef ")) {
      // 提取 classDef 后面的内容
      const classDefContent = trimmed.substring(9).trim();
      
      // 如果classDef后面没有任何内容，移除该行
      if (!classDefContent) {
        return "";
      }
      
      // 提取类名（第一个单词）
      const parts = classDefContent.split(/\s+/);
      const className = parts[0];
      const styleDef = parts.slice(1).join(" ");
      
      // 如果没有样式定义，移除该行
      if (!styleDef || !styleDef.includes(":")) {
        return "";
      }
      
      // 检查是否有有效的样式属性
      const hasValidStyle = /\b(fill|stroke|color|font-weight|font-style|stroke-width|stroke-dasharray|background|border|opacity)\s*:/.test(styleDef);
      
      if (!hasValidStyle) {
        return "";
      }
      
      return line;
    }
    
    // 检查 class 语句是否完整
    // 正确语法: class nodeId className
    if (trimmed.startsWith("class ")) {
      const classContent = trimmed.substring(6).trim();
      // 必须有节点ID和类名
      const parts = classContent.split(/\s+/);
      if (parts.length < 2) {
        return ""; // 不完整的 class 语句
      }
      return line;
    }
    
    // 处理节点定义：确保中括号配对
    const nodeMatches = [...trimmed.matchAll(/(\w+)\s*\[([^\]]*)\]/g)];
    
    // 检查未闭合的节点定义
    const openBracketCount = (trimmed.match(/\[/g) || []).length;
    const closeBracketCount = (trimmed.match(/\]/g) || []).length;
    
    if (openBracketCount > closeBracketCount) {
      // 有未闭合的中括号
      // 策略：截取到第一个逗号（如果有），然后闭合
      let fixed = line;
      const diff = openBracketCount - closeBracketCount;
      
      // 找到未闭合的 [ 位置
      for (let d = 0; d < diff; d++) {
        const lastOpenIndex = fixed.lastIndexOf("[");
        if (lastOpenIndex > -1) {
          const contentAfterOpen = fixed.substring(lastOpenIndex + 1).trim();
          // 找到第一个逗号的位置
          const commaIndex = contentAfterOpen.indexOf(",");
          if (commaIndex > -1) {
            // 截取到逗号前，然后闭合
            fixed = fixed.substring(0, lastOpenIndex + 1 + commaIndex) + "]" + contentAfterOpen.substring(commaIndex + 1);
          } else {
            // 没有逗号，直接闭合
            fixed = fixed + "]";
          }
        }
      }
      return fixed;
    }
    
    return line;
  }).join("\n");
  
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
  
  // === ER 图专用修复 ===
  if (cleanCode.toLowerCase().includes("erdiagram")) {
    console.log("Applying ER diagram code fixes...");
    
    // 修复1: 移除实体定义块闭合后的数字（如 "}1" -> "}"）
    cleanCode = cleanCode.replace(/\}\s*\d+\s*(\w+\s*\{)/g, '} $1');
    
    // 修复2: 移除实体名称前的数字（如 "1ORDER_ITEM {" -> "ORDER_ITEM {"）
    cleanCode = cleanCode.replace(/(\})\s*\d+(\w+\s*\{)/g, '$1 $2');
    
    // 修复3: 确保 } 和下一个实体之间只有一个空格
    cleanCode = cleanCode.replace(/\}\s{2,}(\w+\s*\{)/g, '} $1');
    
    // 修复4: 移除无效的约束符号（如 UK1, PK1, FK1 等）
    cleanCode = cleanCode.replace(/\b(PK|FK|UK)\d+\b/gi, (match, constraint) => {
      return constraint.toUpperCase();
    });
    
    // 修复5: 移除行尾的孤立数字
    cleanCode = cleanCode.replace(/(\})\s*\d+\s*$/gm, '$1');
    
    // 修复6: 移除所有行首的数字（LLM 可能输出编号列表）
    // 例如: "1  string id PK" -> "string id PK"
    cleanCode = cleanCode.replace(/^(\s*)\d+\s+/gm, '$1');
    
    // 修复7: 移除字段类型后面紧跟的数字
    // 例如: "string 1name" -> "string name"
    // 例如: "int 2age" -> "int age"
    cleanCode = cleanCode.replace(/\b(string|int|decimal|datetime|boolean|text)\s+\d+(\w)/gi, '$1 $2');
    
    // 修复8: 清理字段定义行
    const lines = cleanCode.split('\n');
    const fixedLines = lines.map(line => {
      const trimmed = line.trim();
      
      // 检查是否在实体定义块内（字段定义行）
      // 格式: fieldName type [constraint] 或 type fieldName [constraint]
      if (/^\s*(string|int|decimal|datetime|boolean|text)\s+/.test(trimmed) || 
          /^\s*\w+\s+(string|int|decimal|datetime|boolean|text)\s+/.test(trimmed)) {
        let fixed = line;
        
        // 移除约束符号后的数字
        fixed = fixed.replace(/(PK|FK|UK)(\d+)/gi, '$1');
        
        // 移除字段类型后面多余的数字（不是约束符号）
        // 例如: "int id 123" -> "int id"
        fixed = fixed.replace(/\b(string|int|decimal|datetime|boolean|text)\s+(\w+)\s+\d+(?!\s*(?:PK|FK|UK))/gi, '$1 $2');
        
        // 移除字段名前面的数字
        // 例如: "string 1name" -> "string name"
        fixed = fixed.replace(/\b(string|int|decimal|datetime|boolean|text)\s+\d+(\w)/gi, '$1 $2');
        
        return fixed;
      }
      
      return line;
    });
    cleanCode = fixedLines.join('\n');
    
    // 修复9: 移除实体名前的编号（如 "1ORDER_ITEM {" -> "ORDER_ITEM {"）
    cleanCode = cleanCode.replace(/^(\s*)\d+(\w+\s*\{)/gm, '$1$2');
    
    // 修复10: 移除关系行中的编号
    // 例如: "1 USER ||--o{ ORDER : places" -> "USER ||--o{ ORDER : places"
    cleanCode = cleanCode.replace(/^(\s*)\d+\s+(\w+\s+\|)/gm, '$1$2');
    
    // 修复11: 移除字段定义行末尾的孤立数字
    // 例如: "string name        decimal 1" -> "string name decimal"
    // Mermaid 期望字段格式: type name [constraint]，数字会导致解析错误
    cleanCode = cleanCode.replace(/^(\s*(?:string|int|decimal|datetime|boolean|text)\s+\w+\s*(?:PK|FK|UK)?)\s+\d+\s*$/gim, '$1');
    
    // 修复12: 移除字段类型和字段名之间的数字
    // 例如: "string 1name" -> "string name"
    cleanCode = cleanCode.replace(/\b(string|int|decimal|datetime|boolean|text)\s+\d+(\w)/gi, '$1 $2');
    
    // 修复13: 移除字段名后面、约束符号前面的数字
    // 例如: "id 1 PK" -> "id PK"
    cleanCode = cleanCode.replace(/\b(\w+)\s+\d+\s+(PK|FK|UK)\b/gi, '$1 $2');
    
    // 修复14: 清理多余空格后的数字
    // 例如: "name        decimal 1" -> "name decimal"
    cleanCode = cleanCode.replace(/(\w+)\s+\d+\s*$/gm, '$1');
    
    console.log("ER diagram code fixes applied");
  }
  
  // 修复节点文本中的特殊字符（非 ER 图）
  // 注意：不要替换英文括号，因为 Mermaid 需要它们来表示特殊形状
  // 圆柱形: [(...)] 圆形: ((...)) 菱形: {...} 六边形: {{...}}
  if (!cleanCode.toLowerCase().includes("erdiagram")) {
    cleanCode = cleanCode.replace(/\[([^\]]*)\]/g, (match, content) => {
      let fixed = content;
      // 只移除尖括号（可能导致 HTML 解析问题）
      // 注意：保留斜杠，因为 IP 地址 CIDR 表示法需要它（如 10.0.0.0/16）
      fixed = fixed.replace(/[<>]/g, "");
      // 保留管道符，但如果有多个可以用空格分隔
      fixed = fixed.replace(/\|+/g, " ");
      // 移除反斜杠（可能导致转义问题），但保留正斜杠（用于 IP CIDR、日期等）
      fixed = fixed.replace(/\\/g, "");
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
  
  console.log("=== sanitizeMermaidCode END ===");
  console.log("Final code length:", cleanCode.length);
  console.log("Final newline count:", (cleanCode.match(/\n/g) || []).length);
  console.log("Final code line count:", cleanCode.split('\n').length);
  console.log("Final code (showing newlines as ⏎):");
  console.log(cleanCode.substring(0, 1000).replace(/\n/g, '⏎\n'));
  console.log("===================");
  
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
  const [scale, setScale] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const renderTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastRenderedCodeRef = useRef<string>("");
  const isInitializedRef = useRef(false);

  // 缩放控制
  // 最大缩放12 (1200%)，适用于类图等复杂大图
  const handleZoomIn = () => setScale(prev => Math.min(prev + 0.5, 12));
  const handleZoomOut = () => setScale(prev => Math.max(prev - 0.5, 0.3));
  const handleResetZoom = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  // 拖拽控制
  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale > 1) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && scale > 1) {
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // 滚轮缩放 - 使用 CSS touch-action 而非 preventDefault 避免被动事件监听器问题
  const handleWheel = (e: React.WheelEvent) => {
    // 不需要 preventDefault，CSS touch-action 已处理
    const delta = e.deltaY > 0 ? -0.3 : 0.3;
    setScale(prev => Math.max(0.3, Math.min(12, prev + delta)));
  };

  // 初始化 mermaid
  useEffect(() => {
    if (isInitializedRef.current) return;
    isInitializedRef.current = true;
    
    mermaid.initialize({
      startOnLoad: false,
      theme: "base",
      themeVariables: {
        // 主色调 - 节点使用深色背景，确保与浅色文字对比度
        primaryColor: "#1e293b",
        primaryTextColor: "#e2e8f0",
        primaryBorderColor: "#8b5cf6",
        lineColor: "#64748b",
        secondaryColor: "#334155",
        // tertiaryColor 用于关系标签背景
        tertiaryColor: "#1e293b",
        background: "#0a0a0f",
        mainBkg: "#1e293b",
        nodeBorder: "#8b5cf6",
        clusterBkg: "#0f172a",
        clusterBorder: "#475569",
        titleColor: "#e2e8f0",
        edgeLabelBackground: "#1e293b",
        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        fontSize: "14px",
        nodeTextColor: "#e2e8f0",
        textColor: "#e2e8f0",
        // ER 图专用变量
        erFillColor: "#1e293b",
        erStrokeColor: "#8b5cf6",
        erTextColor: "#e2e8f0",
        erEntityBoxColor: "#1e293b",
        erEntityBoxStroke: "#8b5cf6",
        erAttributeBoxColor: "#334155",
        erRelationshipLineColor: "#8b5cf6",
        erRelationshipLabelColor: "#e2e8f0",
        // 关系标签颜色 - 关键配置
        relationLabelColor: "#e2e8f0",
        relationLabelBackground: "#1e293b",
        relationColor: "#8b5cf6",
        actorTextColor: "#e2e8f0",
        labelBackground: "#1e293b",
      },
      flowchart: {
        useMaxWidth: false,
        htmlLabels: true,
        curve: "basis",
        padding: 20,
        nodeSpacing: 50,
        rankSpacing: 50,
        subGraphTitleMargin: {
          top: 10,
          bottom: 10,
        },
      },
      sequence: {
        useMaxWidth: false,
        diagramMarginX: 10,
        diagramMarginY: 10,
        actorMargin: 50,
        width: 150,
        height: 65,
      },
      class: {
        useMaxWidth: false,
      },
      er: {
        useMaxWidth: false,
        minEntityWidth: 100,
        minEntityHeight: 75,
        entityPadding: 15,
        stroke: "#8b5cf6",
        fill: "#1e293b",
        fontSize: 14,
      },
      securityLevel: "loose",
      logLevel: "error",
    });
  }, []);

  // 渲染后修复浅色背景节点的文字颜色
  useEffect(() => {
    if (!svgContent || !containerRef.current) return;
    
    // 使用 setTimeout 确保 DOM 已更新
    setTimeout(() => {
      const container = containerRef.current;
      if (!container) {
        console.log('Container ref is null');
        return;
      }
      
      console.log('Applying DOM-based text color fix...');
      
      // 查找所有节点组（多种选择器确保覆盖所有情况）
      // 1. 带有 flowchart-xxx id 的 g 元素
      // 2. 带有 node class 的 g 元素
      // 3. .nodes 容器内直接子 g 元素
      let nodeGroups = container.querySelectorAll('g[id^="flowchart"], g.node, g[class*="node"]');
      
      // 如果没找到，尝试找 .nodes 容器内的节点
      if (nodeGroups.length === 0) {
        const nodesContainer = container.querySelector('.nodes, g.nodes');
        if (nodesContainer) {
          nodeGroups = nodesContainer.querySelectorAll(':scope > g');
          console.log(`Found ${nodeGroups.length} nodes in .nodes container`);
        }
      }
      
      // 如果还是没找到，尝试找所有包含 rect 的 g 元素
      if (nodeGroups.length === 0) {
        const allG = container.querySelectorAll('g');
        const nodesWithRect: Element[] = [];
        allG.forEach(g => {
          const rect = g.querySelector(':scope > rect');
          if (rect && rect.getAttribute('fill')) {
            nodesWithRect.push(g);
          }
        });
        // 直接遍历数组，不需要转换类型
        nodesWithRect.forEach((nodeGroup) => {
          const rect = nodeGroup.querySelector('rect');
          if (!rect) return;
          
          const fill = rect.getAttribute('fill');
          if (!fill) return;
          
          const isLightBg = isLightColorHex(fill);
          
          if (isLightBg) {
            nodeGroup.querySelectorAll('text').forEach((text) => {
              text.setAttribute('fill', '#1e293b');
            });
            nodeGroup.querySelectorAll('foreignObject span, foreignObject div, foreignObject p').forEach((el) => {
              const currentStyle = el.getAttribute('style') || '';
              const newStyle = currentStyle.replace(/color:\s*[^;]+;?/gi, '') + ' color: #1e293b;';
              el.setAttribute('style', newStyle);
            });
          } else {
            nodeGroup.querySelectorAll('text').forEach((text) => {
              text.setAttribute('fill', '#e2e8f0');
            });
            nodeGroup.querySelectorAll('foreignObject span, foreignObject div, foreignObject p').forEach((el) => {
              const currentStyle = el.getAttribute('style') || '';
              const newStyle = currentStyle.replace(/color:\s*[^;]+;?/gi, '') + ' color: #e2e8f0;';
              el.setAttribute('style', newStyle);
            });
          }
        });
        console.log(`Found ${nodesWithRect.length} g elements with direct rect child`);
        return;
      }
      
      let fixedCount = 0;
      
      nodeGroups.forEach((nodeGroup) => {
        // 在这个节点组内查找 rect 背景
        const rect = nodeGroup.querySelector('rect');
        if (!rect) return;
        
        const fill = rect.getAttribute('fill');
        if (!fill) return;
        
        // 检查是否是浅色背景
        const isLightBg = isLightColorHex(fill);
        
        if (isLightBg) {
          // 浅色背景：使用深色文字
          nodeGroup.querySelectorAll('text').forEach((text) => {
            text.setAttribute('fill', '#1e293b');
          });
          nodeGroup.querySelectorAll('foreignObject span, foreignObject div, foreignObject p').forEach((el) => {
            const currentStyle = el.getAttribute('style') || '';
            const newStyle = currentStyle.replace(/color:\s*[^;]+;?/gi, '') + ' color: #1e293b;';
            el.setAttribute('style', newStyle);
          });
          fixedCount++;
        } else {
          // 深色背景：使用浅色文字
          nodeGroup.querySelectorAll('text').forEach((text) => {
            text.setAttribute('fill', '#e2e8f0');
          });
          nodeGroup.querySelectorAll('foreignObject span, foreignObject div, foreignObject p').forEach((el) => {
            const currentStyle = el.getAttribute('style') || '';
            const newStyle = currentStyle.replace(/color:\s*[^;]+;?/gi, '') + ' color: #e2e8f0;';
            el.setAttribute('style', newStyle);
          });
        }
      });
      
      console.log(`Fixed ${fixedCount} light-background nodes out of ${nodeGroups.length} total nodes`);
    }, 300);  // 增加延迟确保 DOM 完全渲染
  }, [svgContent]);

  // 辅助函数：判断十六进制颜色是否是浅色
  const isLightColorHex = (hexColor: string): boolean => {
    const hex = hexColor.replace('#', '');
    if (hex.length !== 6 && hex.length !== 3) return false;
    
    let r: number, g: number, b: number;
    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
    } else {
      r = parseInt(hex.substr(0, 2), 16);
      g = parseInt(hex.substr(2, 2), 16);
      b = parseInt(hex.substr(4, 2), 16);
    }
    
    // 计算亮度
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5;
  };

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
      // 代码还在生成中，设置加载状态但不清空已有内容
      // 这样可以避免在流式生成过程中闪烁
      setIsLoading(true);
      setError(null);
      // 不要清空 svgContent，保留之前的渲染结果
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
      let cleanCode = sanitizeMermaidCode(code);

      if (!cleanCode) {
        setSvgContent("");
        setIsLoading(false);
        return;
      }

      // 输出清理后的代码用于调试 - 显式显示换行符
      console.log("=== renderDiagram: Code to render ===");
      console.log("Length:", cleanCode.length);
      console.log("Newline count:", (cleanCode.match(/\n/g) || []).length);
      console.log("First 500 chars with visible newlines:\n", 
        cleanCode.substring(0, 500).replace(/\n/g, '⏎\n'));
      console.log("=====================================");

      // 尝试渲染
      let svg: string;
      let renderAttempts = 0;
      const maxAttempts = 4;
      let lastError: Error | null = null;
      
      while (renderAttempts < maxAttempts) {
        try {
          const uniqueId = `mermaid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          const result = await mermaid.render(uniqueId, cleanCode);
          svg = result.svg;
          console.log("Render successful on attempt", renderAttempts + 1);
          break; // 成功，退出循环
        } catch (renderError) {
          lastError = renderError instanceof Error ? renderError : new Error(String(renderError));
          renderAttempts++;
          console.warn(`Render attempt ${renderAttempts} failed:`, lastError.message);
          
          if (renderAttempts >= maxAttempts) {
            console.error("All render attempts failed. Final code:", cleanCode);
            throw lastError;
          }
          
          // 根据尝试次数应用不同的清理策略
          cleanCode = applyAggressiveCleanup(cleanCode, renderAttempts);
        }
      }

      lastRenderedCodeRef.current = code;

      let processedSvg = svg!;
      
      // 检测 SVG 中是否包含错误信息 - 在修改前先检查
      console.log("SVG length:", processedSvg.length);
      
      // 检查是否有实际的错误文本元素，而不只是 CSS 类定义
      // 真正的错误会有 <text> 或 <g> 元素包含错误信息
      const hasErrorText = /<text[^>]*class="[^"]*error-text[^"]*"[^>]*>[^<]+<\/text>/i.test(processedSvg);
      const hasErrorGroup = /<g[^>]*class="[^"]*error[^"]*"/i.test(processedSvg) && 
                            processedSvg.includes("Syntax error");
      
      console.log("SVG has error-text element:", hasErrorText);
      console.log("SVG has error group:", hasErrorGroup);
      
      // 如果 SVG 包含错误，提取并显示错误详情
      if (hasErrorText || hasErrorGroup) {
        console.log("Real error detected in SVG, extracting error info...");
        
        // 提取错误信息 - 尝试多种模式
        const errorMatch = processedSvg.match(/<text[^>]*class="[^"]*error-text[^"]*"[^>]*>([^<]+)<\/text>/i);
        if (errorMatch) {
          console.log("Extracted error text:", errorMatch[1]);
          throw new Error(errorMatch[1]);
        }
        
        // 尝试提取所有 text 元素中的错误信息
        const allErrorTexts = processedSvg.match(/<text[^>]*class="[^"]*error[^"]*"[^>]*>([^<]+)<\/text>/gi);
        if (allErrorTexts && allErrorTexts.length > 0) {
          console.log("All error texts:", allErrorTexts);
          const cleanError = allErrorTexts.map(t => t.replace(/<[^>]*>/g, '').trim()).join(' ');
          if (cleanError) {
            throw new Error(cleanError);
          }
        }
        
        // 尝试提取语法错误信息
        const syntaxErrorMatch = processedSvg.match(/Syntax error[^<]*/i);
        if (syntaxErrorMatch) {
          console.log("Syntax error found:", syntaxErrorMatch[0]);
          throw new Error(syntaxErrorMatch[0]);
        }
        
        throw new Error("图表语法错误");
      }
      
      console.log("SVG appears valid, processing...");
      
      // 调试：打印 SVG 的关键结构
      const viewBoxMatch = processedSvg.match(/viewBox="([^"]+)"/);
      const widthMatch = processedSvg.match(/width="([^"]+)"/);
      const heightMatch = processedSvg.match(/height="([^"]+)"/);
      const gTransformMatch = processedSvg.match(/<g[^>]*transform="([^"]+)"/);
      console.log("SVG viewBox:", viewBoxMatch ? viewBoxMatch[1] : "not found");
      console.log("SVG width:", widthMatch ? widthMatch[1] : "not found");
      console.log("SVG height:", heightMatch ? heightMatch[1] : "not found");
      console.log("First g transform:", gTransformMatch ? gTransformMatch[1] : "not found");
      
      // 打印 SVG 开头部分
      console.log("SVG start (500 chars):", processedSvg.substring(0, 500));
      
      // === 流程图/架构图节点文字颜色修复 ===
      // Mermaid 流程图结构: g.node > rect (背景) + g > foreignObject (HTML文字)
      // 需要根据节点的 class (client/gateway/service等) 修改 foreignObject 内文字颜色
      if (!cleanCode.toLowerCase().includes('erdiagram') && 
          (cleanCode.toLowerCase().includes('flowchart') || cleanCode.toLowerCase().includes('graph'))) {
        console.log("Applying flowchart/graph node text color fixes...");
        
        // 定义浅色背景的样式类名（这些类名对应浅色背景，需要深色文字）
        // client=#e3f2fd(浅蓝), gateway=#fff3e0(浅橙), service=#e8f5e9(浅绿)
        // database=#f3e5f5(浅紫), cache=#fff8e1(浅黄), external=#eceff1(浅灰), queue=#fce4ec(浅粉)
        const lightBgClasses = ['client', 'gateway', 'service', 'database', 'cache', 'external', 'queue'];
        
        // 因为正则匹配嵌套 g 标签比较复杂，我们使用另一种策略：
        // 直接在 SVG 中查找每个 foreignObject，然后向上找到其父节点组的 class
        
        // 更简单的方法：直接替换所有带有浅色背景类名的节点内的文字颜色
        lightBgClasses.forEach(className => {
          // 匹配包含该类名的节点组内的所有内容
          // 结构: <g class="node default className" ...> ... <foreignObject> ... </foreignObject> ... </g>
          
          // 方法1: 替换 foreignObject 内所有 style 属性中的 color
          // 找到该类节点内的 foreignObject，修改其内部元素的 color
          const pattern = new RegExp(
            `(<g[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*>[\\s\\S]*?<foreignObject[^>]*>)`,
            'gi'
          );
          
          // 在 foreignObject 开始标签后添加一个带颜色的 span 包裹
          // 或者直接修改内部的 style
        });
        
        // 最简单有效的方法：直接在 SVG 中注入 CSS 样式
        // 使用 CSS 选择器定位浅色背景节点内的文字
        const flowchartStyles = `<style>
          /* 节点基础样式 - 确保内容不溢出 */
          .node rect {
            min-width: 80px !important;
            min-height: 40px !important;
          }
          .node .label {
            width: auto !important;
            height: auto !important;
          }
          .node foreignObject {
            overflow: visible !important;
          }
          .node foreignObject > div {
            width: max-content !important;
            min-width: 60px !important;
            padding: 8px 12px !important;
            box-sizing: border-box !important;
          }
          
          /* 浅色背景节点强制深色文字 - 使用 :is() 选择器 */
          .node:is(.client, .gateway, .service, .database, .cache, .external, .queue) text {
            fill: #1e293b !important;
          }
          .node:is(.client, .gateway, .service, .database, .cache, .external, .queue) span,
          .node:is(.client, .gateway, .service, .database, .cache, .external, .queue) div,
          .node:is(.client, .gateway, .service, .database, .cache, .external, .queue) p {
            color: #1e293b !important;
          }
          
          /* 单独指定每个类名作为备选（兼容性） */
          .node.client text { fill: #1e293b !important; }
          .node.client span, .node.client div, .node.client p { color: #1e293b !important; }
          .node.gateway text { fill: #1e293b !important; }
          .node.gateway span, .node.gateway div, .node.gateway p { color: #1e293b !important; }
          .node.service text { fill: #1e293b !important; }
          .node.service span, .node.service div, .node.service p { color: #1e293b !important; }
          .node.database text { fill: #1e293b !important; }
          .node.database span, .node.database div, .node.database p { color: #1e293b !important; }
          .node.cache text { fill: #1e293b !important; }
          .node.cache span, .node.cache div, .node.cache p { color: #1e293b !important; }
          .node.external text { fill: #1e293b !important; }
          .node.external span, .node.external div, .node.external p { color: #1e293b !important; }
          .node.queue text { fill: #1e293b !important; }
          .node.queue span, .node.queue div, .node.queue p { color: #1e293b !important; }
          
          /* 使用 :has() 选择器处理浅色背景节点（现代浏览器支持） */
          g:has(rect[fill="#e3f2fd"]) text, g:has(rect[fill="#E3F2FD"]) text { fill: #1e293b !important; }
          g:has(rect[fill="#e3f2fd"]) span, g:has(rect[fill="#E3F2FD"]) span,
          g:has(rect[fill="#e3f2fd"]) div, g:has(rect[fill="#E3F2FD"]) div,
          g:has(rect[fill="#e3f2fd"]) p, g:has(rect[fill="#E3F2FD"]) p { color: #1e293b !important; }
          
          g:has(rect[fill="#fff3e0"]) text, g:has(rect[fill="#FFF3E0"]) text { fill: #1e293b !important; }
          g:has(rect[fill="#fff3e0"]) span, g:has(rect[fill="#FFF3E0"]) span,
          g:has(rect[fill="#fff3e0"]) div, g:has(rect[fill="#FFF3E0"]) div,
          g:has(rect[fill="#fff3e0"]) p, g:has(rect[fill="#FFF3E0"]) p { color: #1e293b !important; }
          
          g:has(rect[fill="#e8f5e9"]) text, g:has(rect[fill="#E8F5E9"]) text { fill: #1e293b !important; }
          g:has(rect[fill="#e8f5e9"]) span, g:has(rect[fill="#E8F5E9"]) span,
          g:has(rect[fill="#e8f5e9"]) div, g:has(rect[fill="#E8F5E9"]) div,
          g:has(rect[fill="#e8f5e9"]) p, g:has(rect[fill="#E8F5E9"]) p { color: #1e293b !important; }
          
          g:has(rect[fill="#f3e5f5"]) text, g:has(rect[fill="#F3E5F5"]) text { fill: #1e293b !important; }
          g:has(rect[fill="#f3e5f5"]) span, g:has(rect[fill="#F3E5F5"]) span,
          g:has(rect[fill="#f3e5f5"]) div, g:has(rect[fill="#F3E5F5"]) div,
          g:has(rect[fill="#f3e5f5"]) p, g:has(rect[fill="#F3E5F5"]) p { color: #1e293b !important; }
          
          g:has(rect[fill="#fff8e1"]) text, g:has(rect[fill="#FFF8E1"]) text { fill: #1e293b !important; }
          g:has(rect[fill="#fff8e1"]) span, g:has(rect[fill="#FFF8E1"]) span,
          g:has(rect[fill="#fff8e1"]) div, g:has(rect[fill="#FFF8E1"]) div,
          g:has(rect[fill="#fff8e1"]) p, g:has(rect[fill="#FFF8E1"]) p { color: #1e293b !important; }
          
          g:has(rect[fill="#eceff1"]) text, g:has(rect[fill="#ECEFF1"]) text { fill: #1e293b !important; }
          g:has(rect[fill="#eceff1"]) span, g:has(rect[fill="#ECEFF1"]) span,
          g:has(rect[fill="#eceff1"]) div, g:has(rect[fill="#ECEFF1"]) div,
          g:has(rect[fill="#eceff1"]) p, g:has(rect[fill="#ECEFF1"]) p { color: #1e293b !important; }
          
          g:has(rect[fill="#fce4ec"]) text, g:has(rect[fill="#FCE4EC"]) text { fill: #1e293b !important; }
          g:has(rect[fill="#fce4ec"]) span, g:has(rect[fill="#FCE4EC"]) span,
          g:has(rect[fill="#fce4ec"]) div, g:has(rect[fill="#FCE4EC"]) div,
          g:has(rect[fill="#fce4ec"]) p, g:has(rect[fill="#FCE4EC"]) p { color: #1e293b !important; }
          
          /* 边标签样式 */
          .edgeLabel { background-color: #1e293b !important; }
          .edgeLabel rect { fill: #1e293b !important; }
          .edgeLabel text { fill: #e2e8f0 !important; }
          
          /* 集群/子图样式 */
          .cluster rect { fill: #0f172a !important; stroke: #475569 !important; }
          .cluster text { fill: #94a3b8 !important; }
        </style>`;
        
        // 在 SVG 开头注入样式
        processedSvg = processedSvg.replace(/(<svg[^>]*>)/, '$1' + flowchartStyles);
        
        // 额外：直接修改 foreignObject 内 HTML 元素的 style 属性
        // 这是最可靠的方法，因为内联 style 优先级最高
        lightBgClasses.forEach(className => {
          // 找到该类节点内的所有 style 属性，替换 color
          const nodeWithClassPattern = new RegExp(
            `(<g[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*>)([\\s\\S]*?)(<\\/g>)`,
            'gi'
          );
          
          processedSvg = processedSvg.replace(nodeWithClassPattern, (match: string, openTag: string, content: string, closeTag: string) => {
            // 替换 content 中所有 style 属性的 color
            const fixedContent = content.replace(
              /style="([^"]*)"/gi,
              (_styleMatch: string, styleContent: string) => {
                // 如果已有 color 属性，替换它
                if (/color:/i.test(styleContent)) {
                  return `style="${styleContent.replace(/color:\s*[^;]+;?/gi, 'color: #1e293b;')}"`;
                }
                // 否则添加 color 属性
                return `style="${styleContent} color: #1e293b;"`;
              }
            );
            return openTag + fixedContent + closeTag;
          });
        });
        
        // 同时修改 text 元素的 fill 属性
        lightBgClasses.forEach(className => {
          const nodeWithClassPattern = new RegExp(
            `(<g[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*>)([\\s\\S]*?)(<\\/g>)`,
            'gi'
          );
          
          processedSvg = processedSvg.replace(nodeWithClassPattern, (match: string, openTag: string, content: string, closeTag: string) => {
            // 替换 text 元素的 fill 属性
            const fixedContent = content.replace(
              /<text([^>]*)>/gi,
              (_textMatch: string, attrs: string) => {
                if (/fill=/i.test(attrs)) {
                  return `<text${attrs.replace(/fill="[^"]*"/gi, 'fill="#1e293b"')}>`;
                }
                return `<text${attrs} fill="#1e293b">`;
              }
            );
            return openTag + fixedContent + closeTag;
          });
        });
        
        // === 基于背景颜色检测的修复（处理没有特定 class 的节点）===
        // 辅助函数：判断颜色是否是浅色
        const isLightColor = (hexColor: string): boolean => {
          // 解析十六进制颜色
          const hex = hexColor.replace('#', '');
          if (hex.length !== 6) return false;
          
          const r = parseInt(hex.substr(0, 2), 16);
          const g = parseInt(hex.substr(2, 2), 16);
          const b = parseInt(hex.substr(4, 2), 16);
          
          // 计算亮度 (相对亮度公式)
          const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          
          // 亮度 > 0.5 认为是浅色
          return luminance > 0.5;
        };
        
        // 检查节点的 rect 元素的 fill 属性，如果是浅色背景则修改文字颜色
        const lightBgColors = [
          '#e3f2fd', // client 浅蓝
          '#fff3e0', // gateway 浅橙
          '#e8f5e9', // service 浅绿
          '#f3e5f5', // database 浅紫
          '#fff8e1', // cache 浅黄
          '#eceff1', // external 浅灰
          '#fce4ec', // queue 浅粉
          '#e1f5fe', // 浅蓝变体
          '#f1f8e9', // 浅绿变体
          '#fffde7', // 浅黄变体
          '#fce4ec', // 浅粉变体
          '#f3e5f5', // 浅紫变体
        ];
        
        // 方法1：匹配节点组 - 更宽松的匹配，处理不同嵌套层级
        // 直接查找所有 <g class="...node..."> 开始到对应 </g> 的内容
        // 使用更简单的方法：找到所有 rect，检查背景色，然后修改整个 SVG
        
        // 方法2：直接遍历所有 rect 元素，检查背景色，然后替换
        // 这是最可靠的方法
        const rectPattern = /<rect([^>]*)>/gi;
        const rectsToFix: { fullMatch: string; attrs: string }[] = [];
        
        // 找出所有浅色背景的 rect
        let rectMatch;
        while ((rectMatch = rectPattern.exec(processedSvg)) !== null) {
          const attrs = rectMatch[1];
          const fillMatch = attrs.match(/fill="([^"]*)"/i);
          if (fillMatch) {
            const fillColor = fillMatch[1].toLowerCase();
            const isLightBg = lightBgColors.some(color => fillColor === color.toLowerCase()) ||
              (fillColor.startsWith('#') && isLightColor(fillColor));
            
            if (isLightBg) {
              rectsToFix.push({ fullMatch: rectMatch[0], attrs: attrs });
            }
          }
        }
        
        console.log(`Found ${rectsToFix.length} light-background rects to fix`);
        
        // 对于每个浅色背景 rect，找到包含它的节点组并修改文字颜色
        rectsToFix.forEach(({ fullMatch, attrs }) => {
          // 找到这个 rect 所属的节点组
          // 通过 rect 的 id 或位置来确定
          const rectIdMatch = attrs.match(/id="([^"]*)"/i);
          if (rectIdMatch) {
            const rectId = rectIdMatch[1];
            console.log(`Processing rect with id: ${rectId}`);
          }
        });
        
        // 更直接的方法：直接替换所有浅色背景 rect 所属节点组的文字颜色
        // 使用 DOM 解析的方式（通过正则模拟）
        // 找到包含浅色背景 rect 的最小 g 节点组
        const nodePattern = /<g[^>]*class="[^"]*node[^"]*"[^>]*>([\s\S]*?)<\/g>\s*(?:<\/g>)?/gi;
        
        processedSvg = processedSvg.replace(nodePattern, (match: string) => {
          // 检查这个节点组是否包含浅色背景的 rect
          const rectFillMatch = match.match(/<rect[^>]*fill="([^"]*)"/i);
          if (rectFillMatch) {
            const fillColor = rectFillMatch[1].toLowerCase();
            const isLightBg = lightBgColors.some(color => fillColor === color.toLowerCase()) ||
              (fillColor.startsWith('#') && isLightColor(fillColor));
            
            if (isLightBg) {
              console.log(`Fixing light-background node with fill: ${fillColor}`);
              // 修改 foreignObject 内 HTML 元素的 style 属性
              let fixedMatch = match.replace(
                /style="([^"]*)"/gi,
                (_styleMatch: string, styleContent: string) => {
                  if (/color:/i.test(styleContent)) {
                    return `style="${styleContent.replace(/color:\s*[^;]+;?/gi, 'color: #1e293b;')}"`;
                  }
                  return `style="${styleContent} color: #1e293b;"`;
                }
              );
              // 修改 text 元素的 fill 属性
              fixedMatch = fixedMatch.replace(
                /<text([^>]*)>/gi,
                (_textMatch: string, textAttrs: string) => {
                  if (/fill=/i.test(textAttrs)) {
                    return `<text${textAttrs.replace(/fill="[^"]*"/gi, 'fill="#1e293b"')}>`;
                  }
                  return `<text${textAttrs} fill="#1e293b">`;
                }
              );
              return fixedMatch;
            }
          }
          return match;
        });
        
        // 方法3：处理没有 class="node" 但有浅色背景的 g 元素
        // 匹配带有 id="flowchart-xxx" 的 g 元素
        const flowchartNodePattern = /<g[^>]*id="flowchart-[^"]*"[^>]*>([\s\S]*?)<\/g>/gi;
        
        processedSvg = processedSvg.replace(flowchartNodePattern, (match: string) => {
          // 检查是否包含浅色背景的 rect
          const rectFillMatch = match.match(/<rect[^>]*fill="([^"]*)"/i);
          if (rectFillMatch) {
            const fillColor = rectFillMatch[1].toLowerCase();
            const isLightBg = lightBgColors.some(color => fillColor === color.toLowerCase()) ||
              (fillColor.startsWith('#') && isLightColor(fillColor));
            
            if (isLightBg) {
              console.log(`Fixing flowchart node with id and fill: ${fillColor}`);
              let fixedMatch = match.replace(
                /style="([^"]*)"/gi,
                (_styleMatch: string, styleContent: string) => {
                  if (/color:/i.test(styleContent)) {
                    return `style="${styleContent.replace(/color:\s*[^;]+;?/gi, 'color: #1e293b;')}"`;
                  }
                  return `style="${styleContent} color: #1e293b;"`;
                }
              );
              fixedMatch = fixedMatch.replace(
                /<text([^>]*)>/gi,
                (_textMatch: string, textAttrs: string) => {
                  if (/fill=/i.test(textAttrs)) {
                    return `<text${textAttrs.replace(/fill="[^"]*"/gi, 'fill="#1e293b"')}>`;
                  }
                  return `<text${textAttrs} fill="#1e293b">`;
                }
              );
              return fixedMatch;
            }
          }
          return match;
        });
        
        console.log("Flowchart/graph node text color fixes applied");
      }
      
      // === ER 图专用样式修复 ===
      // Mermaid ER 图使用内联 fill 属性，CSS 无法覆盖
      // 必须直接替换属性值
      if (cleanCode.toLowerCase().includes('erdiagram')) {
        console.log("Applying ER diagram aggressive color fixes...");
        
        // 调试：打印完整的 SVG（前 2000 字符）
        console.log("=== ER Diagram SVG (first 2000 chars) ===");
        console.log(processedSvg.substring(0, 2000));
        
        // 调试：打印所有 text 元素
        const allTextElements = processedSvg.match(/<text[^>]*>[\s\S]*?<\/text>/gi);
        console.log("=== ER Diagram Text Elements ===");
        if (allTextElements) {
          allTextElements.forEach((t, i) => {
            const content = t.replace(/<[^>]*>/g, '').trim();
            const classMatch = t.match(/class="([^"]*)"/);
            const fillMatch = t.match(/fill="([^"]*)"/);
            const xMatch = t.match(/x="([^"]*)"/);
            const yMatch = t.match(/y="([^"]*)"/);
            console.log(`  Text ${i}: "${content}" class="${classMatch ? classMatch[1] : 'none'}" fill="${fillMatch ? fillMatch[1] : 'none'}" x="${xMatch ? xMatch[1] : 'none'}" y="${yMatch ? yMatch[1] : 'none'}"`);
          });
        }
        
        // 调试：检查 edgeLabel 相关元素（Mermaid 的边标签 class）
        const edgeLabelMatch = processedSvg.match(/class="[^"]*edgeLabel[^"]*"/gi);
        console.log("=== Elements with 'edgeLabel' class ===");
        console.log(edgeLabelMatch ? edgeLabelMatch : "None found");
        
        // 调试：检查所有 g 元素及其 class
        const allGElements = processedSvg.match(/<g[^>]*class="[^"]*"[^>]*>/gi);
        console.log("=== All g elements with class ===");
        if (allGElements) {
          allGElements.slice(0, 20).forEach((g, i) => {
            console.log(`  g ${i}: ${g}`);
          });
        }
        
        // 调试：检查是否有 label 相关元素
        const labelMatch = processedSvg.match(/class="[^"]*label[^"]*"/gi);
        console.log("=== Elements with 'label' in class ===");
        console.log(labelMatch ? labelMatch.slice(0, 10) : "None found");
        
        // 调试：检查边标签内的具体内容
        const edgeLabelContent = processedSvg.match(/<g[^>]*class="[^"]*edgeLabel[^"]*"[^>]*>[\s\S]*?<\/g>/gi);
        console.log("=== Full edgeLabel g elements ===");
        if (edgeLabelContent) {
          edgeLabelContent.slice(0, 5).forEach((el, i) => {
            console.log(`EdgeLabel ${i}:`, el.substring(0, 500));
          });
        } else {
          console.log("No edgeLabel g elements found");
        }
        
        // 调试：检查 relationshipLabelBox（ER 图专用）
        const relationshipLabelBoxMatch = processedSvg.match(/class="[^"]*relationshipLabelBox[^"]*"/gi);
        console.log("=== Elements with 'relationshipLabelBox' class ===");
        console.log(relationshipLabelBoxMatch ? relationshipLabelBoxMatch : "None found");
        
        // 调试：检查所有 foreignObject 元素（HTML 标签）
        const foreignObjectMatch = processedSvg.match(/<foreignObject[^>]*>[\s\S]*?<\/foreignObject>/gi);
        console.log("=== foreignObject elements (HTML labels) ===");
        console.log(foreignObjectMatch ? `Found ${foreignObjectMatch.length} foreignObject elements` : "None found");
        if (foreignObjectMatch && foreignObjectMatch.length > 0) {
          foreignObjectMatch.slice(0, 3).forEach((fo, i) => {
            console.log(`ForeignObject ${i}:`, fo.substring(0, 500));
          });
        }
        
        // 调试：检查 relation 相关元素
        const relationMatch = processedSvg.match(/class="[^"]*relation[^"]*"/gi);
        console.log("=== Elements with 'relation' in class ===");
        console.log(relationMatch ? relationMatch : "None found");
        
        // 调试：打印所有 class 属性
        const allClasses = processedSvg.match(/class="[^"]*"/gi);
        console.log("=== All unique class values ===");
        if (allClasses) {
          const uniqueClasses = [...new Set(allClasses)];
          uniqueClasses.slice(0, 30).forEach((c, i) => {
            console.log(`  ${i}: ${c}`);
          });
        }
        
        // 1. 所有 rect 背景：统一为深色
        // 替换所有 rect 的 fill 属性（实体框、属性框等）
        processedSvg = processedSvg.replace(/<rect([^>]*)fill="[^"]*"([^>]*)>/gi, (match, before, after) => {
          return `<rect${before}fill="#1e293b"${after}>`;
        });
        
        // 2. 属性框背景（交替行）：统一为稍浅的深色
        // Mermaid ER 图的属性框可能有 class="attributeBoxEven" 或 "attributeBoxOdd"
        processedSvg = processedSvg.replace(/<rect([^>]*)class="[^"]*attributeBox[^"]*"([^>]*)>/gi, (match, before, after) => {
          // 替换 fill 为深灰色
          return match.replace(/fill="[^"]*"/gi, 'fill="#334155"');
        });
        
        // 3. 所有文字：强制浅色
        processedSvg = processedSvg.replace(/<text([^>]*)fill="[^"]*"([^>]*)>/gi, (match, before, after) => {
          return `<text${before}fill="#e2e8f0"${after}>`;
        });
        // 也处理没有 fill 属性的 text
        processedSvg = processedSvg.replace(/<text((?![^>]*fill=)[^>]*)>/gi, '<text$1 fill="#e2e8f0">');
        
        // 4. 所有 rect 边框：紫色
        processedSvg = processedSvg.replace(/<rect([^>]*)stroke="[^"]*"([^>]*)>/gi, (match, before, after) => {
          return `<rect${before}stroke="#8b5cf6"${after}>`;
        });
        // 没有 stroke 的 rect 添加 stroke
        processedSvg = processedSvg.replace(/<rect((?![^>]*stroke=)[^>]*)>/gi, '<rect$1 stroke="#8b5cf6">');
        
        // 5. 连接线 path：紫色边框，无填充
        processedSvg = processedSvg.replace(/<path([^>]*)stroke="[^"]*"([^>]*)>/gi, (match, before, after) => {
          return `<path${before}stroke="#8b5cf6"${after}>`;
        });
        processedSvg = processedSvg.replace(/<path([^>]*)fill="[^"]*"([^>]*)>/gi, (match, before, after) => {
          // 保持路径填充为 none，避免填充问题
          if (match.includes('fill="none"')) return match;
          return `<path${before}fill="none"${after}>`;
        });
        
        // 6. 圆点（关系端点）
        processedSvg = processedSvg.replace(/<circle([^>]*)fill="[^"]*"([^>]*)>/gi, (match, before, after) => {
          return `<circle${before}fill="#1e293b"${after}>`;
        });
        processedSvg = processedSvg.replace(/<circle([^>]*)stroke="[^"]*"([^>]*)>/gi, (match, before, after) => {
          return `<circle${before}stroke="#8b5cf6"${after}>`;
        });
        
        // 7. 注入 CSS 作为兜底（针对动态样式）
        // Mermaid ER 图的边标签使用 foreignObject + HTML，需要特殊处理
        const erStyles = `<style>
          /* 实体框样式 */
          .entity rect { fill: #1e293b !important; stroke: #8b5cf6 !important; stroke-width: 2px !important; }
          .attribute rect { fill: #334155 !important; stroke: #8b5cf6 !important; }
          
          /* SVG 文本样式 */
          text { fill: #e2e8f0 !important; }
          
          /* 连接线样式 */
          path { stroke: #8b5cf6 !important; fill: none !important; }
          circle { fill: #1e293b !important; stroke: #8b5cf6 !important; }
          
          /* 关系标签样式 - SVG 元素 */
          .relationshipLabel { fill: #e2e8f0 !important; font-size: 14px !important; }
          .relationshipLabelBox { fill: #1e293b !important; opacity: 1 !important; }
          
          /* 边标签样式 - foreignObject 内的 HTML */
          .edgeLabel { 
            background-color: #1e293b !important; 
          }
          .edgeLabel rect { 
            fill: #1e293b !important; 
            stroke: #8b5cf6 !important;
            opacity: 1 !important;
          }
          .edgeLabel text { 
            fill: #e2e8f0 !important; 
          }
          
          /* foreignObject 内部样式 - 这是关键！ */
          .edgeLabel .label { 
            background-color: #1e293b !important;
            color: #e2e8f0 !important;
          }
          .edgeLabel .label rect { 
            fill: #1e293b !important; 
          }
          .edgeLabel .label span,
          .edgeLabel .label div,
          .edgeLabel .label p {
            color: #e2e8f0 !important;
            background-color: #1e293b !important;
          }
          
          /* 通用标签样式 */
          .label { fill: #e2e8f0 !important; }
          .label text { fill: #e2e8f0 !important; }
          .label rect { fill: #1e293b !important; opacity: 1 !important; }
          .labelBkg { background-color: #1e293b !important; }
          
          /* 确保 foreignObject 可见 */
          foreignObject { overflow: visible !important; }
          foreignObject > div { 
            overflow: visible !important; 
            background-color: #1e293b !important;
          }
          foreignObject span,
          foreignObject p {
            color: #e2e8f0 !important;
            background-color: #1e293b !important;
          }
        </style>`;
        processedSvg = processedSvg.replace(/(<svg[^>]*>)/, '$1' + erStyles);
        
        console.log("ER diagram color fixes applied");
      }
      
      // 不要修改 viewBox！修改 viewBox 会破坏内部元素的定位
      // Mermaid 生成的 SVG 内部坐标是基于原始 viewBox 的
      
      setSvgContent(processedSvg);
      setError(null);
      setIsLoading(false);
    } catch (err) {
      console.error("Mermaid render error:", err);
      setIsLoading(false);
      setSvgContent(""); // 清除可能包含错误的 SVG
      
      let errorMessage = "图表语法错误";
      if (err instanceof Error) {
        // 提取更详细的错误信息
        const match = err.message.match(/Parse error on line (\d+)/);
        if (match) {
          errorMessage = `第 ${match[1]} 行语法错误`;
        } else if (err.message.includes("Syntax error")) {
          errorMessage = "图表语法错误，请检查节点定义是否完整";
        } else if (err.message.length < 100 && err.message.length > 0) {
          errorMessage = err.message;
        }
      }
      setError(errorMessage);
    }
  }, [code, animated]);
  
  // 激进清理策略
  function applyAggressiveCleanup(code: string, attempt: number): string {
    let cleanCode = code;
    
    if (attempt === 1) {
      // 第一次失败：移除节点文本中逗号后的内容
      console.log("Applying cleanup strategy 1: Remove content after comma in node text");
      cleanCode = cleanCode.split("\n").map(line => {
        return line.replace(/(\w+)\[([^\],]+),[^\]]*\]/g, '$1[$2]');
      }).join("\n");
    } else if (attempt === 2) {
      // 第二次失败：移除所有 classDef 和 class 语句
      console.log("Applying cleanup strategy 2: Remove classDef and class statements");
      cleanCode = cleanCode.split("\n").filter(line => {
        const trimmed = line.trim();
        return !trimmed.startsWith("classDef ") && !trimmed.startsWith("class ");
      }).join("\n");
      
      // 简化节点定义
      cleanCode = cleanCode.split("\n").map(line => {
        return line.replace(/(\w+)\[([^\]]+)\]/g, (match, id, text) => {
          const simplified = text.replace(/[,\(\)\{\}<>]/g, ' ').trim();
          return `${id}[${simplified}]`;
        });
      }).join("\n");
    } else if (attempt === 3) {
      // 第三次失败：最激进的清理 - 只保留基本语法
      console.log("Applying cleanup strategy 3: Most aggressive cleanup");
      
      const lines = cleanCode.split("\n");
      const cleanedLines: string[] = [];
      let inDiagram = false;
      
      for (const line of lines) {
        const trimmed = line.trim();
        
        // 保留图表类型声明
        if (/^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram|erDiagram|mindmap|gantt|journey)/i.test(trimmed)) {
          inDiagram = true;
          cleanedLines.push(trimmed);
          continue;
        }
        
        if (!inDiagram) continue;
        
        // 跳过所有样式定义
        if (trimmed.startsWith("classDef") || trimmed.startsWith("class ")) continue;
        
        // 跳过 subgraph 但保留 end
        if (trimmed.startsWith("subgraph ")) {
          // 提取 subgraph 名称
          const name = trimmed.substring(9).trim();
          if (name && !name.includes("[")) {
            cleanedLines.push(`subgraph ${name}`);
          }
          continue;
        }
        
        if (trimmed === "end") {
          cleanedLines.push("end");
          continue;
        }
        
        // 简化节点定义 - 保留斜杠（用于 IP CIDR 等）
        const simplifiedLine = line
          // 移除节点文本中的特殊字符，但保留斜杠
          .replace(/(\w+)\[([^\]]+)\]/g, (match, id, text) => {
            // 保留斜杠、字母、数字、中文、空格、连字符、下划线、点
            const clean = text.replace(/[,\(\)\{\}<>\\|]/g, ' ').replace(/\s+/g, ' ').trim();
            return `${id}[${clean}]`;
          })
          // 移除连接标签中的特殊字符
          .replace(/\|([^|]+)\|/g, (match, text) => {
            const clean = text.replace(/[,\(\)\{\}<>\\|]/g, ' ').replace(/\s+/g, ' ').trim();
            return `|${clean}|`;
          });
        
        // 检查是否是有效的连接语句
        if (/^\s*\w+.*-->/i.test(simplifiedLine) || 
            /^\s*\w+\[/i.test(simplifiedLine) ||
            /^\s*\w+\(/i.test(simplifiedLine) ||
            /^\s*\w+\(/i.test(simplifiedLine) ||
            trimmed === "") {
          cleanedLines.push(simplifiedLine);
        }
      }
      
      cleanCode = cleanedLines.join("\n");
      
      // 验证并修复 subgraph/end 配对
      const subgraphCount = (cleanCode.match(/\bsubgraph\b/gi) || []).length;
      const endCount = (cleanCode.match(/\bend\b/gi) || []).length;
      if (subgraphCount > endCount) {
        for (let i = 0; i < subgraphCount - endCount; i++) {
          cleanCode += "\nend";
        }
      }
    }
    
    return cleanCode;
  }

  // 验证 subgraph/end 配对

  // 加载状态
  if (isLoading && !svgContent) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="flex flex-col items-center gap-3">
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 rounded-full border-2 border-violet-500/20"></div>
            <div className="absolute inset-0 rounded-full border-2 border-violet-500 border-t-transparent animate-spin"></div>
          </div>
          <p className="text-sm text-slate-500">正在渲染图表...</p>
        </div>
      </div>
    );
  }

  // 错误状态
  if (error && !svgContent) {
    return (
      <div className="p-6 bg-rose-500/10 border border-rose-500/20 rounded-xl">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-rose-500/20 flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div className="flex-1">
            <p className="text-rose-400 font-medium text-sm">{error}</p>
            <details className="mt-3">
              <summary className="text-xs text-slate-500 cursor-pointer hover:text-slate-400">
                查看原始代码
              </summary>
              <pre className="mt-2 p-3 bg-black/30 rounded-lg text-xs overflow-auto max-h-40 font-mono text-slate-400 border border-white/5">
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
      <div className="flex items-center justify-center min-h-[200px] text-slate-500">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-white/5 flex items-center justify-center">
            <svg className="w-6 h-6 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
    <div className={`relative w-full h-full overflow-hidden ${className}`}>
      {/* 缩放控制按钮 */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-lg p-1 border border-white/10">
        <button
          onClick={handleZoomOut}
          className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors"
          title="缩小"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
          </svg>
        </button>
        <span className="text-xs text-slate-400 min-w-[40px] text-center">
          {Math.round(scale * 100)}%
        </span>
        <button
          onClick={handleZoomIn}
          className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors"
          title="放大"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
        <button
          onClick={handleResetZoom}
          className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors"
          title="重置"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>
      
      {/* 图表容器 */}
      <div 
        ref={containerRef}
        className="mermaid-container w-full h-full flex items-center justify-center overflow-auto"
        onWheel={handleWheel}
        style={{ touchAction: 'none' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <div
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            transformOrigin: 'center center',
          }}
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
      </div>
    </div>
  );
}
