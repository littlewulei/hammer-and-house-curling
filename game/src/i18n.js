// Interface text.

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
    howTo: 'Aim with the mouse · Q/E set the turn · drag back like a slingshot — distance is weight, direction is aim — release to deliver · tap rapidly while it slides to sweep harder',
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
  }
};

export class I18n {
  constructor() {
    this.lang = 'en';
  }
  get t() {
    return STRINGS[this.lang];
  }
  toggle() {
    return this.lang;
  }
}
