import { DIALOGUES_FINANCE } from "./dialogues-finance";
import { DIALOGUES, type Dialogue } from "./dialogues";
import { DIALOGUES_MORE } from "./dialogues-more";
import { DIALOGUES_BASIC } from "./dialogues-basic";

export const ALL_DIALOGUES: Dialogue[] = [...DIALOGUES_BASIC, ...DIALOGUES, ...DIALOGUES_MORE, ...DIALOGUES_FINANCE];

export const SCENARIO_LABEL: Record<Dialogue["scenario"], string> = {
  meetings: "Meeting",
  email: "Email",
  phone: "Phone call",
  negotiation: "Negotiation",
  social: "Social",
  daily: "Daily life",
};
