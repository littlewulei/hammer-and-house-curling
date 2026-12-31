// Interface text in English and Chinese. English is the default; the
// language button (or L key) switches every label live.

export const STRINGS = {
  en: {
    title: 'HAMMER & HOUSE',
    subtitle: 'Curling at Granite Hall',
    language: 'Language',
    vsAi: 'Play vs AI',
    twoPlayer: 'Two players',
    difficulty: 'AI level',
    ends: 'Ends',
    club: 'Club', pro: 'Pro', champion: 'Champion',
    start: 'Start match', resume: 'Resume match', restart: 'Restart match',
    replayBtn: '↺ Replay', replaying: 'Replaying last shot…', noReplay: 'No shot to replay yet',
    howTo: 'Aim with the mouse · Q/E set the turn · drag back like a slingshot — distance is weight, direction is aim — release to deliver · hold while it slides to sweep',
    end: 'END', hammer: 'HAMMER', score: 'SCORE',
    yourStone: 'Your stone', aiStone: 'AI is thinking…',
    aimHint: 'Drag back like a slingshot: farther = heavier, up/down aims, release to deliver',
    sweepHint: 'Hold to SWEEP!',
    sweeping: 'SWEEPING!',
    turnLeft: 'In-turn', turnRight: 'Out-turn', noTurn: 'No turn',
    weight: 'WEIGHT', turn: 'Turn',
    scores: (team, pts) => `${team} scores ${pts}`,
    blank: 'Blank end — hammer stays',
    foul: 'Free-guard foul! Stones restored.',
    hogged: 'Hogged — stone removed',
    outSide: 'Out the side — stone removed',
    throughBack: 'Through the house — stone removed',
    wins: (team) => `${team} wins the match!`,
    tied: 'Tied — extra end!',
    nextEnd: 'Next end',
    playAgain: 'Play again',
    menu: 'Menu',
    replay: 'Replay (R)',
    stonesLeft: 'stones',
    lastStone: 'Last stone of the end',
    aiPlays: (kind) => `AI calls: ${kind}`,
    youPlay: (kind) => `You played: ${kind}`,
  },
  zh: {
    title: '锤与大本营',
    subtitle: '花岗岩冰壶馆',
    language: '语言',
    vsAi: '对战 AI',
    twoPlayer: '双人对战',
    difficulty: 'AI 难度',
    ends: '局数',
    club: '俱乐部', pro: '职业', champion: '冠军',
    start: '开始比赛', resume: '继续比赛', restart: '重新开始',
    replayBtn: '↺ 回放', replaying: '正在回放上一壶…', noReplay: '还没有可回放的投壶',
    howTo: '移动瞄准 · Q/E 选旋转 · 像弹弓一样往后拉：拉多远定力度、上下定方向，松开投壶 · 壶滑行时按住扫冰',
    end: '局', hammer: '后手', score: '比分',
    yourStone: '你的壶', aiStone: 'AI 思考中…',
    aimHint: '像弹弓往后拉：拉远力度大，上下调方向，松开投壶',
    sweepHint: '按住扫冰！',
    sweeping: '扫冰中！',
    turnLeft: '内旋', turnRight: '外旋', noTurn: '不旋',
    weight: '力度', turn: '旋转',
    scores: (team, pts) => `${team} 得 ${pts} 分`,
    blank: '空局 — 后手不变',
    foul: '自由防守区犯规！恢复原位。',
    hogged: '未过前卫线 — 壶被移除',
    outSide: '侧边出界 — 壶被移除',
    throughBack: '冲过大本营 — 壶被移除',
    wins: (team) => `${team} 赢得比赛！`,
    tied: '平局 — 加赛一局！',
    nextEnd: '下一局',
    playAgain: '再来一局',
    menu: '菜单',
    replay: '回放 (R)',
    stonesLeft: '壶',
    lastStone: '本局最后一壶',
    aiPlays: (kind) => `AI 战术：${kind}`,
    youPlay: (kind) => `你的投壶：${kind}`,
  },
};

export class I18n {
  constructor() {
    this.lang = 'en';
  }
  get t() {
    return STRINGS[this.lang];
  }
  toggle() {
    this.lang = this.lang === 'en' ? 'zh' : 'en';
    return this.lang;
  }
}
