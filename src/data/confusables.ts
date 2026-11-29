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
  drills: { prompt: string; en: string; answer: string; why: string; /** open question for the native-speaker review */ check?: string }[];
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
    id: "c-hui-neng", kind: "words", level: 1, title: "会 or 能 or 可以",
    items: [
      { zh: "会", py: "huì", en: "can (a learned skill); will (likely)" },
      { zh: "能", py: "néng", en: "can (physically able, circumstances allow)" },
      { zh: "可以", py: "kěyǐ", en: "may, can (permission); could (suggestion)" },
    ],
    tip: "会 is a skill you've learned, or what's likely to happen. 能 is whether you're able to right now. 可以 gives or asks permission; on its own, “可以。” is the usual way to say yes to a request.",
    drills: [
      { prompt: "放心，明天不＿下雨。", en: "Don't worry, it won't rain tomorrow.", answer: "会", why: "Predicting what will (not) happen: 会." },
      { prompt: "我会开车，可是今天眼睛不舒服，不＿开。", en: "I can drive, but my eyes are bothering me today, so I can't.", answer: "能", why: "The skill is there (会); the circumstances stop you: 不能." },
      { prompt: "我的手受伤了，现在不＿写字。", en: "I've hurt my hand, so I can't write right now.", answer: "能", why: "Physically unable at the moment: 不能. 不会写字 would mean never having learned to write.", check: "Is 不可以写字 ruled out here (it would mean not allowed)?" },
      { prompt: "我＿游泳，是小时候学的。", en: "I can swim: I learned as a child.", answer: "会", why: "A learned skill: 会.", check: "Does 我能游泳，是小时候学的 sound acceptable to you?" },
      { prompt: "——我用一下你的电脑，行吗？——＿＿。", en: "“Mind if I use your computer?” “Sure.”", answer: "可以", why: "Granting permission on its own: 可以.", check: "Is a bare 能。 ever a natural reply here? (We assume not; 行 would be, but it isn't an option.)" },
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
      { prompt: "我们＿认识一个月。", en: "We've only known each other for a month.", answer: "刚", why: "刚 + verb + a length of time; 刚才 can't take a duration.", check: "Natural as 我们刚认识一个月, or would you say 才认识一个月?" },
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
      { prompt: "我想喝＿＿＿水。", en: "I'd like to drink a little water.", answer: "一点儿", why: "Before a noun: 一点儿.", check: "Is 我想喝有点儿水 clearly wrong to you (it should be)?" },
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
  {
    id: "c-tian-fu", kind: "chars", level: 1, title: "天 or 夫",
    items: [{ zh: "天", py: "tiān", en: "sky, day" }, { zh: "夫", py: "fū", en: "man, husband" }],
    tip: "In 夫 the vertical stroke pokes up through the top line (a grown man's hairpin); in 天 the top line sits above everything.",
    drills: [
      { prompt: "她的丈＿是医生。", en: "Her husband is a doctor.", answer: "夫", why: "丈夫 = husband." },
      { prompt: "今＿我们加班。", en: "We're working overtime today.", answer: "天", why: "今天 = today." },
    ],
  },
  {
    id: "c-qian-gan", kind: "chars", level: 2, title: "千 or 干",
    items: [{ zh: "千", py: "qiān", en: "thousand" }, { zh: "干", py: "gān / gàn", en: "dry; to do" }],
    tip: "千 starts with a slanting stroke on top; 干 starts with a flat one.",
    drills: [
      { prompt: "这个月的房租是三＿五百块。", en: "This month's rent is 3,500 kuai.", answer: "千", why: "三千五百 = 3,500." },
      { prompt: "桌子已经擦＿净了。", en: "The table has been wiped clean.", answer: "干", why: "干净 = clean." },
      { prompt: "你下班以后想＿什么？", en: "What do you want to do after work?", answer: "干", why: "干 (gàn) = to do, in speech." },
    ],
  },
  {
    id: "c-wu-niu", kind: "chars", level: 1, title: "午 or 牛",
    items: [{ zh: "午", py: "wǔ", en: "noon" }, { zh: "牛", py: "niú", en: "cow, ox" }],
    tip: "牛's vertical stroke pokes through the top, like a horn; 午's stops at the top line.",
    drills: [
      { prompt: "我们中＿一起吃饭吧。", en: "Let's have lunch together.", answer: "午", why: "中午 = noon." },
      { prompt: "早上我喝一杯＿奶。", en: "I drink a glass of milk in the morning.", answer: "牛", why: "牛奶 = cow's milk." },
      { prompt: "下＿三点开会。", en: "The meeting is at 3 p.m.", answer: "午", why: "下午 = afternoon." },
    ],
  },
  {
    id: "c-bei-jian", kind: "chars", level: 1, title: "贝 or 见",
    items: [{ zh: "贝", py: "bèi", en: "shell (old money)" }, { zh: "见", py: "jiàn", en: "to see" }],
    tip: "贝 ends with a short dot; 见 ends with a long stroke that bends and hooks up, like legs walking off to see something.",
    drills: [
      { prompt: "明天＿！", en: "See you tomorrow!", answer: "见", why: "明天见 = see you tomorrow." },
      { prompt: "宝＿，该睡觉了。", en: "Sweetheart, it's time for bed.", answer: "贝", why: "宝贝 = treasure; darling." },
    ],
  },
  {
    id: "c-wang-yu", kind: "chars", level: 3, title: "王 or 玉",
    items: [{ zh: "王", py: "wáng", en: "king; a surname" }, { zh: "玉", py: "yù", en: "jade" }],
    tip: "玉 is 王 with a dot: the gem on the king's belt.",
    drills: [
      { prompt: "这是＿经理，我们的新同事。", en: "This is Manager Wang, our new colleague.", answer: "王", why: "王 is a common surname." },
      { prompt: "晚饭我们吃了＿米。", en: "We had corn for dinner.", answer: "玉", why: "玉米 = corn." },
    ],
  },
  {
    id: "c-zai-you", kind: "words", level: 2, title: "再 or 又",
    items: [{ zh: "再", py: "zài", en: "again (not happened yet)" }, { zh: "又", py: "yòu", en: "again (already happened)" }],
    tip: "又 is for a repeat that has already happened; 再 is for one that hasn't happened yet: plans, requests, suggestions.",
    drills: [
      { prompt: "他昨天迟到了，今天＿迟到了。", en: "He was late yesterday, and he's late again today.", answer: "又", why: "The repeat has already happened: 又." },
      { prompt: "这个问题我们明天＿讨论吧。", en: "Let's discuss this again tomorrow.", answer: "再", why: "A repeat that's still to come: 再." },
      { prompt: "请＿说一遍。", en: "Please say it once more.", answer: "再", why: "A request for a repeat: 再.", check: "Fine with 遍 here? (It is used in the 次/遍 set's explanation.)" },
    ],
  },
  {
    id: "c-cong-li", kind: "words", level: 2, title: "从 or 离",
    items: [{ zh: "从", py: "cóng", en: "from (a starting point)" }, { zh: "离", py: "lí", en: "away from (distance)" }],
    tip: "离 measures how far apart two places or times are (A 离 B 很近). 从 marks where something starts (从 A 到 B, 从……来).",
    drills: [
      { prompt: "我家＿公司很近，走路十分钟。", en: "My home is close to the office: ten minutes on foot.", answer: "离", why: "Distance between two places: 离." },
      { prompt: "他是＿上海来的。", en: "He came from Shanghai.", answer: "从", why: "The starting point: 从." },
      { prompt: "现在＿下班还有一个小时。", en: "There's still an hour until the end of work.", answer: "离", why: "Distance in time: 离.", check: "Is 从下班还有一个小时 clearly wrong?" },
    ],
  },
  {
    id: "c-de", kind: "words", level: 2, title: "的 or 得 or 地",
    items: [
      { zh: "的", py: "de", en: "links a description to a noun" },
      { zh: "得", py: "de", en: "links a verb to how well/how much" },
      { zh: "地", py: "de", en: "turns a description into an adverb before a verb" },
    ],
    tip: "Look at what follows: a noun → 的; a verb → 地. Look at what comes before: a verb with a comment on how it went → 得.",
    drills: [
      { prompt: "这是我＿电脑。", en: "This is my computer.", answer: "的", why: "Before a noun: 的." },
      { prompt: "他说汉语说＿很好。", en: "He speaks Chinese very well.", answer: "得", why: "After the verb, saying how well: 得." },
      { prompt: "她高兴＿说：“我通过了！”", en: "She said happily: “I passed!”", answer: "地", why: "Describing how she said it, before the verb: 地." },
    ],
  },
  {
    id: "c-bu-mei", kind: "words", level: 1, title: "不 or 没",
    items: [{ zh: "不", py: "bù", en: "not (now, future, habits, wishes)" }, { zh: "没", py: "méi", en: "did not, have not (past, 有)" }],
    tip: "没 says something didn't happen (or hasn't yet), and negates 有. 不 is for the present, the future, habits and choices.",
    drills: [
      { prompt: "我昨天＿去上班，我病了。", en: "I didn't go to work yesterday; I was ill.", answer: "没", why: "Something that didn't happen: 没." },
      { prompt: "明天是周日，我＿上班。", en: "Tomorrow is Sunday; I'm not working.", answer: "不", why: "The future: 不." },
      { prompt: "对不起，我现在＿有时间。", en: "Sorry, I don't have time right now.", answer: "没", why: "有 is always negated with 没." },
    ],
  },
  {
    id: "c-ci-bian", kind: "words", level: 3, title: "次 or 遍",
    items: [{ zh: "次", py: "cì", en: "time, occurrence (how often)" }, { zh: "遍", py: "biàn", en: "time (one complete pass, start to finish)" }],
    tip: "次 counts how many times something happens. 遍 counts complete runs through something from beginning to end: reading a text, watching a film, saying a sentence.",
    drills: [
      { prompt: "我去过上海三＿。", en: "I've been to Shanghai three times.", answer: "次", why: "Counting visits: 次. A trip isn't something you go through from start to end." },
      { prompt: "这个月我们开了四＿会。", en: "We've had four meetings this month.", answer: "次", why: "Counting occurrences: 次." },
      { prompt: "这个电影太好看了，我又从头到尾看了一＿。", en: "This film is so good I watched it all the way through again.", answer: "遍", why: "从头到尾 stresses the whole run from start to finish: 遍.", check: "Would 又从头到尾看了一次 sound wrong, or just less typical? If 次 is fine, this drill should go." },
    ],
  },
];
