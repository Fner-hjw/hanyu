import type { Reading } from "./types";

/* Beginner readings (HSK 1–3), written within each level's vocabulary
   (checked by scripts/check-levels.mts). */
export const READINGS_BASIC: Reading[] = [
  /* ---------------- HSK 1 ---------------- */
  {
    id: "r1-my-family", title: "My family", titleZh: "我的家", level: 1, genre: "story", work: false,
    text: "我叫王小月，今年二十岁，是大学生。\n我家有五口人：爸爸、妈妈、哥哥、妹妹和我。爸爸是医生，在医院工作。妈妈是老师，在中学工作。哥哥在一个公司上班。妹妹是小学生。\n我们家还有一只猫，它叫“白白”。我们都很喜欢它。",
    glossary: [{ zh: "家", en: "home, family" }, { zh: "口", en: "measure word for family members" }, { zh: "医院", en: "hospital" }, { zh: "上班", en: "to go to work" }, { zh: "只", en: "measure word for animals" }],
    questions: [
      { q: "王小月家有几口人？", options: ["三口", "四口", "五口", "六口"], answer: 2 },
      { q: "王小月的妈妈做什么工作？", options: ["老师", "医生", "学生", "在公司上班"], answer: 0 },
      { q: "“白白”是什么？", options: ["一个人", "一只狗", "一本书", "一只猫"], answer: 3 },
    ],
  },
  {
    id: "r1-my-day", title: "My day", titleZh: "我的一天", level: 1, genre: "story", work: true,
    text: "我每天早上七点起床，七点半吃早饭。我喜欢吃包子，喝牛奶。\n八点我坐出租车去公司。我在一个中国公司工作，我们公司很大。\n中午十二点，我和朋友在饭店吃午饭。下午我很忙。\n六点下班。晚上我在家看书，有时候看电视。十一点睡觉。",
    glossary: [{ zh: "起床", en: "to get up" }, { zh: "早饭", en: "breakfast" }, { zh: "出租车", en: "taxi" }, { zh: "午饭", en: "lunch" }, { zh: "下班", en: "to finish work" }, { zh: "睡觉", en: "to sleep, go to bed" }],
    questions: [
      { q: "他早上几点起床？", options: ["六点", "七点", "七点半", "八点"], answer: 1 },
      { q: "他怎么去公司？", options: ["坐飞机", "坐火车", "坐出租车", "开车"], answer: 2 },
      { q: "他晚上做什么？", options: ["看书、看电视", "去饭店", "去学校", "工作"], answer: 0 },
    ],
  },
  {
    id: "r1-shopping", title: "Shopping on Saturday", titleZh: "星期六去商店", level: 1, genre: "story", work: false,
    text: "星期六上午，我和妈妈去商店买东西。\n商店里人很多。妈妈想买一件衣服，我想买一个新手机。\n这件衣服三百块，不贵。妈妈说：“很漂亮，我要这件。”\n手机太贵了，两千块。我没有买。\n中午，我们在商店里的饭店吃了面条儿，非常好吃。",
    glossary: [{ zh: "商店", en: "shop" }, { zh: "东西", en: "things, stuff" }, { zh: "件", en: "measure word for clothes" }, { zh: "漂亮", en: "pretty" }, { zh: "贵", en: "expensive" }],
    questions: [
      { q: "他们星期六去哪儿了？", options: ["学校", "医院", "公司", "商店"], answer: 3 },
      { q: "妈妈买了什么？", options: ["一件衣服", "一个手机", "面条儿", "一本书"], answer: 0 },
      { q: "“我”买手机了吗？", options: ["买了", "没有买，太贵了", "买了两个", "妈妈买了"], answer: 1 },
    ],
  },
  {
    id: "r1-weather", title: "Today's weather", titleZh: "今天的天气", level: 1, genre: "notice", work: false,
    text: "今天是星期三。北京今天上午天气很好，不冷也不热。下午三点下雨，晚上很冷。\n明天上午还会下雨，下午天气好。\n请大家明天出门的时候多穿衣服。",
    glossary: [{ zh: "天气", en: "weather" }, { zh: "冷", en: "cold" }, { zh: "热", en: "hot" }, { zh: "下雨", en: "to rain" }, { zh: "穿", en: "to wear" }],
    questions: [
      { q: "今天上午天气怎么样？", options: ["很冷", "很热", "下雨", "不冷也不热"], answer: 3 },
      { q: "今天几点下雨？", options: ["下午三点", "上午十点", "晚上八点", "中午十二点"], answer: 0 },
      { q: "明天下午天气怎么样？", options: ["下雨", "很冷", "很好", "下雪"], answer: 2 },
    ],
  },
  {
    id: "r1-note-colleague", title: "A note for a colleague", titleZh: "给同事的话", level: 1, genre: "chat", work: true,
    text: "小李：\n你好！今天下午我去医院看病，不在公司。\n王先生下午四点来公司找我，请你给他打电话，说我明天上午在公司。\n他的电话是八六五三四二七零。\n谢谢你！\n小张",
    glossary: [{ zh: "看病", en: "to see a doctor" }, { zh: "找", en: "to look for" }, { zh: "打电话", en: "to make a phone call" }, { zh: "上午", en: "morning" }],
    questions: [
      { q: "小张今天下午去哪儿？", options: ["去公司", "去医院", "去商店", "回家"], answer: 1 },
      { q: "王先生几点来公司？", options: ["上午十点", "下午三点", "下午四点", "晚上"], answer: 2 },
      { q: "小张想请小李做什么？", options: ["给王先生打电话", "去医院", "买东西", "写字"], answer: 0 },
    ],
  },

  /* ---------------- HSK 2 ---------------- */
  {
    id: "r2-new-job", title: "My new job", titleZh: "我的新工作", level: 2, genre: "story", work: true,
    text: "上个月我开始了一个新工作。公司离我家不远，我每天走路去上班，二十分钟就到了。\n公司里的人都很好。坐在我旁边的人姓高，她已经在这儿工作五年了。我有问题的时候，她经常帮我。\n工作虽然有点儿累，但是很有意思。我希望明年可以去外国工作几个月。",
    glossary: [{ zh: "开始", en: "to begin" }, { zh: "离", en: "distance from" }, { zh: "走路", en: "to walk" }, { zh: "已经", en: "already" }, { zh: "经常", en: "often" }, { zh: "虽然……但是……", en: "although … (but) …" }],
    questions: [
      { q: "“我”怎么去上班？", options: ["坐地铁", "走路", "打车", "坐公交车"], answer: 1 },
      { q: "姓高的人在公司工作多长时间了？", options: ["一个月", "两年", "五年", "十年"], answer: 2 },
      { q: "“我”觉得新工作怎么样？", options: ["有点儿累，但是很有意思", "没意思", "一点儿也不累", "太远了"], answer: 0 },
    ],
  },
  {
    id: "r2-sports-day", title: "Running every morning", titleZh: "每天早上跑步", level: 2, genre: "story", work: false,
    text: "我爷爷今年七十岁了，但是他的身体非常好。\n他每天早上六点起床，去外面跑步。他说：“运动让人快乐。”\n我小时候很少运动，经常觉得累。去年开始，我跟爷爷一起跑步。现在我的身体也好多了，晚上睡得很好。\n星期天，我们还一起去游泳。",
    glossary: [{ zh: "爷爷", en: "grandfather" }, { zh: "身体", en: "health, body" }, { zh: "跑步", en: "to run, jog" }, { zh: "运动", en: "exercise, sport" }, { zh: "游泳", en: "to swim" }],
    questions: [
      { q: "爷爷每天早上做什么？", options: ["游泳", "睡觉", "看书", "跑步"], answer: 3 },
      { q: "“我”从什么时候开始跑步？", options: ["去年", "今年", "小时候", "上个月"], answer: 0 },
      { q: "星期天他们还做什么？", options: ["踢足球", "打篮球", "游泳", "跳舞"], answer: 2 },
    ],
  },
  {
    id: "r2-lost-phone", title: "A lost phone", titleZh: "手机找到了", level: 2, genre: "story", work: false,
    text: "昨天下午，我坐地铁回家。下车的时候，我看了一下包，手机不在里面！我非常不高兴。\n我回到地铁站，问站里工作的人。他说：“有人送来一个手机，是不是你的？”\n我一看，是我的手机！我非常高兴，对他说了很多次“谢谢”。\n现在我出门的时候，经常看看手机在不在。",
    glossary: [{ zh: "下车", en: "to get off" }, { zh: "包", en: "bag" }, { zh: "地铁站", en: "metro station" }, { zh: "送", en: "to bring, deliver" }, { zh: "次", en: "time(s)" }],
    questions: [
      { q: "“我”的手机忘在哪儿了？", options: ["公司", "地铁上", "家里", "饭店"], answer: 1 },
      { q: "手机是谁给“我”的？", options: ["朋友", "妈妈", "地铁站工作的人", "同学"], answer: 2 },
      { q: "现在“我”出门的时候做什么？", options: ["看看手机在不在", "坐出租车", "不拿手机", "给妈妈打电话"], answer: 0 },
    ],
  },

  /* ---------------- HSK 3 ---------------- */
  {
    id: "r3-office-notice", title: "Office notice: lift repairs", titleZh: "通知：电梯检查", level: 3, genre: "notice", work: true,
    text: "同事们：\n这个星期五（3月15日）上午九点到十二点，电梯要检查，这个时候不能用。\n在三层以上工作的同事，请走楼梯，或者早一点儿来公司。如果有客人来公司，请先告诉他们。\n下午一点以后电梯就能用了。谢谢大家！\n办公室\n3月12日",
    glossary: [{ zh: "检查", en: "to inspect" }, { zh: "电梯", en: "lift, elevator" }, { zh: "楼梯", en: "stairs" }, { zh: "或者", en: "or" }, { zh: "客人", en: "guest, visitor" }],
    questions: [
      { q: "电梯什么时候不能用？", options: ["星期五下午", "星期五上午九点到十二点", "星期六和星期天", "3月12日"], answer: 1 },
      { q: "通知让三层以上的同事怎么做？", options: ["在家工作", "坐电梯", "走楼梯或者早一点儿来", "不来上班"], answer: 2 },
      { q: "这个通知是谁写的？", options: ["办公室", "经理", "客人", "电梯公司"], answer: 0 },
    ],
  },
  {
    id: "r3-learning-chinese", title: "How I learn Chinese", titleZh: "我学汉语的方法", level: 3, genre: "essay", work: false,
    text: "我来中国工作已经两年了。刚来的时候，我的汉语很不好，连点菜都很难。\n后来我找到了几个好方法。第一，每天坚持学十个新词，晚上睡觉前复习一遍。第二，经常跟同事聊天儿，不怕说错。第三，在手机上看简单的新闻和节目。\n现在我可以用汉语开会、写邮件了。我觉得学语言最重要的是坚持，而且要多用。",
    glossary: [{ zh: "方法", en: "method" }, { zh: "坚持", en: "to keep at it" }, { zh: "复习", en: "to review" }, { zh: "聊天儿", en: "to chat" }, { zh: "简单", en: "simple" }, { zh: "语言", en: "language" }],
    questions: [
      { q: "“我”在中国工作多长时间了？", options: ["一年", "半年", "三年", "两年"], answer: 3 },
      { q: "“我”每天学几个新词？", options: ["十个", "五个", "二十个", "一百个"], answer: 0 },
      { q: "“我”觉得学语言最重要的是什么？", options: ["去中国", "上课", "坚持和多用", "看书"], answer: 2 },
    ],
  },
  {
    id: "r3-meeting-change", title: "Email: the meeting has moved", titleZh: "邮件：会议改时间", level: 3, genre: "email", work: true,
    text: "张经理：\n您好！因为李总明天上午要去机场接客人，所以原来明天上午十点的会议要改到下午三点，地点还是三层的会议室。\n会议大概需要一个半小时，主要说一说下个月的工作。请您带上这个月的工作总结。\n如果下午三点您没有时间，请在今天下班以前告诉我，我再看看别的时间。\n谢谢！\n小王",
    glossary: [{ zh: "因为……所以……", en: "because … so …" }, { zh: "接", en: "to meet, pick up" }, { zh: "会议", en: "meeting" }, { zh: "地点", en: "place, venue" }, { zh: "大概", en: "about, roughly" }, { zh: "总结", en: "summary, report" }],
    questions: [
      { q: "会议为什么改时间？", options: ["会议室有人用", "李总要去机场接客人", "张经理生病了", "下雨了"], answer: 1 },
      { q: "会议现在是什么时候？", options: ["明天上午十点", "今天下午三点", "明天下午三点", "后天上午"], answer: 2 },
      { q: "张经理要带什么？", options: ["这个月的工作总结", "护照", "电脑", "客人"], answer: 0 },
    ],
  },
];
