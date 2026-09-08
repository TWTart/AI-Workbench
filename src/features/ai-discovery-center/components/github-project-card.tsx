import type { GitHubProjectListItem } from "@/features/ai-discovery-center/types/github-project";

type GitHubProjectCardProps = {
  project: GitHubProjectListItem;
};

const countFormatter = new Intl.NumberFormat("zh-CN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function growthLabel(growth: number | null) {
  if (growth === null) return "暂无对比";
  return growth > 0 ? `+${countFormatter.format(growth)}` : "0";
}

export function GitHubProjectCard({ project }: GitHubProjectCardProps) {
  const titleId = `github-project-${project.repositoryId}`;

  return (
    <article className="group rounded-md border border-line bg-soft p-5 transition hover:border-accent/30 hover:bg-soft" aria-labelledby={titleId}>
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-accent/10 font-mono text-sm font-semibold text-accent ring-1 ring-accent/30">
          {String(project.rank).padStart(2, "0")}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="truncate font-semibold text-ink" id={titleId}>{project.name}</h3>
            <span className="rounded-full bg-soft px-2.5 py-1 font-mono text-xs text-muted">
              Score {project.score.toFixed(1)}
            </span>
          </div>

          <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-muted">
            {project.description || "该项目暂未提供简介。"}
          </p>

          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
            <span title={`${project.stars.toLocaleString("zh-CN")} Stars`}>
              ★ <strong className="font-medium text-ink">{countFormatter.format(project.stars)}</strong>
            </span>
            <span>
              增长 <strong className={project.starGrowth && project.starGrowth > 0 ? "font-medium text-positive" : "font-medium text-muted"}>{growthLabel(project.starGrowth)}</strong>
            </span>
            <span>语言 <strong className="font-medium text-ink">{project.language || "未标注"}</strong></span>
            <span>更新于 {dateFormatter.format(new Date(project.pushedAt))}</span>
          </div>

          <a
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-accent transition hover:text-accent"
            href={project.url}
            target="_blank"
            rel="noreferrer"
          >
            查看 GitHub <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </article>
  );
}
