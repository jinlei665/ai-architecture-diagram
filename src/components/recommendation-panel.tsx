"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Lightbulb,
  Layers,
  GitBranch,
  Zap,
  AlertCircle,
  CheckCircle,
  ChevronRight,
  ChevronDown,
} from "lucide-react";

interface TechStack {
  name: string;
  purpose: string;
  reason: string;
}

interface ImplementationStep {
  step: number;
  title: string;
  description: string;
}

interface Alternative {
  name: string;
  pros: string;
  cons: string;
  scenario?: string;
}

interface PotentialIssue {
  issue: string;
  solution: string;
}

interface RecommendationData {
  summary: string;
  keyPoints: string[];
  techStack: TechStack[];
  implementationSteps: ImplementationStep[];
  alternatives: Alternative[];
  bestPractices: string[];
  potentialIssues?: PotentialIssue[];
}

interface RecommendationPanelProps {
  content: string;
}

export function RecommendationPanel({ content }: RecommendationPanelProps) {
  const [data, setData] = useState<RecommendationData | null>(null);
  const [expandedKeyPoints, setExpandedKeyPoints] = useState<Set<number>>(new Set());
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(new Set());
  const [expandedTechs, setExpandedTechs] = useState<Set<number>>(new Set());

  // 尝试修复和解析 JSON
  const tryParseJSON = (str: string): RecommendationData | null => {
    // 1. 提取 JSON 部分
    const jsonMatch = str.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    
    let jsonStr = jsonMatch[0];
    
    // 2. 基本修复
    // 修复数组末尾多余的逗号
    jsonStr = jsonStr.replace(/,\s*\]/g, "]");
    jsonStr = jsonStr.replace(/,\s*\}/g, "}");
    
    // 3. 修复字符串中的换行符
    // 替换字符串值中的换行符为空格
    jsonStr = jsonStr.replace(/"([^"\\]*(\\.[^"\\]*)*)"\s*:/g, (match, p1) => {
      return `"${p1.replace(/[\r\n]+/g, ' ')}":`;
    });
    
    // 4. 修复数组中字符串的换行
    jsonStr = jsonStr.replace(/:\s*\[([^\]]*)\]/g, (match, p1) => {
      // 修复数组内容中的换行
      const fixedArray = p1.replace(/[\r\n]+/g, ' ');
      return `: [${fixedArray}]`;
    });
    
    // 5. 尝试解析
    try {
      return JSON.parse(jsonStr);
    } catch {
      // 6. 更激进的修复：尝试提取有效的键值对
      try {
        // 尝试移除可能有问题的部分
        // 查找第一个错误位置，截取到那里
        const cleanJson = jsonStr
          // 移除控制字符
          .replace(/[\x00-\x1f\x7f-\x9f]/g, ' ')
          // 修复多个空格
          .replace(/\s+/g, ' ')
          // 修复数组中缺少引号的字符串
          .replace(/\[\s*([a-zA-Z\u4e00-\u9fa5][^\]]*?)\s*\]/g, '[$1]')
          // 再次修复尾随逗号
          .replace(/,(\s*[\]\}])/g, '$1');
        
        return JSON.parse(cleanJson);
      } catch {
        return null;
      }
    }
  };

  useEffect(() => {
    try {
      const parsed = tryParseJSON(content);
      if (parsed) {
        setData(parsed);
      } else {
        // 如果完全无法解析，保持 null，显示原始内容
        setData(null);
      }
    } catch (e) {
      console.error("Failed to parse recommendation:", e);
      setData(null);
    }
  }, [content]);

  const toggleKeyPoint = (index: number) => {
    setExpandedKeyPoints(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const toggleStep = (index: number) => {
    setExpandedSteps(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const toggleTech = (index: number) => {
    setExpandedTechs(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  if (!data) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="flex items-center gap-2 mb-3 text-violet-400">
          <Lightbulb className="h-4 w-4" />
          <span className="text-sm font-medium">实现建议</span>
        </div>
        <div className="text-sm text-slate-400 whitespace-pre-wrap leading-relaxed">
          {content}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Summary */}
      <div className="shrink-0 mb-3">
        <div className="flex items-center gap-2 mb-1 text-violet-400">
          <Lightbulb className="h-4 w-4" />
          <span className="text-sm font-medium">架构概述</span>
        </div>
        <p className="text-sm text-slate-400 leading-relaxed pl-6 line-clamp-2">
          {data.summary}
        </p>
      </div>

      {/* Key Points - 可展开 */}
      {data.keyPoints && data.keyPoints.length > 0 && (
        <div className="shrink-0 mb-3">
          <div className="flex items-center gap-2 mb-1 text-amber-400">
            <Zap className="h-4 w-4" />
            <span className="text-sm font-medium">关键要点</span>
          </div>
          <div className="space-y-1 pl-6 max-h-20 overflow-y-auto">
            {data.keyPoints.map((point, index) => {
              const isExpanded = expandedKeyPoints.has(index);
              const colonIndex = point.indexOf("：");
              const hasDetail = colonIndex > -1 && point.length > colonIndex + 2;
              const title = hasDetail ? point.substring(0, colonIndex) : point;
              const detail = hasDetail ? point.substring(colonIndex + 1) : "";
              
              return (
                <div key={index} className="rounded-lg bg-white/[0.02] border border-white/5 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => hasDetail && toggleKeyPoint(index)}
                    className={`w-full flex items-start gap-2 px-2 py-1.5 text-left transition-colors ${
                      hasDetail ? 'hover:bg-white/[0.03] cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    {hasDetail ? (
                      isExpanded ? (
                        <ChevronDown className="h-3 w-3 text-amber-500 mt-0.5 shrink-0" />
                      ) : (
                        <ChevronRight className="h-3 w-3 text-amber-500 mt-0.5 shrink-0" />
                      )
                    ) : (
                      <ChevronRight className="h-3 w-3 text-amber-500 mt-0.5 shrink-0 opacity-50" />
                    )}
                    <span className="text-xs text-slate-300">{title}</span>
                  </button>
                  {hasDetail && isExpanded && (
                    <div className="px-2 pb-1.5 pt-0">
                      <p className="text-xs text-slate-500 leading-relaxed pl-5">{detail}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabs - 使用 flex-1 和 overflow-hidden */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <Tabs defaultValue="techStack" className="h-full flex flex-col overflow-hidden">
          <TabsList className="shrink-0 grid grid-cols-4 h-8 bg-white/5 p-0.5 rounded-lg mb-2 w-full">
            <TabsTrigger 
              value="techStack" 
              className="text-[11px] h-7 px-1 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400 text-slate-400 hover:text-slate-200 transition-colors flex items-center justify-center gap-1"
            >
              <Layers className="h-3 w-3" />
              <span>技术栈</span>
            </TabsTrigger>
            <TabsTrigger 
              value="steps"
              className="text-[11px] h-7 px-1 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400 text-slate-400 hover:text-slate-200 transition-colors flex items-center justify-center gap-1"
            >
              <GitBranch className="h-3 w-3" />
              <span>步骤</span>
            </TabsTrigger>
            <TabsTrigger 
              value="alternatives"
              className="text-[11px] h-7 px-1 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400 text-slate-400 hover:text-slate-200 transition-colors flex items-center justify-center gap-1"
            >
              <AlertCircle className="h-3 w-3" />
              <span>方案</span>
            </TabsTrigger>
            <TabsTrigger 
              value="practices"
              className="text-[11px] h-7 px-1 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400 text-slate-400 hover:text-slate-200 transition-colors flex items-center justify-center gap-1"
            >
              <CheckCircle className="h-3 w-3" />
              <span>实践</span>
            </TabsTrigger>
          </TabsList>

          <div className="flex-1 min-h-0 overflow-y-auto pr-1">
            <TabsContent value="techStack" className="m-0 space-y-1.5 focus:outline-none">
              {data.techStack?.map((tech, index) => {
                const isExpanded = expandedTechs.has(index);
                return (
                  <div 
                    key={index} 
                    className="rounded-lg bg-white/[0.02] border border-white/5 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTech(index)}
                      className="w-full p-2 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {isExpanded ? (
                            <ChevronDown className="h-3 w-3 text-violet-400 shrink-0" />
                          ) : (
                            <ChevronRight className="h-3 w-3 text-violet-400 shrink-0" />
                          )}
                          <h4 className="text-xs font-medium text-white">{tech.name}</h4>
                        </div>
                        <Badge variant="outline" className="text-[9px] border-emerald-500/30 text-emerald-400 shrink-0 px-1 py-0 h-4">
                          推荐
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 ml-5">{tech.purpose}</p>
                    </button>
                    {isExpanded && (
                      <div className="px-2 pb-2 pt-0 ml-5">
                        <div className="flex items-start gap-1.5">
                          <span className="text-[10px] text-violet-400">推荐理由：</span>
                          <span className="text-[11px] text-slate-400 leading-relaxed">{tech.reason}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {(!data.techStack || data.techStack.length === 0) && (
                <p className="text-xs text-slate-500 text-center py-4">暂无技术栈建议</p>
              )}
            </TabsContent>

            <TabsContent value="steps" className="m-0 space-y-1.5 focus:outline-none">
              {data.implementationSteps?.map((step, index) => {
                const isExpanded = expandedSteps.has(index);
                return (
                  <div 
                    key={index} 
                    className="rounded-lg bg-white/[0.02] border border-white/5 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleStep(index)}
                      className="w-full flex gap-2 p-2 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                    >
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-violet-400 font-bold text-[10px]">
                        {step.step}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {isExpanded ? (
                            <ChevronDown className="h-3 w-3 text-slate-500 shrink-0" />
                          ) : (
                            <ChevronRight className="h-3 w-3 text-slate-500 shrink-0" />
                          )}
                          <h4 className="text-xs font-medium text-white">{step.title}</h4>
                        </div>
                        {!isExpanded && (
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1 ml-5">
                            {step.description.substring(0, 50)}...
                          </p>
                        )}
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="px-2 pb-2 pt-0 ml-9">
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
              {(!data.implementationSteps || data.implementationSteps.length === 0) && (
                <p className="text-xs text-slate-500 text-center py-4">暂无实现步骤</p>
              )}
            </TabsContent>

            <TabsContent value="alternatives" className="m-0 space-y-1.5 focus:outline-none">
              {data.alternatives?.map((alt, index) => (
                <div key={index} className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                  <h4 className="text-xs font-medium text-white mb-1.5">{alt.name}</h4>
                  <div className="space-y-1">
                    <div className="flex items-start gap-1.5">
                      <CheckCircle className="h-3 w-3 text-emerald-400 mt-0.5 shrink-0" />
                      <span className="text-[11px] text-slate-400">{alt.pros}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <AlertCircle className="h-3 w-3 text-amber-400 mt-0.5 shrink-0" />
                      <span className="text-[11px] text-slate-400">{alt.cons}</span>
                    </div>
                    {alt.scenario && (
                      <p className="text-[10px] text-slate-500 mt-1">适用：{alt.scenario}</p>
                    )}
                  </div>
                </div>
              ))}
              {(!data.alternatives || data.alternatives.length === 0) && (
                <p className="text-xs text-slate-500 text-center py-4">暂无替代方案</p>
              )}
            </TabsContent>

            <TabsContent value="practices" className="m-0 space-y-1 focus:outline-none">
              {data.bestPractices?.map((practice, index) => (
                <div key={index} className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                  <CheckCircle className="h-3 w-3 text-emerald-400 shrink-0" />
                  <span className="text-[11px] text-slate-300">{practice}</span>
                </div>
              ))}
              {(!data.bestPractices || data.bestPractices.length === 0) && (
                <p className="text-xs text-slate-500 text-center py-4">暂无最佳实践</p>
              )}
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}
