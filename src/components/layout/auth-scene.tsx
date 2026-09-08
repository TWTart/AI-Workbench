import { Crest } from "@/components/ui/crest";

export function AuthScene({ children }: Readonly<{ children: React.ReactNode }>) {
  return <main className="auth-scene">
    <div className="auth-intro">
      <Crest className="auth-crest" />
      <p>YOUR EVERYDAY ADVENTURE</p>
      <h2>星旅手册</h2>
      <p>收藏每一刻灵感，奔赴每一天的旅程。</p>
    </div>
    <section className="auth-panel">{children}</section>
    <p className="auth-footnote">✧ &nbsp; AI 创作与生活工作台 · 私人空间 &nbsp; ✧</p>
  </main>;
}
