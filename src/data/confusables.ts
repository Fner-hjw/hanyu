/* Contrast sets: characters that look alike and words that overlap in meaning.
   Each drill has exactly one natural answer among the set (ambiguous cases left out on purpose).
   Prompts use ＿ for the gap: one ＿ per missing character. */

export type ConfusableSet = {
  id: string; // "c-<slug>"
  kind: "chars" | "words";
  level: number; // HSK level where the contrast first matters
  title: string;
  items: { zh: string; py: string; en: string }[];
  /** how to tell them apart, one or two sentences */
  tip: string;
  drills: { prompt: string; en: string; answer: string; why: string }[];
};

export const CONFUSABLES: ConfusableSet[] = [
  {
    id: "c-wei-mo", kind: "chars", level: 2, title: "未 or 末",
    items: [{ zh: "未", py: "wèi", en: "not yet" }, { zh: "末", py: "mò", en: "end, tip" }],
    tip: "末 has the longer top stroke: the line reaches out to the end. In 未 the lower stroke is the longer one: something still growing, not yet finished.",
    drills: [
      { prompt: "这个周＿你有什么打算？", en: "What are your plans this weekend?", answer: "末", why: "周末 = the end of the week." },
      { prompt: "＿来几年，公司会继续发展。", en: "In the coming years the company will keep growing.", answer: "未", why: "未来 = what has not come yet: the future." },
      { prompt: "这个月＿要交报告。", en: "The report is due at the end of this month.", answer: "末", why: "月末 = the end of the month." },
    ],
  },
  {
    id: "c-ji-yi", kind: "chars", level: 2, title: "己 or 已",
    items: [{ zh: "己", py: "jǐ", en: "self" }, { zh: "已", py: "yǐ", en: "already" }],
    tip: "己 is open at the top-left; in 已 the vertical stroke rises halfway: the job is already half closed.",
    drills: [
      { prompt: "这件事我想自＿做。", en: "I want to do this myself.", answer: "己", why: "自己 = oneself." },
      { prompt: "他＿经下班了。", en: "He has already left work.", answer: "已", why: "已经 = already." },
      { prompt: "会议时间＿确定，下周三上午十点。", en: "The meeting time is set: next Wednesday at 10 a.m.", answer: "已", why: "已 alone means already in formal writing." },
    ],
  },
  {
    id: "c-ren-ru", kind: "chars", level: 2, title: "人 or 入",
    items: [{ zh: "人", py: "rén", en: "person" }, { zh: "入", py: "rù", en: "to enter" }],
    tip: "In 人 the left stroke starts at the top, like a person walking; in 入 the right stroke starts at the top and the short left stroke leans into it, like stepping in.",
    drills: [
      { prompt: "请从这个＿口进去。", en: "Please go in through this entrance.", answer: "入", why: "入口 = entrance, the way in." },
      { prompt: "今年公司的收＿增加了百分之十。", en: "The company's income rose by 10% this year.", answer: "入", why: "收入 = income (what comes in)." },
      { prompt: "会议室里有十几个＿。", en: "There are over ten people in the meeting room.", answer: "人", why: "人 = person." },
    ],
  },
  {
    id: "c-da-tai", kind: "chars", level: 1, title: "大 or 太",
    items: [{ zh: "大", py: "dà", en: "big" }, { zh: "太", py: "tài", en: "too, extremely" }],
    tip: "太 is 大 with an extra dot: a little too much.",
    drills: [
      { prompt: "这件衣服＿贵了。", en: "This piece of clothing is too expensive.", answer: "太", why: "太 + adjective (+ 了) = too …" },
      { prompt: "＿家好，我叫王明。", en: "Hello everyone, I'm Wang Ming.", answer: "大", why: "大家 = everyone." },
    ],
  },
  {
    id: "c-tu-shi", kind: "chars", level: 3, title: "土 or 士",
    items: [{ zh: "土", py: "tǔ", en: "earth, soil" }, { zh: "士", py: "shì", en: "scholar; person with a skill" }],
    tip: "土: the bottom line is longer, the ground is wide. 士: the top line is longer.",
    drills: [
      { prompt: "她是一名护＿。", en: "She is a nurse.", answer: "士", why: "护士 = nurse; 士 marks people with a trained role." },
      { prompt: "他在美国读了博＿。", en: "He did a PhD in the US.", answer: "士", why: "博士 = doctorate." },
      { prompt: "这里的＿地很适合种水果。", en: "The land here is good for growing fruit.", answer: "土", why: "土地 = land, soil." },
    ],
  },
  {
    id: "c-ri-mu", kind: "chars", level: 2, title: "日 or 目",
    items: [{ zh: "日", py: "rì", en: "sun, day" }, { zh: "目", py: "mù", en: "eye; item" }],
    tip: "目 is taller with two inner lines, like an eye on its side; 日 has one.",
    drills: [
      { prompt: "这个项＿下个月开始。", en: "This project starts next month.", answer: "目", why: "项目 = project." },
      { prompt: "祝你生＿快乐！", en: "Happy birthday!", answer: "日", why: "生日 = birthday." },
      { prompt: "我们今年的＿标是增加百分之二十的销售额。", en: "Our goal this year is to raise sales by 20%.", answer: "目", why: "目标 = goal, target." },
    ],
  },
  {
    id: "c-mai", kind: "chars", level: 1, title: "买 or 卖",
    items: [{ zh: "买", py: "mǎi", en: "to buy" }, { zh: "卖", py: "mài", en: "to sell" }],
    tip: "卖 has 十 on top: the seller has more to give away. The tones differ too: mǎi (3rd) buys, mài (4th) sells.",
    drills: [
      { prompt: "我昨天＿了一件新衣服，花了三百块。", en: "Yesterday I bought a new piece of clothing for 300 kuai.", answer: "买", why: "花了 (spent) shows you were the one paying." },
      { prompt: "他把旧车＿给了朋友。", en: "He sold his old car to a friend.", answer: "卖", why: "把 X 卖给 Y = sell X to Y." },
    ],
  },
  {
    id: "c-xiu-ti", kind: "chars", level: 1, title: "休 or 体",
    items: [{ zh: "休", py: "xiū", en: "to rest" }, { zh: "体", py: "tǐ", en: "body" }],
    tip: "休 is a person (亻) leaning on a tree (木) to rest; 体 adds a line under the tree: 本, the root, the body.",
    drills: [
      { prompt: "工作累了，＿息一下吧。", en: "If you're tired, take a break.", answer: "休", why: "休息 = to rest." },
      { prompt: "多运动对身＿好。", en: "Exercise is good for your health.", answer: "体", why: "身体 = body, health." },
    ],
  },
  {
    id: "c-wen-jian", kind: "chars", level: 1, title: "问 or 间 or 同",
    items: [{ zh: "问", py: "wèn", en: "to ask" }, { zh: "间", py: "jiān", en: "between; room" }, { zh: "同", py: "tóng", en: "same, together" }],
    tip: "问 has a mouth (口) in the door: asking. 间 has the sun (日) shining through the door: a gap. 同 has no door dot on top: one mouth under one roof, together.",
    drills: [
      { prompt: "现在几点？我想看一下时＿。", en: "What time is it? I'd like to check the time.", answer: "间", why: "时间 = time." },
      { prompt: "有什么＿题可以随时联系我。", en: "If there's any problem, contact me any time.", answer: "问", why: "问题 = question, problem." },
      { prompt: "他是我的＿事，我们在一个部门。", en: "He's my colleague; we're in the same department.", answer: "同", why: "同事 = colleague (someone in the same work)." },
    ],
  },
  {
    id: "c-renshi-zhidao", kind: "words", level: 1, title: "认识 or 知道",
    items: [{ zh: "认识", py: "rènshi", en: "to know (a person), recognise" }, { zh: "知道", py: "zhīdào", en: "to know (a fact)" }],
    tip: "认识 is for people, places and characters you're acquainted with or can recognise. 知道 is for facts and information.",
    drills: [
      { prompt: "我＿＿他，他是我大学同学。", en: "I know him: he was my university classmate.", answer: "认识", why: "Being acquainted with a person: 认识." },
      { prompt: "你＿＿怎么去火车站吗？", en: "Do you know how to get to the train station?", answer: "知道", why: "Knowing a piece of information: 知道." },
      { prompt: "我不＿＿他明天来不来。", en: "I don't know whether he's coming tomorrow.", answer: "知道", why: "Whether he comes is a fact: 知道." },
    ],
  },
  {
    id: "c-hui-neng", kind: "words", level: 1, title: "会 or 能",
    items: [{ zh: "会", py: "huì", en: "can (a learned skill); will (likely)" }, { zh: "能", py: "néng", en: "can (able to, in these circumstances); how much one can do" }],
    tip: "会 is a skill you've learned, or what is likely to happen. 能 is being able to right now, or how much you can manage.",
    drills: [
      { prompt: "明天＿下雨吗？", en: "Will it rain tomorrow?", answer: "会", why: "Likelihood in the future: 会." },
      { prompt: "我会开车，可是今天喝了酒，不＿开。", en: "I can drive, but I've had a drink today, so I can't.", answer: "能", why: "The skill is there (会), the circumstances don't allow it: 不能." },
      { prompt: "他一分钟＿打一百个字。", en: "He can type a hundred characters a minute.", answer: "能", why: "How much someone can do: 能." },
    ],
  },
  {
    id: "c-er-liang", kind: "words", level: 1, title: "二 or 两",
    items: [{ zh: "二", py: "èr", en: "two (counting, numbers)" }, { zh: "两", py: "liǎng", en: "two (of something, before a measure word)" }],
    tip: "Before a measure word use 两 (两个, 两天). In numbers, ordinals and digits use 二 (十二, 第二).",
    drills: [
      { prompt: "我们公司有＿个办公室。", en: "Our company has two offices.", answer: "两", why: "Before the measure word 个: 两." },
      { prompt: "请看第＿页。", en: "Please look at page two.", answer: "二", why: "Ordinals with 第: 二." },
      { prompt: "会议在十＿点开始。", en: "The meeting starts at twelve.", answer: "二", why: "Inside a number like 十二: 二." },
    ],
  },
  {
    id: "c-haishi-huozhe", kind: "words", level: 3, title: "还是 or 或者",
    items: [{ zh: "还是", py: "háishi", en: "or (in questions)" }, { zh: "或者", py: "huòzhě", en: "or (in statements)" }],
    tip: "Asking someone to choose: 还是. Saying either option works: 或者.",
    drills: [
      { prompt: "你喝茶＿＿喝咖啡？", en: "Will you have tea or coffee?", answer: "还是", why: "A question asking for a choice: 还是." },
      { prompt: "周六＿＿周日见面都可以。", en: "Meeting on Saturday or Sunday is fine.", answer: "或者", why: "A statement where either is fine: 或者." },
      { prompt: "我们坐火车去＿＿坐飞机去？", en: "Shall we go by train or by plane?", answer: "还是", why: "Asking which one: 还是." },
    ],
  },
  {
    id: "c-gang-gangcai", kind: "words", level: 3, title: "刚 or 刚才",
    items: [{ zh: "刚", py: "gāng", en: "just (adverb, before the verb)" }, { zh: "刚才", py: "gāngcái", en: "a moment ago (time word)" }],
    tip: "刚才 is a time word: it can start a sentence and only means minutes ago. 刚 goes right before the verb and can be followed by a length of time.",
    drills: [
      { prompt: "＿＿你去哪儿了？", en: "Where did you go just now?", answer: "刚才", why: "Only the time word 刚才 can open a sentence." },
      { prompt: "我们＿认识一个月。", en: "We've only known each other for a month.", answer: "刚", why: "刚 + verb + a length of time; 刚才 can't take a duration." },
      { prompt: "他＿＿还在这儿，现在不见了。", en: "He was here a moment ago; now he's gone.", answer: "刚才", why: "Contrasting 'a moment ago' with 'now': 刚才." },
    ],
  },
  {
    id: "c-yihou-houlai", kind: "words", level: 3, title: "以后 or 后来",
    items: [{ zh: "以后", py: "yǐhòu", en: "after, later (past or future)" }, { zh: "后来", py: "hòulái", en: "afterwards (past only)" }],
    tip: "后来 only tells what happened next in a past story. 以后 works for the future, and after a clause (……以后).",
    drills: [
      { prompt: "＿＿你有空的时候给我打电话。", en: "Call me later when you're free.", answer: "以后", why: "Talking about the future: only 以后." },
      { prompt: "我们先在上海工作了两年，＿＿去了北京。", en: "We first worked in Shanghai for two years, and afterwards went to Beijing.", answer: "后来", why: "What happened next in a past story: 后来." },
      { prompt: "下班＿＿我们一起去吃饭吧。", en: "Let's go eat together after work.", answer: "以后", why: "Verb + 以后 = after doing something; 后来 can't follow a verb." },
    ],
  },
  {
    id: "c-youdianr-yidianr", kind: "words", level: 2, title: "有点儿 or 一点儿",
    items: [{ zh: "有点儿", py: "yǒudiǎnr", en: "a bit (before an adjective, often a complaint)" }, { zh: "一点儿", py: "yìdiǎnr", en: "a bit (after an adjective, or before a noun)" }],
    tip: "有点儿 goes before the adjective and usually sounds negative. 一点儿 goes after it (comparing or asking for more/less), or before a noun.",
    drills: [
      { prompt: "今天＿＿＿冷，多穿点儿衣服。", en: "It's a bit cold today; wear more.", answer: "有点儿", why: "Before an adjective, a mild complaint: 有点儿." },
      { prompt: "请说得慢＿＿＿。", en: "Please speak a bit more slowly.", answer: "一点儿", why: "After an adjective, asking for a change: 一点儿." },
      { prompt: "我想喝＿＿＿水。", en: "I'd like to drink a little water.", answer: "一点儿", why: "Before a noun: 一点儿." },
    ],
  },
  {
    id: "c-jie-huan", kind: "words", level: 3, title: "借 or 还",
    items: [{ zh: "借", py: "jiè", en: "to borrow; to lend" }, { zh: "还", py: "huán", en: "to give back, return" }],
    tip: "借 covers both borrowing and lending (借给 = lend to). 还 (huán) is giving it back.",
    drills: [
      { prompt: "能＿我一支笔吗？", en: "Could you lend me a pen?", answer: "借", why: "Asking to borrow: 借." },
      { prompt: "这本书我明天＿给你。", en: "I'll give this book back to you tomorrow.", answer: "还", why: "Returning something: 还 huán." },
    ],
  },
];
