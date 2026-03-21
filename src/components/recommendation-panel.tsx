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
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        setData(parsed);
      }
    } catch (e) {
      console.error("Failed to parse recommendation:", e);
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
      <Tabs defaultValue="techStack" className="flex-1 flex flex-col min-h-0">
        <TabsList className="shrink-0 grid grid-cols-4 h-8 bg-white/5 p-0.5">
          <TabsTrigger 
            value="techStack" 
            className="text-xs h-7 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400"
          >
            <Layers className="h-3 w-3 mr-1" />
            技术栈
          </TabsTrigger>
          <TabsTrigger 
            value="steps"
            className="text-xs h-7 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400"
          >
            <GitBranch className="h-3 w-3 mr-1" />
            步骤
          </TabsTrigger>
          <TabsTrigger 
            value="alternatives"
            className="text-xs h-7 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400"
          >
            <AlertCircle className="h-3 w-3 mr-1" />
            方案
          </TabsTrigger>
          <TabsTrigger 
            value="practices"
            className="text-xs h-7 data-[state=active]:bg-violet-500/20 data-[state=active]:text-violet-400"
          >
            <CheckCircle className="h-3 w-3 mr-1" />
            实践
          </TabsTrigger>
        </TabsList>

        <div className="flex-1 min-h-0 overflow-y-auto mt-3">
          <TabsContent value="techStack" className="m-0 space-y-2">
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
                      <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-400">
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
          </TabsContent>

          <TabsContent value="steps" className="m-0 space-y-2">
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
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2 ml-5">
                          {step.description.substring(0, 80)}...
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
          </TabsContent>

          <TabsContent value="alternatives" className="m-0 space-y-2">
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
          </TabsContent>

          <TabsContent value="practices" className="m-0 space-y-1.5">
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
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
