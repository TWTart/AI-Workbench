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
    id: "reserved-2",
    name: "模块预留",
    description: "为未来的工作台能力预留",
    href: "#",
    status: "coming-soon",
  },
  {
    id: "reserved-3",
    name: "模块预留",
    description: "为未来的工作台能力预留",
    href: "#",
    status: "coming-soon",
  },
];
