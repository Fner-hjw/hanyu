/* Workplace writing tasks. Each has a realistic situation, the message being answered (if any),
   what the reply must do, and a model answer. Hand-written; native-speaker review recommended. */

export type Register = "formal email" | "work email" | "WeChat" | "document";
export type WritingTask = {
  id: string;
  title: string;
  level: number; // approximate HSK level needed
  register: Register;
  field?: "finance" | "it" | "sales" | "supply" | "legal";
  /** the situation, in English */
  brief: string;
  /** the message you're answering, if any */
  incoming?: { from: string; text: string };
  /** what your text has to do */
  must: string[];
  phrases: string[];
  model: string;
};

export const WRITING_TASKS: WritingTask[] = [
  {
    id: "wt-confirm-meeting", title: "Confirm a meeting time", level: 3, register: "work email",
    brief: "A client asks when you can meet next week to discuss the new project. You are free on Thursday afternoon.",
    incoming: { from: "张经理", text: "您好！关于新项目，我们想下周跟您见面谈一谈。请问您什么时候方便？" },
    must: ["Thank them for the message", "Propose Thursday at 2 p.m.", "Offer an alternative if that doesn't suit", "Close politely"],
    phrases: ["感谢您的来信", "您看……可以吗？", "如果不方便的话", "期待与您见面"],
    model: "张经理您好：\n感谢您的来信！下周四下午两点我有时间，您看可以吗？如果不方便的话，周五上午也可以。\n期待与您见面！\n李明",
  },
  {
    id: "wt-decline-politely", title: "Decline an invitation politely", level: 4, register: "work email",
    brief: "A partner company invites you to speak at their event on the 15th. You have a board meeting that day.",
    incoming: { from: "陈女士", text: "您好！我们公司15号举办行业交流会，想邀请您来做一个二十分钟的发言，不知道您是否有时间？" },
    must: ["Thank them for the invitation", "Say you can't come, with the reason", "Express regret", "Suggest staying in touch or a colleague who could go"],
    phrases: ["非常感谢您的邀请", "很遗憾", "那天正好……", "下次有机会", "我可以推荐……"],
    model: "陈女士您好：\n非常感谢您的邀请！很遗憾，15号那天我正好要参加公司的董事会，没办法过去。我的同事王芳对这个话题也很熟悉，如果需要的话，我可以介绍你们认识。希望下次有机会合作。\n祝交流会圆满成功！\n李明",
  },
  {
    id: "wt-delay-apology", title: "Apologise for a delay", level: 4, register: "formal email", field: "supply",
    brief: "Your shipment to a client will be one week late because a supplier delivered components late.",
    must: ["Apologise", "Explain the reason briefly", "Give the new delivery date", "Say what you're doing to prevent it happening again"],
    phrases: ["非常抱歉", "由于……", "预计……发货", "给您带来不便", "我们会加强……"],
    model: "刘总您好：\n非常抱歉地通知您，由于供应商的零部件晚到了几天，这批货需要推迟一周发货，预计下周三可以发出。给您带来的不便，我们深表歉意。以后我们会加强对供应商的管理，避免类似情况再次发生。\n如有任何问题，请随时联系我。\n李明",
  },
  {
    id: "wt-wechat-late", title: "Tell your team you're running late", level: 2, register: "WeChat",
    brief: "You're stuck in traffic and will be 15 minutes late for the 9:30 team meeting. Message the team group.",
    must: ["Say you'll be late and by how much", "Ask them to start without you", "Keep it short and friendly"],
    phrases: ["不好意思", "堵车了", "大概晚……分钟", "你们先开始吧"],
    model: "不好意思，路上堵车了，我大概晚十五分钟到。你们先开始吧，我到了马上进来！",
  },
  {
    id: "wt-meeting-summary", title: "Write a meeting summary", level: 4, register: "document",
    brief: "Summarise today's project meeting for people who missed it: the launch moves to 10 May, Xiao Wang finishes testing by 30 April, and the budget question goes to the finance director.",
    must: ["Give the meeting topic and date", "List the three decisions clearly", "Say who is responsible for what", "Mention the next step"],
    phrases: ["会议纪要", "主要内容如下", "负责", "截止日期", "下一步"],
    model: "项目会议纪要（4月20日）\n主要内容如下：\n一、产品上线时间推迟到5月10日。\n二、小王负责完成测试，截止日期是4月30日。\n三、预算问题由财务总监决定。\n下一步：下周一再开会确认进度。",
  },
  {
    id: "wt-chase-payment", title: "Chase an overdue payment", level: 5, register: "formal email", field: "finance",
    brief: "A client's invoice of 85,000 yuan was due 20 days ago and hasn't been paid. Write a polite but firm reminder.",
    must: ["Refer to the invoice and amount", "Say the payment is overdue", "Ask them to pay or tell you when they will", "Stay polite"],
    phrases: ["根据合同约定", "截至目前", "尚未收到", "烦请", "如已付款，请忽略此邮件"],
    model: "赵经理您好：\n根据合同约定，金额为八万五千元的发票应于上月底付款，截至目前我们尚未收到这笔款项。烦请您尽快安排付款，或告知预计的付款时间。\n如已付款，请忽略此邮件。谢谢！\n李明",
  },
  {
    id: "wt-ask-leave", title: "Ask your manager for leave", level: 3, register: "WeChat",
    brief: "Message your manager: you'd like to take Friday off for a family matter. Your report is already finished.",
    must: ["Ask for the day off", "Give the reason briefly", "Reassure them your work is covered"],
    phrases: ["想请一天假", "家里有点事", "报告已经完成了", "有急事可以给我打电话"],
    model: "王经理，您好！我周五家里有点事，想请一天假，可以吗？报告已经完成了，发到您邮箱了。有急事可以随时给我打电话。谢谢！",
  },
  {
    id: "wt-bug-report", title: "Report a system problem to IT", level: 4, register: "work email", field: "it",
    brief: "Since this morning you can't log in to the finance system; it shows 'password error' even though your password is right. Colleagues have the same problem.",
    must: ["Describe the problem and when it started", "Say what you've already tried", "Say it affects others too", "Ask for help and say it's urgent"],
    phrases: ["从今天早上开始", "一直显示", "我已经试过……", "其他同事也……", "麻烦尽快处理"],
    model: "技术支持您好：\n从今天早上开始，我登录不了财务系统，一直显示“密码错误”，但是我的密码是对的。我已经试过重新启动电脑，还是不行。其他同事也有同样的问题。月底要结账，麻烦尽快处理，谢谢！\n李明（财务部）",
  },
  {
    id: "wt-quote-reply", title: "Reply to a price request", level: 4, register: "work email", field: "sales",
    brief: "A potential customer asks for a quote for 500 units. Your price is 120 yuan per unit; orders over 300 get 5% off; delivery takes two weeks.",
    incoming: { from: "孙先生", text: "您好，我们想订购你们的产品五百个，请问价格是多少？多长时间能发货？" },
    must: ["Thank them for their interest", "Give the unit price and the discount", "Give the delivery time", "Invite them to ask questions or place the order"],
    phrases: ["感谢您对我们产品的关注", "单价", "超过……可以打九五折", "下单后……发货", "欢迎随时联系"],
    model: "孙先生您好：\n感谢您对我们产品的关注！产品单价是一百二十元，订购超过三百个可以打九五折。下单后两周内发货。如果有任何问题，欢迎随时联系我。\n李明",
  },
  {
    id: "wt-contract-change", title: "Ask to change a contract clause", level: 5, register: "formal email", field: "legal",
    brief: "Reviewing a supplier contract, you want the payment term changed from 30 to 60 days, and a late-delivery penalty of 1% per week added.",
    must: ["Say you've reviewed the contract", "Request the two changes clearly", "Give a short reason", "Ask for a revised version"],
    phrases: ["我们仔细审阅了合同", "建议将……改为……", "增加一条", "违约金", "请提供修改后的版本"],
    model: "周律师您好：\n我们仔细审阅了合同，有两点修改意见：一、建议将付款期限由三十天改为六十天，以符合我们公司的付款流程；二、增加一条：如果延期交货，每周按合同金额的百分之一支付违约金。\n请提供修改后的版本，谢谢！\n李明",
  },
  {
    id: "wt-thank-colleague", title: "Thank a colleague", level: 2, register: "WeChat",
    brief: "A colleague from another department stayed late yesterday to help you finish a presentation. Thank them.",
    must: ["Thank them specifically", "Say how it helped", "Offer to return the favour"],
    phrases: ["太感谢你了", "昨天帮我", "要不是你……", "下次请你吃饭"],
    model: "小陈，太感谢你了！昨天你帮我准备报告到那么晚，今天汇报很顺利，领导很满意。下次请你吃饭！",
  },
  {
    id: "wt-introduce-yourself", title: "Introduce yourself to a new team", level: 3, register: "work email",
    brief: "You've just joined the Shanghai office as a project manager. Introduce yourself to the team by email.",
    must: ["Say who you are and your new role", "Mention your background briefly", "Say you look forward to working together", "Invite them to come and talk"],
    phrases: ["大家好", "我是新来的……", "以前在……工作", "以后请多关照", "欢迎随时来找我"],
    model: "大家好！\n我是新来的项目经理李明，以前在北京的一家科技公司工作了五年。很高兴加入上海团队，期待和大家一起合作。我的工位在三楼，欢迎随时来找我聊天。以后请多关照！\n李明",
  },
  {
    id: "wt-reschedule", title: "Move a meeting", level: 3, register: "work email",
    brief: "You need to move tomorrow's 10 a.m. meeting with a supplier because of an urgent internal meeting. Propose the afternoon instead.",
    must: ["Apologise for the change", "Say why briefly", "Propose a new time", "Ask them to confirm"],
    phrases: ["很抱歉", "临时有急事", "能不能改到……", "请您确认一下"],
    model: "吴经理您好：\n很抱歉，明天上午公司临时有一个紧急会议，我们原定十点的会议能不能改到下午三点？请您确认一下，谢谢！\n李明",
  },
  {
    id: "wt-status-update", title: "Give your manager a project update", level: 4, register: "work email",
    brief: "Update your manager: the design is finished, development is 70% done, testing starts next Monday, and one risk is that the client may change requirements again.",
    must: ["Summarise progress in order", "Give the next milestone", "Name the risk", "Say what you plan to do about it"],
    phrases: ["向您汇报一下", "目前", "已经完成", "预计", "风险", "我们打算……"],
    model: "王总您好：\n向您汇报一下项目进度：目前设计已经全部完成，开发完成了百分之七十，预计下周一开始测试。现在的主要风险是客户可能还会修改需求，我们打算本周和客户开一次会，把需求最终确定下来。\n李明",
  },
  {
    id: "wt-complaint-reply", title: "Answer a customer complaint", level: 5, register: "formal email", field: "sales",
    brief: "A customer complains that the product arrived damaged. Apologise, offer a free replacement within three days, and ask for a photo for your records.",
    incoming: { from: "郑女士", text: "你好，我昨天收到的货包装破了，里面的产品也坏了。这样的质量让我很失望。" },
    must: ["Apologise sincerely", "Offer a free replacement and when", "Ask for a photo", "Thank them for their patience"],
    phrases: ["非常抱歉", "给您带来了不好的体验", "免费为您更换", "麻烦您拍一张照片", "感谢您的理解"],
    model: "郑女士您好：\n非常抱歉，给您带来了不好的体验！我们会免费为您更换新的产品，三天内寄出。麻烦您拍一张产品和包装的照片发给我们，方便我们改进包装。感谢您的理解和耐心！\n客服部 李明",
  },
];
