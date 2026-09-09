import type { ModuleManifest } from "@/modules/types";

/**
 * The single composition point for independently-owned modules.
 * Adding a module should only require adding its manifest here.
 */
export const modules: readonly ModuleManifest[] = [
  {
    id: "hospital-registration",
    name: "医院挂号",
    description: "管理医院、科室、专家与预约状态",
    href: "/hospital-registration",
    status: "active",
  },
  {
    id: "finance-center",
    name: "金融中心",
    description: "查看常用金融参考数据与换算信息",
    href: "/finance-center",
    status: "active",
  },
  {
    id: "ai-discovery",
    name: "AI 发现中心",
    description: "每日发现值得关注的 GitHub AI 开源项目",
    href: "/ai-discovery",
    status: "active",
  },
  {
    id: "creator-center",
    name: "创作中心",
    description: "从真实人工样本发现角色趋势，形成创作计划",
    href: "/creator-center",
    status: "active",
  },
];
