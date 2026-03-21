import type { Metadata } from 'next';
import { Inspector } from 'react-dev-inspector';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'AI 架构图生成器 | 智能图表工具',
    template: '%s | AI 架构图生成器',
  },
  description:
    '一句话生成专业的技术架构图、流程图、AWS架构图等。支持多种图表类型，自动生成实现建议，可导出为图片、HTML、Markdown 等格式。',
  keywords: [
    '架构图生成',
    '流程图',
    'AWS架构',
    '技术架构',
    'Mermaid',
    'AI绘图',
    '智能图表',
    '架构设计',
    '技术文档',
  ],
  authors: [{ name: 'AI Architecture Diagram Generator' }],
  openGraph: {
    title: 'AI 架构图生成器 | 一句话生成专业图表',
    description:
      '使用 AI 智能生成技术架构图、流程图、AWS架构图等，自动提供实现建议，支持多格式导出。',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDev = process.env.COZE_PROJECT_ENV === 'DEV';

  return (
    <html lang="zh-CN">
      <body className={`antialiased`}>
        {isDev && <Inspector />}
        {children}
      </body>
    </html>
  );
}
