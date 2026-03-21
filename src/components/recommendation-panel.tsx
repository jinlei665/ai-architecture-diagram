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

  useEffect(() => {
    try {
      // 尝试提取完整的 JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        // 尝试修复常见的 JSON 错误
        let jsonStr = jsonMatch[0];
        
        // 修复数组末尾多余的逗号
        jsonStr = jsonStr.replace(/,\s*\]/g, "]");
        jsonStr = jsonStr.replace(/,\s*\}/g, "}");
        
        // 修复缺少引号的键名（简单情况）
        // jsonStr = jsonStr.replace(/(\w+)\s*:/g, '"$1":');
        
        const parsed = JSON.parse(jsonStr);
        setData(parsed);
      }
    } catch (e) {
      console.error("Failed to parse recommendation:", e);
      // 如果解析失败，保持 data 为 null，这样会显示原始内容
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
    <div className="h-full flex flex-col min-h-0">
      {/* Summary */}
      <div className="shrink-0 mb-4">
        <div className="flex items-center gap-2 mb-2 text-violet-400">
          <Lightbulb className="h-4 w-4" />
          <span className="text-sm font-medium">架构概述</span>
        </div>
        <p className="text-sm text-slate-400 leading-relaxed pl-6">
          {data.summary}
        </p>
      </div>

      {/* Key Points - 可展开 */}
      {data.keyPoints && data.keyPoints.length > 0 && (
        <div className="shrink-0 mb-4">
          <div className="flex items-center gap-2 mb-2 text-amber-400">
            <Zap className="h-4 w-4" />
            <span className="text-sm font-medium">关键要点</span>
          </div>
          <div className="space-y-1.5 pl-6">
            {data.keyPoints.map((point, index) => {
              const isExpanded = expandedKeyPoints.has(index);
              // 解析要点标题和内容
              const colonIndex = point.indexOf("：");
              const hasDetail = colonIndex > -1 && point.length > colonIndex + 2;
              const title = hasDetail ? point.substring(0, colonIndex) : point;
              const detail = hasDetail ? point.substring(colonIndex + 1) : "";
              
              return (
                <div key={index} className="rounded-lg bg-white/[0.02] border border-white/5 overflow-hidden">
                  <button
                    onClick={() => hasDetail && toggleKeyPoint(index)}
                    className={`w-full flex items-start gap-2 px-3 py-2 text-left transition-colors ${
                      hasDetail ? 'hover:bg-white/[0.03]' : ''
                    }`}
                  >
                    {hasDetail ? (
                      isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                      )
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0 opacity-50" />
                    )}
                    <span className="text-xs text-slate-300">{title}</span>
                  </button>
                  {hasDetail && isExpanded && (
                    <div className="px-3 pb-2 pt-0">
                      <p className="text-xs text-slate-500 leading-relaxed pl-5">{detail}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex-1 flex flex-col min-h-0 mt-3">
        <Tabs defaultValue="techStack" className="flex-1 flex flex-col min-h-0">
          <TabsList className="shrink-0 grid grid-cols-4 h-9 bg-white/5 p-1 rounded-lg">
            <TabsTrigger 
              value="techStack" 
              className="text-xs h-7 px-2 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <Layers className="h-3.5 w-3.5 mr-1" />
              技术栈
            </TabsTrigger>
            <TabsTrigger 
              value="steps"
              className="text-xs h-7 px-2 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <GitBranch className="h-3.5 w-3.5 mr-1" />
              步骤
            </TabsTrigger>
            <TabsTrigger 
              value="alternatives"
              className="text-xs h-7 px-2 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <AlertCircle className="h-3.5 w-3.5 mr-1" />
              方案
            </TabsTrigger>
            <TabsTrigger 
              value="practices"
              className="text-xs h-7 px-2 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <CheckCircle className="h-3.5 w-3.5 mr-1" />
              实践
            </TabsTrigger>
          </TabsList>

          <div className="flex-1 min-h-0 overflow-y-auto mt-3 -mx-1 px-1">
            <TabsContent value="techStack" className="m-0 space-y-2 mt-0 focus:outline-none">
              {data.techStack?.map((tech, index) => {
                const isExpanded = expandedTechs.has(index);
                return (
                  <div 
                    key={index} 
                    className="rounded-lg bg-white/[0.02] border border-white/5 overflow-hidden"
                  >
                    <button
                      onClick={() => toggleTech(index)}
                      className="w-full p-3 text-left hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                          )}
                          <h4 className="text-sm font-medium text-white">{tech.name}</h4>
                        </div>
                        <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-400 shrink-0">
                          推荐
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 ml-5">{tech.purpose}</p>
                    </button>
                    {isExpanded && (
                      <div className="px-3 pb-3 pt-0 ml-5">
                        <div className="flex items-start gap-2">
                          <span className="text-xs text-violet-400">推荐理由：</span>
                          <span className="text-xs text-slate-400 leading-relaxed">{tech.reason}</span>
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

            <TabsContent value="steps" className="m-0 space-y-2 mt-0 focus:outline-none">
              {data.implementationSteps?.map((step, index) => {
                const isExpanded = expandedSteps.has(index);
                return (
                  <div 
                    key={index} 
                    className="rounded-lg bg-white/[0.02] border border-white/5 overflow-hidden"
                  >
                    <button
                      onClick={() => toggleStep(index)}
                      className="w-full flex gap-3 p-3 text-left hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-violet-400 font-bold text-xs">
                        {step.step}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          )}
                          <h4 className="text-sm font-medium text-white">{step.title}</h4>
                        </div>
                        {!isExpanded && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-1 ml-5">
                            {step.description.substring(0, 60)}...
                          </p>
                        )}
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="px-3 pb-3 pt-0 ml-12">
                        <p className="text-xs text-slate-400 leading-relaxed">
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

            <TabsContent value="alternatives" className="m-0 space-y-2 mt-0 focus:outline-none">
              {data.alternatives?.map((alt, index) => (
                <div key={index} className="p-3 rounded-lg bg-white/[0.02] border border-white/5">
                  <h4 className="text-sm font-medium text-white mb-2">{alt.name}</h4>
                  <div className="space-y-1.5">
                    <div className="flex items-start gap-2">
                      <CheckCircle className="h-3.5 w-3.5 text-emerald-400 mt-0.5 shrink-0" />
                      <span className="text-xs text-slate-400">{alt.pros}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-3.5 w-3.5 text-amber-400 mt-0.5 shrink-0" />
                      <span className="text-xs text-slate-400">{alt.cons}</span>
                    </div>
                    {alt.scenario && (
                      <p className="text-xs text-slate-500 mt-1">适用：{alt.scenario}</p>
                    )}
                  </div>
                </div>
              ))}
              {(!data.alternatives || data.alternatives.length === 0) && (
                <p className="text-xs text-slate-500 text-center py-4">暂无替代方案</p>
              )}
            </TabsContent>

            <TabsContent value="practices" className="m-0 space-y-1.5 mt-0 focus:outline-none">
              {data.bestPractices?.map((practice, index) => (
                <div key={index} className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span className="text-xs text-slate-300">{practice}</span>
                </div>
              ))}
              {data.potentialIssues?.map((issue, index) => (
                <div key={index} className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/10">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="text-xs text-slate-300">{issue.issue}</span>
                    <p className="text-xs text-slate-500 mt-1">解决：{issue.solution}</p>
                  </div>
                </div>
              ))}
              {(!data.bestPractices || data.bestPractices.length === 0) && 
               (!data.potentialIssues || data.potentialIssues.length === 0) && (
                <p className="text-xs text-slate-500 text-center py-4">暂无最佳实践</p>
              )}
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}
