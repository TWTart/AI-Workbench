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
      ? "text-emerald-300"
      : status === "down"
        ? "text-rose-300"
        : "text-zinc-600";

  return <span className={`font-mono text-[10px] font-semibold ${tone}`}>{label}</span>;
}

function RankBadge({ item }: Readonly<{ item: DashboardRankingItem }>) {
  const { rank } = item;
  const podium = rank <= 3;

  return (
    <span className="flex flex-col items-center gap-1">
      <span
        className={`grid size-9 place-items-center rounded-xl font-mono text-xs font-bold ${
          podium
            ? "bg-gradient-to-br from-violet-300 to-cyan-300 text-zinc-950 shadow-lg shadow-violet-500/15"
            : "border border-white/10 bg-white/[0.04] text-zinc-400"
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
        className="inline-flex max-w-full items-center gap-1.5 font-semibold text-zinc-100 transition hover:text-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/70"
        href={item.repositoryUrl}
        rel="noreferrer"
        target="_blank"
      >
        <span className="truncate">{item.repositoryName}</span>
        <span aria-hidden="true" className="text-xs text-zinc-600">↗</span>
      </a>
      <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">
        {item.description || "该项目暂未提供简介。"}
      </p>
    </div>
  );
}

export function DashboardRankingList({ rankings }: DashboardRankingListProps) {
  return (
    <div>
      <div className="hidden grid-cols-[3.5rem_minmax(15rem,2fr)_repeat(2,minmax(4.5rem,.55fr))_minmax(5rem,.65fr)_minmax(6rem,.65fr)_minmax(8rem,.85fr)_minmax(6.5rem,.75fr)] items-center gap-3 border-b border-white/[0.07] px-4 pb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600 lg:grid">
        <span>排名</span>
        <span>项目</span>
        <span>Stars</span>
        <span>Forks</span>
        <span>语言</span>
        <span>Score</span>
        <span>GitHub 更新</span>
        <span>快照日期</span>
      </div>

      <div className="divide-y divide-white/[0.06]">
        {rankings.map((item) => (
          <article
            className="group px-1 py-4 transition hover:bg-white/[0.025] sm:px-4"
            key={`${item.category}-${item.rank}-${item.repositoryUrl}`}
          >
            <div className="hidden grid-cols-[3.5rem_minmax(15rem,2fr)_repeat(2,minmax(4.5rem,.55fr))_minmax(5rem,.65fr)_minmax(6rem,.65fr)_minmax(8rem,.85fr)_minmax(6.5rem,.75fr)] items-center gap-3 lg:grid">
              <RankBadge item={item} />
              <RepositoryIdentity item={item} />
              <span className="font-mono text-xs text-zinc-300" title={preciseFormatter.format(item.stars)}>
                ★ {countFormatter.format(item.stars)}
              </span>
              <span className="font-mono text-xs text-zinc-400" title={preciseFormatter.format(item.forks)}>
                ⑂ {countFormatter.format(item.forks)}
              </span>
              <span className="truncate text-xs text-zinc-400">{item.language || "未标注"}</span>
              <span className="font-mono text-sm font-semibold text-cyan-200">
                {item.score.toFixed(2)}
              </span>
              <time className="font-mono text-[10px] text-zinc-500" dateTime={item.repositoryUpdatedAt}>
                {updatedAtFormatter.format(new Date(item.repositoryUpdatedAt))}
              </time>
              <span className="font-mono text-[11px] text-zinc-500">{item.snapshotDate}</span>
            </div>

            <div className="flex items-start gap-3 lg:hidden">
              <RankBadge item={item} />
              <div className="min-w-0 flex-1">
                <RepositoryIdentity item={item} />
                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <span className="rounded-lg bg-white/[0.035] px-2.5 py-2 text-zinc-400">
                    ★ <strong className="font-medium text-zinc-200">{countFormatter.format(item.stars)}</strong>
                  </span>
                  <span className="rounded-lg bg-white/[0.035] px-2.5 py-2 text-zinc-400">
                    ⑂ <strong className="font-medium text-zinc-200">{countFormatter.format(item.forks)}</strong>
                  </span>
                  <span className="rounded-lg bg-white/[0.035] px-2.5 py-2 text-zinc-400">
                    Score <strong className="font-mono font-medium text-cyan-200">{item.score.toFixed(2)}</strong>
                  </span>
                  <span className="rounded-lg bg-white/[0.035] px-2.5 py-2 text-zinc-400">
                    {item.language || "未标注"}
                  </span>
                </div>
                <p className="mt-2 font-mono text-[10px] leading-5 text-zinc-600">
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
