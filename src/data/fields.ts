import type { Topic } from "./vocab";

/** Work fields a learner can focus on. Office is for everyone and always included. */
export type FieldId = "office" | "finance" | "it" | "sales" | "supply" | "legal";

export type Field = {
  id: FieldId;
  title: string;
  desc: string;
  /** business-pack topics that belong to this field */
  topics: Topic[];
  /** words from other topics that this field needs too (by Chinese) */
  also: string[];
};

export const FIELDS: Field[] = [
  {
    id: "office", title: "Office essentials", desc: "Meetings, email, calls, office life, HR, small talk: for everyone",
    topics: ["office", "meetings", "email", "phone", "hr", "general", "fluency", "negotiation"], also: ["审批", "流程", "效率", "绩效"],
  },
  { id: "finance", title: "Finance & accounting", desc: "Accounting, banking, markets, corporate finance", topics: ["finance", "accounting", "banking", "markets", "business"], also: [] },
  { id: "it", title: "IT & software", desc: "Development, systems, data, security, product", topics: ["it"], also: ["数据"] },
  { id: "sales", title: "Sales & marketing", desc: "Selling, brands, channels, campaigns, e-commerce", topics: ["sales"], also: ["市场份额", "竞争对手", "报价", "成交", "签约", "续约"] },
  { id: "supply", title: "Supply chain & manufacturing", desc: "Procurement, logistics, factories, quality, trade", topics: ["supply"], also: ["供应链", "采购", "库存", "物流", "交货期"] },
  {
    id: "legal", title: "Legal & compliance", desc: "Contracts, disputes, IP, regulation, privacy", topics: ["legal"],
    also: ["合同", "条款", "合规", "法务", "仲裁", "违约", "违约金", "知识产权", "保密协议", "终止", "授权", "监管"],
  },
];

export const fieldById = (id: string) => FIELDS.find((f) => f.id === id);
