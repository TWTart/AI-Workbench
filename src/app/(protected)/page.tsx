import Link from "next/link";
import { Crest } from "@/components/ui/crest";
import { HospitalDashboard } from "@/features/hospital-registration/components/hospital-dashboard";
import { modules } from "@/modules/registry";

const chapterNames: Record<string, string> = {
  "hospital-registration": "生活之章",
  "finance-center": "财富之章",
  "ai-discovery": "探索之章",
  "reserved-3": "未完待续",
  "creator-center": "创作之章",
};

export default function Home() {
  return (
    <main className="journal-home">
      <section className="journey-banner" aria-labelledby="home-title">
        <div className="banner-copy">
          <p className="chapter-eyebrow">AD ASTRA · 向着新的日常</p>
          <h1 id="home-title">欢迎回来，旅行者。</h1>
          <p className="banner-description">把灵感与生活，写进同一本手册。<br />今天，也从一件值得做的小事开始。</p>
          <Link className="journey-button" href="/ai-discovery"><span aria-hidden="true">✧</span> 探索今日 AI 项目 <span aria-hidden="true">→</span></Link>
        </div>
        <div className="banner-compass" aria-hidden="true"><Crest /><span>探索 · 记录 · 创造</span></div>
        <div className="banner-caption" aria-hidden="true">THE EVERYDAY ADVENTURE</div>
      </section>
      <section className="chapter-section" aria-labelledby="chapters-title">
        <div className="chapter-heading"><h2 id="chapters-title"><span aria-hidden="true">✧</span> 手册目录</h2><span>选择一个章节，继续探索</span></div>
        <div className="chapter-grid">
          {modules.map((module, index) => {
            const active = module.status === "active";
            const content = <>
              <div className="chapter-card-top"><span>{chapterNames[module.id]}</span><span>{String(index + 1).padStart(2, "0")}</span></div>
              <div className="chapter-emblem"><Crest kind={module.id} /></div>
              <h3>{active ? module.name : "下一段旅程"}</h3>
              <p>{active ? module.description : "为未来的灵感，留一页空白"}</p>
              <div className="chapter-card-bottom"><span>{active ? "进入章节" : "敬请期待"}</span><span aria-hidden="true">{active ? "→" : "◇"}</span></div>
            </>;
            return active ? <Link className="chapter-card" href={module.href} key={module.id}>{content}</Link> : <article className="chapter-card chapter-locked" key={module.id}>{content}</article>;
          })}
        </div>
      </section>
      <HospitalDashboard />
    </main>
  );
}
