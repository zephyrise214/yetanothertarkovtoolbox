// quest-extra.js — 手工补充任务数据（源：eftarkov.com/task/6afff81825e7cd0e1237ed7f，2026-12-28 更新；对照 Fandom / tarkov.help）
var QUEST_EXTRAS = {
  tasks: [{
    id: "6afff81825e7cd0e1237ed7f",
    i: 544,
    zh: "无人全身而退",
    en: "No One Walks Away from This Business",
    trader: 6,
    maps: [2, 5],
    noMap: false,
    lvl: 1,
    ll: 2,
    core: false,
    kappa: false,
    dspt: false,
    arena: false,
    pve: true,
    faction: "ANY",
    prereq: [],
    unlocks: [],
    obj: [
      ["在海关使用 MS2000 标记器标记拖车停车场撤离点", "", 0],
      ["在海岸线使用 MS2000 标记器标记通往海关的路撤离点", "", 0],
      ["找到并获取 GPS 标出的 Ragman 货箱", "", 0],
      ["上交箱子", "", 0],
      ["在海岸线的别墅区和疗养院内消灭 Scav 10 名", "", 1]
    ],
    exp: 10000,
    roubles: 150000,
    rep: 0.25,
    repTrader: "Ragman",
    hint: "",
    brief: "兄弟，我最欣赏的就是你办事靠谱。不过刚刚发生了一件他妈的让人很不爽的事！ 我在整个塔科夫布置了一套GPS追踪系统，供我的手下还有像你这样的雇佣兵使用，方便掌握动向，也能防止各个小队迷路。 可有几个忘恩负义的混蛋，不但不知道感恩，居然还敢在我自己的运输路线上黑我的货！这帮家伙还挺会要花招，故意制造迷路和遭遇袭击的假象。你敢信？不过我早就料到可能会有这种事，所以偷偷在货箱里多放了一个追踪器。现在他们那点小把戏，我全都知道了。 他们沿着我规划的路线，从海关一路走到海岸线，途中还摧毁了沿途的追踪器。结果他们根本没去走私者营地，而是跑去找Sanitar，想把我的货卖给他！现在这帮家伙还藏在那附近。 干出这种事，就必须付出代价。能帮我个忙吗？把货拿回来，给那些叛徒一点教训，再把沿途被毁的GPS追踪器换掉。",
    upd: "2026-12-28",
    keys: ["别墅后门钥匙"],
    items: [
      {name: "MS2000指示器 X 2", tags: ["任务需要用到此物品", "Ragman LL1", "Therapist LL1", "Prapor LL1"], fir: false}
    ],
    start: [
      {name: "MS2000指示器 X 3", tags: ["接受任务后通过邮件领取"]}
    ],
    collect: [
      {name: "Case with Ragman's goods X 1", tags: ["任务物品"], fir: true}
    ],
    rewards: [
      {kind: "商人好感", values: ["Ragman +0.25"]},
      {kind: "经验值", values: ["+10,000 EXP"]},
      {kind: "游戏币", values: ["+150,000 ₽"]}
    ],
    dialogDone: "",
    dialogFail: ""
  }],
  tree: {
    "6afff81825e7cd0e1237ed7f": {
      p: [],
      pa: [],
      a: [{n: 2, ll: "LL2", pool: [
        "5ae448e586f7744dcf0c2a67",
        "5ae4498786f7744bde357695",
        "5ae449d986f774453a54a7e1",
        "5b478d0f86f7744d190d91b5",
        "638fcd23dc65553116701d33",
        "639135a7e705511c8a4a1b78",
        "65734c186dc1e402c80dc19e",
        "65802b627b44fa5e14638899",
        "675c085d59b0575973005f52"
      ]}]
    }
  }
};
