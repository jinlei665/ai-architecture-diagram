"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Lightbulb,
  Layers,
  GitBranch,
  Zap,
  AlertCircle,
  CheckCircle,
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
}

interface RecommendationData {
  summary: string;
  keyPoints: string[];
  techStack: TechStack[];
  implementationSteps: ImplementationStep[];
  alternatives: Alternative[];
  bestPractices: string[];
}

interface RecommendationPanelProps {
  content: string;
}

export function RecommendationPanel({ content }: RecommendationPanelProps) {
  const [data, setData] = useState<RecommendationData | null>(null);

  useState(() => {
    try {
      // 尝试解析 JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        setData(parsed);
      }
    } catch (e) {
      console.error("Failed to parse recommendation:", e);
    }
  });

  if (!data) {
    return (
      <Card className="border-border/50">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            实现建议
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <pre className="whitespace-pre-wrap text-sm">{content}</pre>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* 概述 */}
      <Card className="border-border/50 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            架构概述
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground leading-relaxed">
            {data.summary}
          </p>
        </CardContent>
      </Card>

      {/* 关键要点 */}
      <Card className="border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Zap className="h-4 w-4 text-yellow-500" />
            关键要点
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {data.keyPoints.map((point, index) => (
              <Badge
                key={index}
                variant="secondary"
                className="px-3 py-1.5 text-sm"
              >
                {point}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 详细内容标签页 */}
      <Tabs defaultValue="techStack" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="techStack" className="text-xs">
            <Layers className="h-3.5 w-3.5 mr-1" />
            技术栈
          </TabsTrigger>
          <TabsTrigger value="steps" className="text-xs">
            <GitBranch className="h-3.5 w-3.5 mr-1" />
            实现步骤
          </TabsTrigger>
          <TabsTrigger value="alternatives" className="text-xs">
            <AlertCircle className="h-3.5 w-3.5 mr-1" />
            替代方案
          </TabsTrigger>
          <TabsTrigger value="practices" className="text-xs">
            <CheckCircle className="h-3.5 w-3.5 mr-1" />
            最佳实践
          </TabsTrigger>
        </TabsList>

        <TabsContent value="techStack" className="mt-4">
          <div className="grid gap-3">
            {data.techStack.map((tech, index) => (
              <Card key={index} className="border-border/50">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-semibold text-foreground">
                        {tech.name}
                      </h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        {tech.purpose}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      推荐
                    </Badge>
                  </div>
                  <p className="text-xs text-primary mt-2">{tech.reason}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="steps" className="mt-4">
          <div className="space-y-3">
            {data.implementationSteps.map((step, index) => (
              <div
                key={index}
                className="flex gap-4 p-4 rounded-lg bg-muted/30 border border-border/50"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-sm">
                  {step.step}
                </div>
                <div>
                  <h4 className="font-medium text-foreground">{step.title}</h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="alternatives" className="mt-4">
          <div className="grid gap-3">
            {data.alternatives.map((alt, index) => (
              <Card key={index} className="border-border/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">{alt.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-xs text-muted-foreground">优点：</span>
                      <span className="text-sm">{alt.pros}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-xs text-muted-foreground">缺点：</span>
                      <span className="text-sm">{alt.cons}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="practices" className="mt-4">
          <div className="space-y-2">
            {data.bestPractices.map((practice, index) => (
              <div
                key={index}
                className="flex items-center gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20"
              >
                <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                <span className="text-sm">{practice}</span>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
