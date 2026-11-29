import {
  CalendarCheck, Route, Layers, BookText, Headphones, Mic, AudioLines, PenLine, BookOpen,
  MessagesSquare, MessageCircle, Puzzle, Split, Sun, Keyboard, Sparkles, FileText, Mail, Shapes, Users, ClipboardCheck, Briefcase, NotebookPen, ChartNoAxesColumn, Languages, Gamepad2,
  type LucideIcon,
} from "lucide-react";

export type NavGroup = "Start" | "Words & characters" | "Listen & speak" | "Read & write" | "Tests & tools" | "You";
export type NavItem = { href: string; label: string; desc: string; icon: LucideIcon; group: NavGroup; ready: boolean };
/** sidebar order; "Start" is shown without a heading */
export const GROUPS: NavGroup[] = ["Start", "Words & characters", "Listen & speak", "Read & write", "Tests & tools", "You"];
/** the hub pages that list a set of groups (mobile tabs and section overviews) */
export const HUBS = { words: ["Words & characters"], practice: ["Listen & speak", "Read & write"], more: ["Tests & tools", "You"] } as const satisfies Record<string, NavGroup[]>;

/** `ready: false` items are hidden until the feature ships (see ROADMAP.md) */
export const NAV: NavItem[] = [
  { href: "/", label: "Today", desc: "Your plan, streak and goals", icon: CalendarCheck, group: "Start", ready: true },
  { href: "/session", label: "Daily session", desc: "One guided 15–20 minute session: reviews, new words, skills", icon: Sun, group: "Start", ready: true },

  { href: "/learn", label: "Path", desc: "HSK 1–9 lessons, unit by unit", icon: Route, group: "Words & characters", ready: true },
  { href: "/flashcards", label: "Review", desc: "Spaced-repetition flashcards and work vocabulary", icon: Layers, group: "Words & characters", ready: true },
  { href: "/characters", label: "Characters", desc: "Learn characters through the parts they're built from", icon: Shapes, group: "Words & characters", ready: true },
  { href: "/import", label: "Your material", desc: "Learn the words in your own emails, reports and documents", icon: FileText, group: "Words & characters", ready: true },
  { href: "/vocab", label: "Vocabulary", desc: "Browse and search every word", icon: BookText, group: "Words & characters", ready: true },
  { href: "/confusables", label: "Look-alikes", desc: "Characters and words that are easy to mix up", icon: Split, group: "Words & characters", ready: true },

  { href: "/talk", label: "Talk", desc: "Role-play by text or voice with an AI partner who corrects you", icon: MessageCircle, group: "Listen & speak", ready: true },
  { href: "/listen", label: "Listen", desc: "Real audio, dictation, comprehension", icon: Headphones, group: "Listen & speak", ready: true },
  { href: "/speak", label: "Speak", desc: "Shadowing, pronunciation and tone scoring", icon: Mic, group: "Listen & speak", ready: true },
  { href: "/pronounce", label: "Pronounce", desc: "Tones, pinyin chart, minimal pairs", icon: AudioLines, group: "Listen & speak", ready: true },
  { href: "/dialogues", label: "Dialogues", desc: "Everyday and workplace conversations", icon: MessagesSquare, group: "Listen & speak", ready: true },

  { href: "/reader", label: "Read", desc: "Graded texts and tap-a-word reader", icon: BookOpen, group: "Read & write", ready: true },
  { href: "/stories", label: "Stories", desc: "Texts and listening passages written at your level", icon: Sparkles, group: "Read & write", ready: true },
  { href: "/writing", label: "Writing", desc: "Work emails and messages, or single sentences, checked for grammar and tone", icon: Mail, group: "Read & write", ready: true },
  { href: "/grammar", label: "Grammar", desc: "Patterns with examples and drills", icon: Puzzle, group: "Read & write", ready: true },
  { href: "/typing", label: "Typing", desc: "Type pinyin and pick the right characters", icon: Keyboard, group: "Read & write", ready: true },
  { href: "/write", label: "Handwriting", desc: "Stroke order and writing from memory", icon: PenLine, group: "Read & write", ready: true },

  { href: "/test", label: "Tests", desc: "Level check, mock exams, full timed HSK exams", icon: ClipboardCheck, group: "Tests & tools", ready: true },
  { href: "/toolkit", label: "Work toolkit", desc: "Emails, phrases, measure words, etiquette", icon: Briefcase, group: "Tests & tools", ready: true },
  { href: "/games", label: "Games", desc: "Matching, sentence building, speed rounds", icon: Gamepad2, group: "Tests & tools", ready: true },

  { href: "/mistakes", label: "Mistakes", desc: "Review what you got wrong", icon: NotebookPen, group: "You", ready: true },
  { href: "/classes", label: "Classes", desc: "Shared word lists and classes with a teacher", icon: Users, group: "You", ready: true },
  { href: "/stats", label: "Progress", desc: "Stats, forecast and study plan", icon: ChartNoAxesColumn, group: "You", ready: true },
];
export const LOGO = Languages;
export const visibleNav = () => NAV.filter((n) => n.ready);
