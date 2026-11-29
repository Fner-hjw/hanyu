import {
  CalendarCheck, Route, Layers, BookText, Headphones, Mic, AudioLines, PenLine, BookOpen,
  MessagesSquare, MessageCircle, SquarePen, Puzzle, Split, Sun, Keyboard, Sparkles, FileText, Mail, Shapes, ClipboardCheck, Briefcase, NotebookPen, ChartNoAxesColumn, Languages, Gamepad2,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; desc: string; icon: LucideIcon; group: NavGroup; ready: boolean };
export type NavGroup = "Study" | "Practice" | "Tools" | "You";
export const GROUPS: NavGroup[] = ["Study", "Practice", "Tools", "You"];

/** `ready: false` items are hidden until the feature ships (see ROADMAP.md) */
export const NAV: NavItem[] = [
  { href: "/", label: "Today", desc: "Your plan, streak and goals", icon: CalendarCheck, group: "Study", ready: true },
  { href: "/session", label: "Daily session", desc: "One guided 15–20 minute session: reviews, new words, skills", icon: Sun, group: "Study", ready: true },
  { href: "/learn", label: "Path", desc: "HSK 1–9 lessons, unit by unit", icon: Route, group: "Study", ready: true },
  { href: "/flashcards", label: "Review", desc: "Spaced-repetition flashcards", icon: Layers, group: "Study", ready: true },
  { href: "/import", label: "Your material", desc: "Learn the words in your own emails, reports and documents", icon: FileText, group: "Study", ready: true },
  { href: "/characters", label: "Characters", desc: "Learn characters through the parts they're built from", icon: Shapes, group: "Study", ready: true },
  { href: "/vocab", label: "Vocabulary", desc: "Browse and search every word", icon: BookText, group: "Study", ready: true },
  { href: "/talk", label: "Talk", desc: "Role-play with an AI partner who corrects you", icon: MessageCircle, group: "Practice", ready: true },
  { href: "/listen", label: "Listen", desc: "Real audio, dictation, comprehension", icon: Headphones, group: "Practice", ready: true },
  { href: "/speak", label: "Speak", desc: "Shadowing and pronunciation scoring", icon: Mic, group: "Practice", ready: true },
  { href: "/pronounce", label: "Pronounce", desc: "Pinyin chart and tone drills", icon: AudioLines, group: "Practice", ready: true },
  { href: "/write", label: "Write", desc: "Stroke order and handwriting", icon: PenLine, group: "Practice", ready: true },
  { href: "/reader", label: "Read", desc: "Graded texts and tap-a-word reader", icon: BookOpen, group: "Practice", ready: true },
  { href: "/stories", label: "Stories", desc: "Texts and listening passages written at your level", icon: Sparkles, group: "Practice", ready: true },
  { href: "/dialogues", label: "Dialogues", desc: "Everyday and workplace conversations", icon: MessagesSquare, group: "Practice", ready: true },
  { href: "/writing", label: "Work writing", desc: "Emails and messages for work, checked for grammar and tone", icon: Mail, group: "Practice", ready: true },
  { href: "/compose", label: "Compose", desc: "Write your own sentences and get them checked", icon: SquarePen, group: "Practice", ready: true },
  { href: "/grammar", label: "Grammar", desc: "Patterns with examples and drills", icon: Puzzle, group: "Practice", ready: true },
  { href: "/typing", label: "Typing", desc: "Type pinyin and pick the right characters", icon: Keyboard, group: "Practice", ready: true },
  { href: "/confusables", label: "Look-alikes", desc: "Characters and words that are easy to mix up", icon: Split, group: "Practice", ready: true },
  { href: "/games", label: "Games", desc: "Matching, sentence building, speed rounds", icon: Gamepad2, group: "Practice", ready: true },
  { href: "/test", label: "Tests", desc: "Level check and mock exams", icon: ClipboardCheck, group: "Tools", ready: true },
  { href: "/toolkit", label: "Work toolkit", desc: "Emails, phrases, measure words, etiquette", icon: Briefcase, group: "Tools", ready: true },
  { href: "/mistakes", label: "Mistakes", desc: "Review what you got wrong", icon: NotebookPen, group: "You", ready: true },
  { href: "/stats", label: "Progress", desc: "Stats and study plan", icon: ChartNoAxesColumn, group: "You", ready: true },
];
export const LOGO = Languages;
export const visibleNav = () => NAV.filter((n) => n.ready);
