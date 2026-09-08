import type { DashboardRankingItem } from "@/features/ai-discovery-center/types/dashboard";

type DashboardRankingListProps = Readonly<{
  rankings: readonly DashboardRankingItem[];
}>;

const countFormatter = new Intl.NumberFormat("zh-CN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const preciseFormatter = new Intl.NumberFormat("zh-CN");
const updatedAtFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Shanghai",
});

function RankingChange({ item }: Readonly<{ item: DashboardRankingItem }>) {
  const { status, positions } = item.rankingChange;
  const label =
    status === "new"
      ? "New"
      : status === "up"
        ? `↑${positions}`
        : status === "down"
          ? `↓${Math.abs(positions ?? 0)}`
          : "—";
  const tone =
    status === "up" || status === "new"
      ? "text-positive"
      : status === "down"
        ? "text-negative"
        : "text-muted";

  return <span className={`font-mono text-[10px] font-semibold ${tone}`}>{label}</span>;
}

function RankBadge({ item }: Readonly<{ item: DashboardRankingItem }>) {
  const { rank } = item;
  const podium = rank <= 3;

  return (
    <span className="flex flex-col items-center gap-1">
      <span
        className={`grid size-9 place-items-center rounded-sm font-mono text-xs font-bold ${
          podium
            ? "bg-panel text-ink shadow-sm "
            : "border border-line bg-soft text-muted"
        }`}
      >
        {String(rank).padStart(2, "0")}
      </span>
      <RankingChange item={item} />
    </span>
  );
}

function RepositoryIdentity({ item }: Readonly<{ item: DashboardRankingItem }>) {
  return (
    <div className="min-w-0">
      <a
        className="inline-flex max-w-full items-center gap-1.5 font-semibold text-ink transition hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
        href={item.repositoryUrl}
        rel="noreferrer"
        target="_blank"
      >
        <span className="truncate">{item.repositoryName}</span>
        <span aria-hidden="true" className="text-xs text-muted">↗</span>
      </a>
      <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">
        {item.description || "该项目暂未提供简介。"}
      </p>
    </div>
  );
}

export function DashboardRankingList({ rankings }: DashboardRankingListProps) {
  return (
    <div>
      <div className="hidden grid-cols-[3.5rem_minmax(15rem,2fr)_repeat(2,minmax(4.5rem,.55fr))_minmax(5rem,.65fr)_minmax(6rem,.65fr)_minmax(8rem,.85fr)_minmax(6.5rem,.75fr)] items-center gap-3 border-b border-line px-4 pb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted 2xl:grid">
        <span>排名</span>
        <span>项目</span>
        <span>Stars</span>
        <span>Forks</span>
        <span>语言</span>
        <span>Score</span>
        <span>GitHub 更新</span>
        <span>快照日期</span>
      </div>

      <div className="divide-y divide-line">
        {rankings.map((item) => (
          <article
            className="group px-1 py-4 transition hover:bg-soft sm:px-4"
            key={`${item.category}-${item.rank}-${item.repositoryUrl}`}
          >
            <div className="hidden grid-cols-[3.5rem_minmax(15rem,2fr)_repeat(2,minmax(4.5rem,.55fr))_minmax(5rem,.65fr)_minmax(6rem,.65fr)_minmax(8rem,.85fr)_minmax(6.5rem,.75fr)] items-center gap-3 2xl:grid">
              <RankBadge item={item} />
              <RepositoryIdentity item={item} />
              <span className="font-mono text-xs text-ink" title={preciseFormatter.format(item.stars)}>
                ★ {countFormatter.format(item.stars)}
              </span>
              <span className="font-mono text-xs text-muted" title={preciseFormatter.format(item.forks)}>
                ⑂ {countFormatter.format(item.forks)}
              </span>
              <span className="truncate text-xs text-muted">{item.language || "未标注"}</span>
              <span className="font-mono text-sm font-semibold text-accent">
                {item.score.toFixed(2)}
              </span>
              <time className="font-mono text-[10px] text-muted" dateTime={item.repositoryUpdatedAt}>
                {updatedAtFormatter.format(new Date(item.repositoryUpdatedAt))}
              </time>
              <span className="font-mono text-[11px] text-muted">{item.snapshotDate}</span>
            </div>

            <div className="flex items-start gap-3 2xl:hidden">
              <RankBadge item={item} />
              <div className="min-w-0 flex-1">
                <RepositoryIdentity item={item} />
                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <span className="rounded-lg bg-soft px-2.5 py-2 text-muted">
                    ★ <strong className="font-medium text-ink">{countFormatter.format(item.stars)}</strong>
                  </span>
                  <span className="rounded-lg bg-soft px-2.5 py-2 text-muted">
                    ⑂ <strong className="font-medium text-ink">{countFormatter.format(item.forks)}</strong>
                  </span>
                  <span className="rounded-lg bg-soft px-2.5 py-2 text-muted">
                    Score <strong className="font-mono font-medium text-accent">{item.score.toFixed(2)}</strong>
                  </span>
                  <span className="rounded-lg bg-soft px-2.5 py-2 text-muted">
                    {item.language || "未标注"}
                  </span>
                </div>
                <p className="mt-2 font-mono text-[10px] leading-5 text-muted">
                  GitHub 更新 {updatedAtFormatter.format(new Date(item.repositoryUpdatedAt))}<br />
                  快照 {item.snapshotDate}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
