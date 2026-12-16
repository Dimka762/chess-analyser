// ==========================================================================
// road1500.js — Розділ «Шлях до 1500» (Етап 1)
// Режими: Анти-зівок, Дотисни бота (+5/+7), Матові патерни й тихі ходи,
// Тренажер плану + система без повторів (road1500_seen) + state під Етап 2
// ==========================================================================

const SEEN_KEY = 'road1500_seen';
const PIECE_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// --------------------------------------------------------------------------
// 1. ВБУДОВАНІ РЕЗЕРВНІ ПОЗИЦІЇ (усі перевірені на легальність і коректність)
// --------------------------------------------------------------------------

const ANTI_BLUNDER_RESERVE = [
  {
    id: 'ab_01',
    title: 'Матова батарея на g2',
    fen: 'r4rk1/pbpp1ppp/1p2pn2/6q1/3P4/2NBP3/PPPN1PPP/R2Q1RK1 w - - 2 10',
    lastOpponentMove: { from: 'd8', to: 'g5' },
    threatSquares: ['g2', 'g1'],
    threatText: 'Чорні зіграли Фg5 — разом зі слоном b7 вони загрожують матом Фxg2#!',
    solutions: ['g2g3', 'd2f3', 'e3e4', 'd3e4'],
    solutionText: 'Точно! Ти вчасно помітив мат на g2 і надійно захистив або перекрив загрозу.'
  },
  {
    id: 'ab_02',
    title: 'Мат по останній горизонталі',
    fen: '3r2k1/R4ppp/p3p3/1p6/8/1P2P3/P4PPP/6K1 w - - 1 24',
    lastOpponentMove: { from: 'f8', to: 'd8' },
    threatSquares: ['d1', 'g1'],
    threatText: 'Чорна тура зайняла відкриту лінію d і загрожує матом Тd1# по останній горизонталі!',
    solutions: ['g2g3', 'h2h3', 'g1f1', 'a7d7'],
    solutionText: 'Чудово! Кватирка (g3/h3), відхід короля або перекриття по лінії d рятують від мату.'
  },
  {
    id: 'ab_03',
    title: 'Загроза мату на h2',
    fen: 'r1b2rk1/ppp2ppp/3qp3/3p4/3P2n1/2PBP3/PP1NNPPP/R2Q1RK1 w - - 4 11',
    lastOpponentMove: { from: 'f6', to: 'g4' },
    threatSquares: ['h2', 'g1'],
    threatText: 'Кінь g4 і ферзь d6 створили атаку на пункт h2 — загрожує миттєвий мат Фxh2#!',
    solutions: ['e2f4', 'e2g3', 'g2g3', 'f2f4'],
    solutionText: 'Правильно! Ти прикрив h2 або перекрив матову діагональ b8-h2.'
  },
  {
    id: 'ab_04',
    title: 'Вилка конем на c2',
    fen: 'r1bqk2r/pp2bppp/4pn2/3p4/1n1P4/2NBPN2/PP3PPP/R1BQK2R w KQkq - 2 9',
    lastOpponentMove: { from: 'c6', to: 'b4' },
    threatSquares: ['c2', 'd3'],
    threatText: 'Кінь b4 загрожує вилкою Кxc2+ (королю й турі a1) та нападає на слона d3!',
    solutions: ['d3b1', 'd3b5', 'e1g1', 'a2a3'],
    solutionText: 'Молодець! Ти помітив загрозу коня b4 і нейтралізував її.'
  },
  {
    id: 'ab_05',
    title: 'Атака на незахищеного пішака b7',
    fen: 'r2qk2r/ppp1bppp/2n1pn2/3p1b2/3P4/1Q2PN2/PP3PPP/RNB1KB1R b KQkq - 3 8',
    lastOpponentMove: { from: 'd1', to: 'b3' },
    threatSquares: ['b7'],
    threatText: 'Білий ферзь вийшов на b3 і прямо атакує незахищеного пішака b7!',
    solutions: ['a8b8', 'c6a5', 'd8c8', 'd8b8'],
    solutionText: 'Точно! Ти надійно захистив пункт b7 до того, як ферзь суперника прорвався в тил.'
  },
  {
    id: 'ab_06',
    title: 'Батарея на слабкий пункт f2',
    fen: 'r1b1k2r/pppp1ppp/1qn2n2/2b1p3/4P3/2NP1N2/PPP2PPP/R1BQKB1R w KQkq - 3 6',
    lastOpponentMove: { from: 'd8', to: 'b6' },
    threatSquares: ['f2'],
    threatText: 'Ферзь b6 і слон c5 націлилися на f2 — загрожує Сxf2+ із втратою рокіровки та пішака!',
    solutions: ['d1d2', 'd1e2', 'c1e3', 'c3a4'],
    solutionText: 'Супер! Ти захистив пункт f2 або контратакував слона c5.'
  },
  {
    id: 'ab_07',
    title: 'Батарея Фe4 + Сd3 на h7',
    fen: 'r1bq1rk1/ppp2ppp/2n1p3/3p4/4Q3/2PB4/PP3PPP/R1B2RK1 b - - 1 12',
    lastOpponentMove: { from: 'd1', to: 'e4' },
    threatSquares: ['h7', 'g8'],
    threatText: 'Білі створили матову батарею Фe4 + Сd3 і загрожують миттєвим матом Фxh7#!',
    solutions: ['f7f5', 'g7g6'],
    solutionText: 'Відмінно! Ходом f5 або g6 ти перекрив діагональ і врятував короля.'
  },
  {
    id: 'ab_08',
    title: 'Атака ферзя й слона на h2',
    fen: 'r1b2rk1/ppp2ppp/2nb4/3p4/3P3q/2P5/PP1N1PPP/R1BQ1RK1 w - - 3 12',
    lastOpponentMove: { from: 'd8', to: 'h4' },
    threatSquares: ['h2', 'g1'],
    threatText: 'Ферзь h4 разом зі слоном d6 загрожують миттєвим матом Фxh2#!',
    solutions: ['d2f3', 'g2g3', 'f2f4', 'h2h3'],
    solutionText: 'Чітко! Ти вчасно прикрив пункт h2 і зупинив матову атаку.'
  },
  {
    id: 'ab_09',
    title: 'Мат на f7 ферзем і слоном',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 4 4',
    lastOpponentMove: { from: 'd1', to: 'f3' },
    threatSquares: ['f7', 'e8'],
    threatText: 'Білий ферзь f3 приєднався до слона c4 — загрожує дитячий мат Фxf7#!',
    solutions: ['e8g8', 'd8e7', 'd7d5'],
    solutionText: 'Влучно! Рокіровка, Фe7 або перекриття діагоналі d5 одразу знімають мат на f7.'
  },
  {
    id: 'ab_10',
    title: 'Напад конем на ферзя c2',
    fen: 'r1bq1rk1/ppp2ppp/3p1n2/4p3/3nP3/2NPBN2/PPQ2PPP/R3KB1R w KQ - 4 9',
    lastOpponentMove: { from: 'c6', to: 'd4' },
    threatSquares: ['c2'],
    threatText: 'Чорний кінь стрибнув на d4 і прямо атакує твого ферзя на c2!',
    solutions: ['c2d2', 'c2d1', 'c2a4', 'c2b1', 'e3d4', 'f3d4'],
    solutionText: 'Правильно! Ти не проґавив напад коня на ферзя c2.'
  }
];

const CONVERT_BOT_RESERVE = [
  {
    id: 'cb_01',
    side: 'w',
    title: 'Зайва тура, слабка 1-ша горизонталь (+5)',
    fen: '4r1k1/5ppp/p3p3/1p6/3P4/1P2P3/P4PPP/R1R3K1 w - - 0 25',
    tip: 'У тебе зайва тура, але король замкнений на g1! Спочатку зроби кватирку або розміняй тури.'
  },
  {
    id: 'cb_02',
    side: 'w',
    title: 'Ферзь і тура проти ферзя (+5)',
    fen: '6k1/5ppp/4p3/1q6/3Q4/4P3/5PPP/2R3K1 w - - 0 28',
    tip: 'Зайва тура, але ферзь чорних чатує на вічний шах і мат по 1-й. Прикрий короля і розміняй ферзів!'
  },
  {
    id: 'cb_03',
    side: 'w',
    title: 'Дві тури і слон проти тури (+8)',
    fen: '3r2k1/5ppp/p2p4/8/4B3/4P3/5PPP/R4RK1 w - - 0 27',
    tip: 'Велика перевага, але остерігайся мату по 1-й горизонталі! Зроби кватирку й захопи відкриту лінію.'
  },
  {
    id: 'cb_04',
    side: 'w',
    title: 'Ферзь і дві легкі фігури проти ферзя (+6)',
    fen: '6k1/5ppp/p3p3/3q4/2B1N3/1Q2P3/5PPP/6K1 w - - 0 30',
    tip: 'У тебе +6 (слон і кінь), але чорний ферзь активний. Міняй ферзів і не забудь про безпеку короля.'
  },
  {
    id: 'cb_05',
    side: 'b',
    title: 'Чорними: зайва тура проти ферзя й тури (+5)',
    fen: '2rr2k1/5ppp/4p3/8/3q4/4P3/5PPP/2Q2RK1 b - - 0 29',
    tip: 'Граєш чорними із зайвою турою. Обережно з 8-ю горизонталлю — зроби кватирку і міняй важкі фігури.'
  },
  {
    id: 'cb_06',
    side: 'w',
    title: 'Зайва тура + прохідний пішак (+6)',
    fen: '3r2k1/5ppp/8/1P6/8/8/5PPP/R2R2K1 w - - 0 32',
    tip: 'У тебе +6, але король на g1 без кватирки. Один необережний хід турою — і отримаєш Тd1#!'
  },
  {
    id: 'cb_07',
    side: 'w',
    title: 'Зайві тура й кінь при ферзях (+8)',
    fen: '4r1k1/5ppp/p2q4/8/2N5/1P2P3/P4PPP/R1QR2K1 w - - 0 26',
    tip: 'Величезна перевага, але ферзь і тура суперника ще живі. Захисти 1-шу горизонталь і форсуй розміни!'
  },
  {
    id: 'cb_08',
    side: 'b',
    title: 'Чорними: ферзь + слон + кінь проти ферзя (+6)',
    fen: '6k1/4qppp/3bpn2/8/1Q6/4P3/5PPP/6K1 b - - 0 31',
    tip: 'У тебе +6, але білий ферзь на b4 стріляє на 8-му горизонталь. Не дай шаху на b8!'
  },
  {
    id: 'cb_09',
    side: 'w',
    title: 'Ферзь і пішак проти тури (+5)',
    fen: '3r2k1/5pp1/4p3/8/3P4/4P3/5PPP/3Q2K1 w - - 0 34',
    tip: 'Ферзь і зайвий пішак проти тури. Обережно з патом наприкінці та не підстав ферзя на зв’язку!'
  },
  {
    id: 'cb_10',
    side: 'w',
    title: 'Дві тури і слон проти ферзя (+5)',
    fen: '6k1/5ppp/4p3/2q5/3PB3/4P3/5PPP/2RR2K1 w - - 0 30',
    tip: 'Тримай фігури захищеними від подвійних ударів ферзя й веди партію до чистого мату!'
  }
];

const MATE_RESERVE = [
  {
    id: 'mp_m1_1', theme: 'mateIn1', rating: 900,
    fen: '6k1/5ppp/8/8/8/5Q2/5PPP/4R1K1 w - - 0 1',
    solution: ['e1e8'], hint: 'Остання горизонталь чорних зовсім не захищена.'
  },
  {
    id: 'mp_m1_2', theme: 'mateIn1', rating: 950,
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solution: ['h5f7'], hint: 'Слон c4 підтримує ферзя для удару на f7.'
  },
  {
    id: 'mp_m1_3', theme: 'mateIn1', rating: 1000,
    fen: '6rk/6pp/7N/8/8/8/5PPP/6K1 w - - 0 1',
    solution: ['h6f7'], hint: 'Класичний задушений мат конем!'
  },
  {
    id: 'mp_m2_1', theme: 'mateIn2', rating: 1100,
    fen: '2r3k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    solution: ['e2e8', 'c8e8', 'e1e8'], hint: 'Жертва ферзя заманює туру на e8 і звільняє лінію для мату!'
  },
  {
    id: 'mp_m2_2', theme: 'mateIn2', rating: 1150,
    fen: '5rk1/5p1p/5P2/8/8/7Q/5PPP/6K1 w - - 0 1',
    solution: ['h3g4', 'g8h8', 'g4g7'], hint: 'Пішак f6 вже відрізав короля — дай шах ферзем, щоб зайти на g7!'
  },
  {
    id: 'mp_m2_3', theme: 'mateIn2', rating: 1200,
    fen: '4r2k/4N1pp/8/7Q/8/4R3/5PPP/6K1 w - - 0 1',
    solution: ['h5h7', 'h8h7', 'e3h3'], hint: 'Мат Анастасії: кінь e7 забирає g8 і g6 — пожертвуй ферзя на h7!'
  },
  {
    id: 'mp_br_1', theme: 'backRankMate', rating: 950,
    fen: '5rk1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1',
    solution: ['e2e8', 'f8e8', 'e1e8'], hint: 'Подвоєні тури по лінії e пробивають останню горизонталь!'
  },
  {
    id: 'mp_br_2', theme: 'backRankMate', rating: 1050,
    fen: '3r2k1/5ppp/4p3/8/8/4P3/5PPP/6K1 b - - 0 1',
    solution: ['d8d1'], hint: 'Білий король без кватирки — вдар по 1-й горизонталі!'
  },
  {
    id: 'mp_br_3', theme: 'backRankMate', rating: 1150,
    fen: '4r1k1/5ppp/8/8/8/8/4qPPP/R3R1K1 b - - 0 1',
    solution: ['e2e1', 'a1e1', 'e8e1'], hint: 'Заманюй туру a1 на e1 жертвою ферзя — і мат по 1-й горизонталі!'
  },
  {
    id: 'mp_qm_1', theme: 'quietMove', rating: 1150,
    fen: '5rk1/5p1p/5Bp1/8/8/7Q/5PPP/6K1 w - - 0 1',
    solution: ['h3h6'], hint: 'Не потрібен шах! Зроби тихий хід ферзем, створюючи невідворотний мат на g7.'
  },
  {
    id: 'mp_qm_2', theme: 'quietMove', rating: 1200,
    fen: '7k/6p1/5K2/8/8/8/1Q6/8 w - - 0 1',
    solution: ['f6f7'], hint: 'Тихий хід королем створює цугцванг і невідворотний мат на g7!'
  },
  {
    id: 'mp_qm_3', theme: 'quietMove', rating: 1250,
    fen: '6nk/8/6Kp/8/2B5/8/8/3R4 w - - 0 1',
    solution: ['d1d8'], hint: 'Тихий хід турою зв’язує коня на g8 — чорні в цугцвангу перед Тxg8#!'
  }
];

const PLAN_TRAINER_BANK = [
  {
    id: 'pl_01', side: 'w',
    title: 'Покращення найгіршої фігури (Італійка)',
    fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 1 7',
    options: [
      'Завершити розвиток і підключити пасивного коня b1 (маршрут Кbd2-f1-g3)',
      'Одразу кинути пішаків f4-g4 від власного короля',
      'Розміняти активного слона c4 на коня c6 без потреби',
      'Відійти королем у кут на h1'
    ],
    correctIndex: 0,
    validMoves: ['b1d2'],
    moveHint: 'Зроби хід найгіршою фігурою ферзевого флангу.',
    explanation: 'У тихій Італійці кінь b1 стоїть на початковій клітинці. Класичний план — Кbd2, Тe1 і переведення Кf1-g3.'
  },
  {
    id: 'pl_02', side: 'w',
    title: 'Захоплення відкритих ліній турами',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/8/8/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 12',
    options: [
      'Відвести слона d3 назад на b1, щоб не заважав',
      'Захопити відкриту лінію «c» або «d» турою, з’єднавши важкі фігури',
      'Посунути крайнього пішака a2-a4 без підтримки',
      'Поставити ферзя на край дошки h5'
    ],
    correctIndex: 1,
    validMoves: ['a1c1', 'f1d1', 'd1e2'],
    moveHint: 'Виведи туру на відкриту центральну лінію (c1 або d1) або з’єднай тури Фe2.',
    explanation: 'Коли центр відкритий, головний принцип мітельшпілю — першим зайняти відкриті лінії c і d турами!'
  },
  {
    id: 'pl_03', side: 'w',
    title: 'Спрощення при зайвому матеріалі',
    fen: '3r2k1/5ppp/p3p3/1p1q4/3Q4/1P2P3/P4PPP/2R2BK1 w - - 0 26',
    options: [
      'Уникати будь-яких розмінів і шукати мат лише ферзем',
      'Віддати слона f1 за пішака a6',
      'Розміняти ферзів, щоб перейти у легко виграний ендшпіль із зайвим слоном',
      'Залишити короля на g1 і піти ферзем на a7'
    ],
    correctIndex: 2,
    validMoves: ['d4d5'],
    moveHint: 'Проведи вигідний розмін ферзів прямо в центрі!',
    explanation: 'Коли ти попереду на цілу фігуру, розмін ферзів (Фxd5) гасить усю контргру суперника й перетворює реалізацію на техніку.'
  },
  {
    id: 'pl_04', side: 'w',
    title: 'Безпека короля: кватирка в туровому ендшпілі',
    fen: '3r2k1/pp3ppp/2p5/8/8/2P5/PP3PPP/3R2K1 w - - 0 24',
    options: [
      'Зробити кватирку для короля (h3/g3) або розміняти тури, знявши загрозу 1-ї горизонталі',
      'Негайно повести пішака a2-a4 для атаки на ферзевому фланзі',
      'Відійти турою з лінії d на a1',
      'Зіграти f2-f4, послаблюючи діагональ короля'
    ],
    correctIndex: 0,
    validMoves: ['g2g3', 'h2h3', 'd1d8', 'g1f1'],
    moveHint: 'Дай королю повітря на g3/h3, підведи короля або розміняй туру d8.',
    explanation: 'У турових ендшпілях із відкритою лінією безпека 1-ї горизонталі — пріоритет №1.'
  },
  {
    id: 'pl_05', side: 'b',
    title: 'Підрив бази пішакового ланцюга (Французький захист)',
    fen: 'rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3',
    options: [
      'Закрити позицію ходом ...f5, послаблюючи поле e5',
      'Підірвати базу пішакового ланцюга білих d4 ходом ...c5',
      'Вивести слона на d7, закривши ферзя',
      'Піти королем на e7'
    ],
    correctIndex: 1,
    validMoves: ['c7c5'],
    moveHint: 'Вдар пішаком по основі білого центру (d4)!',
    explanation: 'Правило Німцовича: проти закритого пішакового ланцюга d4-e5 бий по його базі ходом ...c5!'
  },
  {
    id: 'pl_06', side: 'w',
    title: 'Атака пішакової меншості (Карлсбад)',
    fen: 'r2q1rk1/pp1nbppp/2p1pn2/3p2B1/3P4/2NBPN2/PPQ2PPP/R4RK1 w - - 2 11',
    options: [
      'Пожертвувати слона на h7 без підтримки фігур',
      'Зіграти g2-g4, розкриваючи власного короля',
      'Підготувати атаку пішакової меншості на ферзевому фланзі (Тab1 + b4-b5)',
      'Відвести коня c3 назад на b1'
    ],
    correctIndex: 2,
    validMoves: ['a1b1', 'a2a3', 'f1b1'],
    moveHint: 'Підготуй просування b2-b4 (Тab1, Тfb1 або a3).',
    explanation: 'У Карлсбадській структурі (d4 проти c6-d5) класичний план білих — Тab1 + b4-b5, щоб створити слабкість на c6!'
  },
  {
    id: 'pl_07', side: 'w',
    title: 'Зайняття вічного форпосту для коня',
    fen: 'r2q1rk1/pp2bppp/2np1n2/4p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 9',
    options: [
      'Поставити коня на слабке центральне поле d5 (форпост)',
      'Розміняти слона c4 на пішака f7',
      'Зіграти a2-a3 і пасивно чекати',
      'Повернути коня f3 на e1'
    ],
    correctIndex: 0,
    validMoves: ['c3d5'],
    moveHint: 'Стрибни конем на ключову клітинку в центрі, яку чорні не можуть атакувати пішаками!',
    explanation: 'Після ...d6 та ...e5 поле d5 стало діркою в таборі чорних. Кінь на d5 домінує в центрі!'
  },
  {
    id: 'pl_08', side: 'w',
    title: 'Прорив у центрі e4 (Система Коллі)',
    fen: 'r1bq1rk1/pp2bppp/2n1pn2/2pp4/3P4/2PBPN2/PP1N1PPP/R1BQ1RK1 w - - 2 9',
    options: [
      'Затиснутися на ферзевому фланзі ходом b2-b3 без плану',
      'Підготувати й провести прорив у центрі e3-e4 (або dxc5 / Тe1), відкриваючи слона c1',
      'Відступити слоном d3 назад на e2',
      'Піти королем на h1'
    ],
    correctIndex: 1,
    validMoves: ['e3e4', 'd4c5', 'f1e1'],
    moveHint: 'Проведи центральний прорив e4 або підготуй його ходом dxc5 / Тe1.',
    explanation: 'Головна проблема білих у структурах d4-e3 — пасивний слон c1. Прорив e4 миттєво вводить його в гру!'
  },
  {
    id: 'pl_09', side: 'b',
    title: 'Безпека короля замість ранніх авантюр',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 b kq - 0 5',
    options: [
      'Кинутися в атаку ходом ...Ng4, коли король ще в центрі',
      'Посунути крайнього пішака ...h5',
      'Сховати короля в рокіровку або зміцнити центр ходом ...d6',
      'Піти ферзем на e7, закривши слона'
    ],
    correctIndex: 2,
    validMoves: ['e8g8', 'd7d6'],
    moveHint: 'Зроби рокіровку (O-O) або зміцни e5 ходом d6.',
    explanation: 'Поки твій король у центрі, не починай флангові наскоки! Рокіровка вводить туру в гру й убезпечує короля.'
  },
  {
    id: 'pl_10', side: 'w',
    title: 'Удар по центру проти затриманого короля',
    fen: 'r1bqk2r/ppp2ppp/2np4/2b1p3/2B1P3/2P2N2/PP3PPP/RNBQ1RK1 w kq - 0 7',
    options: [
      'Розкрити центр ходом d2-d4, поки чорний король ще на e8',
      'Закрити гру ходом d2-d3 і перейти до повільних маневрів',
      'Зіграти h2-h3 про всяк випадок',
      'Відвести слона c4 назад на b3'
    ],
    correctIndex: 0,
    validMoves: ['d2d4'],
    moveHint: 'Вдар пішаком по центру, поки король суперника не встиг рокіруватися!',
    explanation: 'Коли твій король уже в безпеці, а король суперника застряг на e8 — розкривай лінії в центрі ходом d4!'
  },
  {
    id: 'pl_11', side: 'w',
    title: 'Активація короля в ендшпілі',
    fen: '8/5ppp/4k3/4p3/4P3/8/5PPP/6K1 w - - 0 35',
    options: [
      'Стояти королем на g1 і штовхати крайнього пішака h2-h4',
      'Негайно вести свого короля в центр дошки (Крf1-e2-d3)',
      'Рухати пішака f2-f4, послаблюючи структуру',
      'Загнати короля в кут h1'
    ],
    correctIndex: 1,
    validMoves: ['g1f1', 'g1f2'],
    moveHint: 'В ендшпілі король — бойова фігура! Веди його до центру.',
    explanation: 'У пішаковому ендшпілі активність короля вирішує все. Крf1/Крf2 одразу наближає короля до центру.'
  },
  {
    id: 'pl_12', side: 'b',
    title: 'Контргра по напіввідкритій лінії «c» (Сицилійка)',
    fen: 'r2q1rk1/pp2bppp/2np1n2/4p3/4P3/1NN1B3/PPP2PPP/R2QKB1R b KQ - 3 9',
    options: [
      'Піти пішаком ...h5 на королівському фланзі',
      'Відвести коня c6 назад на b8',
      'Вивести туру на напіввідкриту лінію «c» (...Тc8) або активізувати слона ...Сe6',
      'Відвести коня f6 назад на e8'
    ],
    correctIndex: 2,
    validMoves: ['a8c8', 'c8e6'],
    moveHint: 'Постав туру на головну сицилійську лінію «c» або виведи слона c8.',
    explanation: 'У Сицилійському захисті лінія «c» — головна магістраль чорних. ...Тc8 і ...Сe6 готують активну контргру!'
  },
  {
    id: 'pl_13', side: 'w',
    title: 'Блокада ізольованого пішака суперника',
    fen: 'r2q1rk1/pp3ppp/2n1pn2/3p4/8/2NB1N2/PP3PPP/R2Q1RK1 w - - 0 13',
    options: [
      'Взяти під контроль поле d4 перед ізольованим пішаком d5 і поставити важкі фігури по центру',
      'Атакувати короля ходом g2-g4',
      'Віддати слона d3 за коня c6 без компенсації',
      'Посунути пішака b2-b4'
    ],
    correctIndex: 0,
    validMoves: ['f1e1', 'a1c1', 'd1e2', 'd1d2'],
    moveHint: 'Постав важку фігуру на центральну лінію (Тc1 / Тe1 / Фe2 / Фd2).',
    explanation: 'Проти ізольованого пішака d5 головний план — контролювати поле d4, зупинити ...d4 і поступово міняти фігури.'
  },
  {
    id: 'pl_14', side: 'w',
    title: 'Підготовка центрального прориву e4',
    fen: 'r1bq1rk1/ppp2ppp/2nbpn2/3p4/3P4/2PBPN2/PP1N1PPP/R1BQ1RK1 w - - 4 8',
    options: [
      'Поставити ферзя на край дошки a4 без загроз',
      'Підготувати й провести прорив e4 (Фe2, Тe1 або одразу e4), активізуючи всі фігури',
      'Зіграти a2-a4 без розвитку',
      'Пожертвувати слона на h7 без підтримки'
    ],
    correctIndex: 1,
    validMoves: ['d1e2', 'f1e1', 'e3e4'],
    moveHint: 'Підготуй прорив у центрі ходом Фe2, Тe1 або одразу e4!',
    explanation: 'Фe2 і Тe1 готують сильний прорив e4 із розкриттям слона c1 і захопленням ініціативи в центрі!'
  }
];

const MATE_THEMES = [
  { id: 'all', label: 'Усі 4' },
  { id: 'mateIn1', label: 'Мат в 1' },
  { id: 'mateIn2', label: 'Мат у 2' },
  { id: 'backRankMate', label: 'Остання гориз.' },
  { id: 'quietMove', label: 'Тихий хід' }
];

// --------------------------------------------------------------------------
// 2. СИСТЕМА БЕЗ ПОВТОРІВ (road1500_seen)
// --------------------------------------------------------------------------

function normalizeFenKey(fen) {
  return String(fen || '').trim().split(/\s+/).slice(0, 4).join(' ');
}

function readSeen() {
  const empty = { mate: [], antiBlunder: [], convertBot: [], plan: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY));
    if (!raw || typeof raw !== 'object') return empty;
    return {
      mate: Array.isArray(raw.mate) ? raw.mate : [],
      antiBlunder: Array.isArray(raw.antiBlunder) ? raw.antiBlunder : [],
      convertBot: Array.isArray(raw.convertBot) ? raw.convertBot : [],
      plan: Array.isArray(raw.plan) ? raw.plan : []
    };
  } catch {
    return empty;
  }
}

function writeSeen(seen) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch {}
}

function isSeen(mode, key) {
  if (!key) return false;
  const seen = readSeen();
  return (seen[mode] || []).includes(key);
}

function markSeen(mode, ...keys) {
  const seen = readSeen();
  const list = seen[mode] || [];
  let changed = false;
  for (const k of keys) {
    if (k && !list.includes(k)) {
      list.push(k);
      changed = true;
    }
  }
  if (changed) {
    seen[mode] = list.slice(-1500);
    writeSeen(seen);
  }
}

function resetSeenMode(mode) {
  const seen = readSeen();
  seen[mode] = [];
  writeSeen(seen);
}

// --------------------------------------------------------------------------
// 3. ГОЛОВНА ФАБРИКА МОДУЛЯ road1500
// --------------------------------------------------------------------------

export function createRoad1500(app) {
  const {
    Chess, $, rewards, escHtml, pgnTokens, normalizeUci, san,
    lichessToken, offlineOn, beep, launchConfetti, draw,
    startEngine, evaluate, resetEngineStrength,
    getEngine, setEngine, killEngine, runQueue,
    enterBoardSession, exitBoardSession,
    getShownFen, pushLineMove, popLineMove, setSelected, getMuted,
    aiCoach = null, openApiSettings = () => {}
  } = app;

  let hubSubTab = 'train';
  let showGoalsEditor = false;
  let mateThemeFilter = 'all';
  let botElo = 1400;
  let session = null;
  let mateTimerInterval = null;
  let sessionToken = 0;

  window.road1500State = {
    mode: null,
    fen: '',
    lastOpponentMove: null,
    lastUserMove: null,
    isMistake: false
  };

  function updateGlobalState(patch = {}) {
    window.road1500State = {
      ...window.road1500State,
      ...patch
    };
  }

  function materialBalance(fen, side) {
    const c = new Chess(fen);
    let score = 0;
    for (const row of c.board()) {
      for (const p of row) {
        if (!p) continue;
        const v = PIECE_VAL[p.type] || 0;
        score += p.color === side ? v : -v;
      }
    }
    return score;
  }

  function hasOpponentHeavyPiece(fen, side) {
    const opp = side === 'w' ? 'b' : 'w';
    const c = new Chess(fen);
    for (const row of c.board()) {
      for (const p of row) {
        if (p && p.color === opp && (p.type === 'q' || p.type === 'r')) return true;
      }
    }
    return false;
  }

  function isBackRankMatePosition(fen, victimSide) {
    const c = new Chess(fen);
    if (!c.isCheckmate() || c.turn() !== victimSide) return false;
    const backRank = victimSide === 'w' ? '1' : '8';
    const shieldRank = victimSide === 'w' ? '2' : '7';
    let kSq = null;
    for (const row of c.board()) {
      for (const p of row) {
        if (p && p.type === 'k' && p.color === victimSide) kSq = p.square;
      }
    }
    if (!kSq || kSq[1] !== backRank) return false;
    const files = 'abcdefgh';
    const fi = files.indexOf(kSq[0]);
    let ownShield = 0;
    for (let df = -1; df <= 1; df++) {
      const f = files[fi + df];
      if (!f) continue;
      const sp = c.get(f + shieldRank);
      if (sp && sp.color === victimSide && sp.type === 'p') ownShield++;
    }
    return ownShield >= 2;
  }

  async function fetchLichessPuzzle(angle) {
    if (!navigator.onLine || offlineOn()) return null;
    const tok = lichessToken();
    const opts = { signal: AbortSignal.timeout(9000), cache: 'no-store' };
    if (tok) opts.headers = { Authorization: 'Bearer ' + tok };
    let r = await fetch(`https://lichess.org/api/puzzle/next?angle=${encodeURIComponent(angle)}&t=${Date.now()}`, opts);
    if ((r.status === 401 || r.status === 403) && tok) {
      r = await fetch(`https://lichess.org/api/puzzle/next?angle=${encodeURIComponent(angle)}&t=${Date.now()}`, {
        signal: AbortSignal.timeout(9000), cache: 'no-store'
      });
    }
    if (!r.ok) return null;
    const d = await r.json();
    if (!d?.puzzle?.solution?.length || !d?.game?.pgn) return null;

    const p = d.puzzle;
    const tokens = pgnTokens(d.game.pgn);
    const first = p.solution[0];
    for (const cnt of [p.initialPly + 1, tokens.length, p.initialPly + 2]) {
      if (cnt < 1 || cnt > tokens.length) continue;
      try {
        const c = new Chess();
        tokens.slice(0, cnt).forEach(t => c.move(t));
        const u = normalizeUci(c.fen(), first);
        c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
        c.undo();
        const hist = c.history({ verbose: true });
        const lastOpp = hist[hist.length - 1] || null;
        return {
          id: 'li_' + p.id,
          lichessId: p.id,
          fen: c.fen(),
          fenKey: normalizeFenKey(c.fen()),
          solution: p.solution,
          rating: p.rating || 1200,
          themes: p.themes || [angle],
          lastOpp
        };
      } catch {}
    }
    return null;
  }

  function detectThreatInPosition(fen, lastOpp) {
    try {
      const c = new Chess(fen);
      const mySide = c.turn();
      const oppSide = mySide === 'w' ? 'b' : 'w';
      const parts = fen.split(' ');
      parts[1] = oppSide;
      parts[3] = '-';
      const nullBoard = new Chess(parts.join(' '));
      const oppMoves = nullBoard.moves({ verbose: true });

      let myKingSq = null;
      for (const row of c.board()) for (const p of row) {
        if (p && p.type === 'k' && p.color === mySide) myKingSq = p.square;
      }
      for (const m of oppMoves) {
        nullBoard.move(m);
        const isMate = nullBoard.isCheckmate();
        nullBoard.undo();
        if (isMate) {
          const sqs = [m.to];
          if (myKingSq && !sqs.includes(myKingSq)) sqs.push(myKingSq);
          return {
            threatSquares: sqs,
            threatText: `Суперник щойно створив матову загрозу на ${m.to} (${m.san})! Знайди загрозу й захистись.`
          };
        }
      }

      const caps = oppMoves.filter(m => m.captured && m.captured !== 'k').sort((a, b) => {
        const aLast = lastOpp && a.from === lastOpp.to ? 1 : 0;
        const bLast = lastOpp && b.from === lastOpp.to ? 1 : 0;
        return (PIECE_VAL[b.captured] + bLast * 0.5) - (PIECE_VAL[a.captured] + aLast * 0.5);
      });
      if (caps.length && PIECE_VAL[caps[0].captured] >= 3) {
        const top = caps[0];
        const sqs = [top.to];
        if (lastOpp?.to && !sqs.includes(lastOpp.to)) sqs.push(lastOpp.to);
        return {
          threatSquares: sqs,
          threatText: `Під прямим ударом опинилася твоя фігура на ${top.to} (загрожує ${top.san})!`
        };
      }
    } catch {}
    return null;
  }

  function clearMateTimer() {
    if (mateTimerInterval) {
      clearInterval(mateTimerInterval);
      mateTimerInterval = null;
    }
  }

  function countUnseenReserve(mode, bank) {
    return bank.filter(item => !isSeen(mode, item.id) && !isSeen(mode, normalizeFenKey(item.fen))).length;
  }

  function renderHub() {
    const box = $('road1500Box');
    if (!box) return;
    const st = rewards.getStats();
    const daily = rewards.getDailySummary();
    const notice = rewards.getNotice();

    const aiReady = !!aiCoach?.hasApiKey();
    box.innerHTML = `
      <div class="r15TopBar">
        <span class="r15TopTitle">🎯 Шлях до 1500</span>
        <button id="r15AiQuickBtn" class="r15NeonSec" style="padding:7px 11px;font-size:12.5px">
          <span class="r15KeyDot ${aiReady ? 'on' : ''}"></span>⚙️ ШІ-тренер (API)
        </button>
      </div>
      ${rewards.renderBalanceHtml()}
      ${notice ? `<div class="r15Toast"><span>${escHtml(notice)}</span><button id="r15CloseNotice">✕</button></div>` : ''}
      <div class="segTabs">
        <button data-r15tab="train" class="${hubSubTab === 'train' ? 'on' : ''}">🎯 Тренування</button>
        <button data-r15tab="progress" class="${hubSubTab === 'progress' ? 'on' : ''}">🏆 Прогрес і Ачівки</button>
        <button data-r15tab="rewards" class="${hubSubTab === 'rewards' ? 'on' : ''}">🎁 Мої нагороди</button>
      </div>
      <div id="r15SubBody"></div>
    `;

    const aiQuick = box.querySelector('#r15AiQuickBtn');
    if (aiQuick) aiQuick.onclick = () => openApiSettings();
    const closeN = box.querySelector('#r15CloseNotice');
    if (closeN) {
      closeN.onclick = () => { rewards.clearNotice(); renderHub(); };
    }
    box.querySelectorAll('[data-r15tab]').forEach(btn => {
      btn.onclick = () => { hubSubTab = btn.dataset.r15tab; renderHub(); };
    });

    const sub = box.querySelector('#r15SubBody');
    if (hubSubTab === 'progress') {
      rewards.renderProgressTab(sub, escHtml);
      return;
    }
    if (hubSubTab === 'rewards') {
      rewards.renderRewardsShopTab(sub, escHtml);
      return;
    }

    const g = st.goals;
    const p = st.dailyProgress;
    const goalRows = [
      { key: 'mate',        icon: '⚔️', name: 'Матові патерни й тихі ходи', cur: p.mate || 0, target: g.mate },
      { key: 'antiBlunder', icon: '🛡️', name: 'Анти-зівок (пошук загрози)', cur: p.antiBlunder || 0, target: g.antiBlunder },
      { key: 'convertBot',  icon: '🤖', name: 'Дотисни бота (+5 / +7)',      cur: p.convertBot || 0, target: g.convertBot },
      { key: 'plan',        icon: '🧭', name: 'Тренажер плану (квіз + хід)', cur: p.plan || 0, target: g.plan }
    ];

    const abLeft = countUnseenReserve('antiBlunder', ANTI_BLUNDER_RESERVE);
    const cbLeft = countUnseenReserve('convertBot', CONVERT_BOT_RESERVE);
    const mpLeft = countUnseenReserve('mate', MATE_RESERVE);
    const plLeft = countUnseenReserve('plan', PLAN_TRAINER_BANK);

    sub.innerHTML = `
      <div class="setCard">
        <div class="setHead">
          <h4>📅 Цілі на сьогодні (${daily.pct}%)</h4>
          <button id="r15ToggleGoals" class="btnSec" style="padding:6px 10px;font-size:12.5px">
            ${showGoalsEditor ? '✓ Готово' : '⚙️ Цілі на день'}
          </button>
        </div>
        <div class="r15ProgWrap"><div class="r15ProgFill" style="width:${daily.pct}%"></div></div>
        ${daily.mateNeedsAcc ? `<span class="setMuted" style="color:#f59e0b">⚠️ Точність у матах зараз ${daily.mateAcc}% — для повного денного бонусу потрібно від 70%.</span>` : ''}
        <div class="r15GoalList">
          ${goalRows.map(row => {
            const isDone = row.target > 0 && row.cur >= row.target;
            return `<div class="r15GoalRow ${isDone ? 'done' : ''}">
              <div class="r15GoalInfo">
                <b>${row.icon} ${row.name}</b>
                <small>${row.target > 0 ? `Виконано: ${row.cur} / ${row.target}` : 'Ціль вимкнено (0)'}${isDone ? ' ✅' : ''}</small>
              </div>
              ${showGoalsEditor ? `<div class="r15Stepper">
                <button data-gdec="${row.key}">−</button>
                <span>${row.target}</span>
                <button data-ginc="${row.key}">+</button>
              </div>` : `<span class="setPill ${isDone ? 'ok' : ''}">${row.cur}/${row.target}</span>`}
            </div>`;
          }).join('')}
        </div>
        <div id="r15DailyFocus"></div>
      </div>

      <div class="r15ModesGrid">
        <div class="r15ModeCard">
          <div class="r15ModeTop">
            <h4>🛡️ Анти-зівок (Пошук загрози)</h4>
            <span class="setPill">+15 XP · +10🪙</span>
          </div>
          <div class="r15ModeDesc">Крок 1: клікни на клітинку чи фігуру під загрозою. Крок 2: зроби правильний захисний хід. Свіжі задачі Lichess + ${ANTI_BLUNDER_RESERVE.length} резервних.</div>
          <div class="r15ModeMeta"><span>Офлайн-резерв: ${abLeft}/${ANTI_BLUNDER_RESERVE.length} нових</span></div>
          <div class="r15ModeActs">
            <button id="r15StartAnti">▶ Почати «Анти-зівок»</button>
            ${abLeft === 0 ? `<button class="btnSec" data-reset="antiBlunder" style="flex:.6">↺ Скинути</button>` : ''}
          </div>
        </div>

        <div class="r15ModeCard">
          <div class="r15ModeTop">
            <h4>🤖 Дотисни бота (+5 / +7)</h4>
            <span class="setPill">+40 XP · +25🪙</span>
          </div>
          <div class="r15ModeDesc">Реалізуй велику перевагу проти Stockfish, коли в суперника ще є ферзь чи тури. Перемога — тільки реальний мат!</div>
          <div class="r15ThemePills">
            ${[1200, 1400, 1600, 1800].map(e => `<button data-belo="${e}" class="${botElo === e ? 'on' : ''}">SF ${e}</button>`).join('')}
          </div>
          <div class="r15ModeMeta"><span>Резерв: ${cbLeft}/${CONVERT_BOT_RESERVE.length} нових · Lichess crushing/endgame</span></div>
          <div class="r15ModeActs">
            <button id="r15StartBot">▶ Грати «Дотисни бота»</button>
            ${cbLeft === 0 ? `<button class="btnSec" data-reset="convertBot" style="flex:.6">↺ Скинути</button>` : ''}
          </div>
        </div>

        <div class="r15ModeCard">
          <div class="r15ModeTop">
            <h4>⚔️ Матові патерни й тихі ходи</h4>
            <span class="setPill">+10 XP · +5🪙</span>
          </div>
          <div class="r15ModeDesc">Серія задач із таймером і точністю (Lichess + резерв). Для повного денного бонусу тримай точність ≥70%.</div>
          <div class="r15ThemePills">
            ${MATE_THEMES.map(t => `<button data-mtheme="${t.id}" class="${mateThemeFilter === t.id ? 'on' : ''}">${t.label}</button>`).join('')}
          </div>
          <div class="r15ModeMeta"><span>Офлайн-резерв: ${mpLeft}/${MATE_RESERVE.length} нових</span></div>
          <div class="r15ModeActs">
            <button id="r15StartMate">▶ Запустити сесію</button>
            ${mpLeft === 0 ? `<button class="btnSec" data-reset="mate" style="flex:.6">↺ Скинути</button>` : ''}
          </div>
        </div>

        <div class="r15ModeCard">
          <div class="r15ModeTop">
            <h4>🧭 Тренажер плану (Квіз + хід)</h4>
            <span class="setPill">+20 XP · +12🪙</span>
          </div>
          <div class="r15ModeDesc">${PLAN_TRAINER_BANK.length} типових позицій після дебюту. Спочатку обери правильний стратегічний план, потім реалізуй його ходом на дошці.</div>
          <div class="r15ModeMeta"><span>Непройдених позицій: ${plLeft}/${PLAN_TRAINER_BANK.length}</span></div>
          <div class="r15ModeActs">
            <button id="r15StartPlan">▶ Тренувати план</button>
            ${plLeft === 0 ? `<button class="btnSec" data-reset="plan" style="flex:.75">↺ Скинути історію</button>` : ''}
          </div>
        </div>
      </div>

      <div class="setCard">
        <div class="setHead"><h4>⚠️ Лічильник помилок</h4></div>
        <div class="r15ErrGrid">
          <div class="r15ErrBox"><small>Мат по останній гориз.</small><b>${st.backRankBlunders || 0}</b></div>
          <div class="r15ErrBox"><small>Пропущений мат</small><b>${st.missedMate || 0}</b></div>
          <div class="r15ErrBox"><small>Пропущена загроза</small><b>${st.missedThreat || 0}</b></div>
          <div class="r15ErrBox"><small>Хибний план</small><b>${st.wrongPlan || 0}</b></div>
        </div>
      </div>
    `;

    if (aiCoach) aiCoach.renderDailyFocusBlock(sub.querySelector('#r15DailyFocus'));
    sub.querySelector('#r15ToggleGoals').onclick = () => { showGoalsEditor = !showGoalsEditor; renderHub(); };
    sub.querySelectorAll('[data-ginc]').forEach(b => {
      b.onclick = () => { const k = b.dataset.ginc; rewards.setGoal(k, (st.goals[k] || 0) + 1); };
    });
    sub.querySelectorAll('[data-gdec]').forEach(b => {
      b.onclick = () => { const k = b.dataset.gdec; rewards.setGoal(k, Math.max(0, (st.goals[k] || 0) - 1)); };
    });
    sub.querySelectorAll('[data-mtheme]').forEach(b => {
      b.onclick = () => { mateThemeFilter = b.dataset.mtheme; renderHub(); };
    });
    sub.querySelectorAll('[data-belo]').forEach(b => {
      b.onclick = () => { botElo = Number(b.dataset.belo); renderHub(); };
    });
    sub.querySelectorAll('[data-reset]').forEach(b => {
      b.onclick = () => {
        resetSeenMode(b.dataset.reset);
        rewards.setNotice('♻️ Історію пройдених позицій цього режиму скинуто.');
        renderHub();
      };
    });

    sub.querySelector('#r15StartAnti').onclick = () => startAntiBlunder();
    sub.querySelector('#r15StartBot').onclick = () => startConvertBot();
    sub.querySelector('#r15StartMate').onclick = () => startMateSession();
    sub.querySelector('#r15StartPlan').onclick = () => startPlanTrainer();
  }

  async function startAntiBlunder() {
    const tok = ++sessionToken;
    clearMateTimer();
    session = {
      mode: 'antiBlunder',
      loading: true,
      exhausted: false,
      step: 1,
      done: false,
      clean: true,
      item: null,
      wrongSq: null,
      okSq: null,
      arrow: null,
      msg: { kind: '', title: '🛡️ Шукаю свіжу позицію із загрозою…', text: 'Перевіряю Lichess та базу без повторів.' }
    };
    enterBoardSession(new Chess().fen(), 'w', null);
    draw();

    let picked = null;

    if (navigator.onLine && !offlineOn()) {
      for (let attempt = 0; attempt < 3 && !picked; attempt++) {
        const li = await fetchLichessPuzzle('defensiveMove').catch(() => null);
        if (tok !== sessionToken || !session) return;
        if (!li || isSeen('antiBlunder', li.id) || isSeen('antiBlunder', li.fenKey)) continue;
        const det = detectThreatInPosition(li.fen, li.lastOpp);
        if (det) {
          picked = {
            id: li.id,
            title: `Lichess #${li.lichessId} (${li.rating})`,
            fen: li.fen,
            lastOpponentMove: li.lastOpp ? { from: li.lastOpp.from, to: li.lastOpp.to } : null,
            threatSquares: det.threatSquares,
            threatText: det.threatText,
            solutions: [normalizeUci(li.fen, li.solution[0])],
            solutionText: `Точно! Ти знайшов загрозу і захистився ходом ${san(li.fen, li.solution[0])}.`,
            isLichess: true
          };
        }
      }
    }

    if (!picked) {
      const pool = ANTI_BLUNDER_RESERVE.filter(x => !isSeen('antiBlunder', x.id) && !isSeen('antiBlunder', normalizeFenKey(x.fen)));
      if (pool.length) {
        picked = pool[Math.floor(Math.random() * pool.length)];
      }
    }

    if (tok !== sessionToken || !session) return;

    if (!picked) {
      session.loading = false;
      session.exhausted = true;
      session.done = true;
      session.msg = {
        kind: 'hint',
        title: '✅ Усі резервні позиції «Анти-зівку» пройдено!',
        text: 'Офлайн-резерв вичерпано, а свіжі позиції Lichess зараз недоступні. Натисни кнопку нижче, якщо хочеш скинути історію цього режиму.'
      };
      draw();
      return;
    }

    markSeen('antiBlunder', picked.id, normalizeFenKey(picked.fen));
    const side = new Chess(picked.fen).turn();
    session = {
      mode: 'antiBlunder',
      loading: false,
      exhausted: false,
      step: 1,
      done: false,
      clean: true,
      item: picked,
      side,
      wrongSq: null,
      okSq: null,
      arrow: null,
      msg: {
        kind: '',
        title: `Крок 1/2: Знайди загрозу (${side === 'w' ? 'твій хід білими' : 'твій хід чорними'})`,
        text: 'Останній хід суперника підсвічено. Клікни на клітинку або свою фігуру під загрозою, щоб розблокувати захисний хід!'
      }
    };
    enterBoardSession(picked.fen, side, null);
    updateGlobalState({
      mode: 'antiBlunder',
      fen: picked.fen,
      lastOpponentMove: picked.lastOpponentMove ? `${picked.lastOpponentMove.from}${picked.lastOpponentMove.to}` : null,
      lastUserMove: null,
      isMistake: false
    });
    draw();
  }

  function handleAntiBlunderTap(sq) {
    if (!session || session.mode !== 'antiBlunder') return false;
    if (session.loading || session.exhausted || session.done) return true;
    if (session.step !== 1) return false;

    const it = session.item;
    const hit = it.threatSquares.includes(sq);
    if (hit) {
      session.step = 2;
      session.okSq = sq;
      session.wrongSq = null;
      if (!getMuted()) beep([660, 880], .08);
      session.msg = {
        kind: 'ok',
        title: '✅ Загрозу знайдено! Крок 2/2: Захистися',
        text: `${it.threatText} Тепер зроби захисний хід на дошці.`
      };
      updateGlobalState({ isMistake: false });
    } else {
      session.wrongSq = sq;
      session.clean = false;
      if (!getMuted()) beep([220], .1);
      rewards.recordAntiBlunder({ solved: false, missedThreat: true });
      session.msg = {
        kind: 'no',
        title: `❌ На ${sq} головної загрози немає`,
        text: 'Подивися ще раз на останній хід суперника: куди він загрожує вдарити або поставити мат наступним ходом?'
      };
      updateGlobalState({ isMistake: true });
    }
    draw();
    return true;
  }

  function handleAntiBlunderMove(move) {
    const z = session;
    if (!z || z.done || z.step !== 2) return;
    const it = z.item;
    const uci = move.from + move.to + (move.promotion || '');
    const isExact = it.solutions.includes(uci);
    pushLineMove(move);

    if (isExact) {
      z.done = true;
      z.arrow = null;
      const rew = rewards.recordAntiBlunder({ solved: true, clean: z.clean });
      launchConfetti();
      z.msg = {
        kind: 'ok',
        title: `✅ Захист знайдено! +${rew.xp} XP · +${rew.coins}🪙`,
        text: it.solutionText
      };
      updateGlobalState({
        fen: move.after,
        lastUserMove: uci,
        isMistake: false
      });
      draw();
      return;
    }

    z.clean = false;
    rewards.recordAntiBlunder({ solved: false, missedThreat: false });
    z.msg = {
      kind: 'no',
      title: `❌ ${move.san} не усуває загрозу`,
      text: `${it.threatText} Спробуй інший захисний хід або натисни 💡 Підказка.`
    };
    updateGlobalState({
      fen: it.fen,
      lastUserMove: uci,
      isMistake: true
    });
    draw();
    setTimeout(() => {
      if (session !== z || z.done) return;
      popLineMove();
      draw();
    }, 850);
  }

  async function startConvertBot(forceItem = null) {
    const tok = ++sessionToken;
    clearMateTimer();
    session = {
      mode: 'convertBot',
      loading: !forceItem,
      exhausted: false,
      busy: false,
      done: false,
      item: forceItem,
      lostExtraPiece: false,
      startDiff: 5,
      arrow: null,
      msg: { kind: '', title: '🤖 Підбираю позицію +5 / +7…', text: 'Шукаю свіжу позицію з перевагою проти Stockfish.' }
    };
    enterBoardSession(forceItem ? forceItem.fen : new Chess().fen(), forceItem ? forceItem.side : 'w', null);
    draw();

    let picked = forceItem;

    if (!picked && navigator.onLine && !offlineOn()) {
      const angles = ['crushing', 'endgame'];
      for (let attempt = 0; attempt < 3 && !picked; attempt++) {
        const ang = angles[attempt % angles.length];
        const li = await fetchLichessPuzzle(ang).catch(() => null);
        if (tok !== sessionToken || !session) return;
        if (!li || isSeen('convertBot', li.id) || isSeen('convertBot', li.fenKey)) continue;
        const side = new Chess(li.fen).turn();
        const diff = materialBalance(li.fen, side);
        if (diff >= 4 && hasOpponentHeavyPiece(li.fen, side)) {
          picked = {
            id: li.id,
            side,
            title: `Lichess #${li.lichessId} (+${diff})`,
            fen: li.fen,
            tip: `У тебе перевага +${diff}, але в бота ще є важкі фігури. Захисти короля і доведи партію до мату!`
          };
        }
      }
    }

    if (!picked) {
      const pool = CONVERT_BOT_RESERVE.filter(x => !isSeen('convertBot', x.id) && !isSeen('convertBot', normalizeFenKey(x.fen)));
      if (pool.length) picked = pool[Math.floor(Math.random() * pool.length)];
    }

    if (tok !== sessionToken || !session) return;

    if (!picked) {
      session.loading = false;
      session.exhausted = true;
      session.done = true;
      session.msg = {
        kind: 'hint',
        title: '✅ Усі резервні позиції «Дотисни бота» пройдено!',
        text: 'Офлайн-резерв вичерпано. Натисни «Скинути історію цього режиму», щоб почати заново.'
      };
      draw();
      return;
    }

    markSeen('convertBot', picked.id, normalizeFenKey(picked.fen));
    const startDiff = materialBalance(picked.fen, picked.side);
    session = {
      mode: 'convertBot',
      loading: false,
      exhausted: false,
      busy: false,
      done: false,
      item: picked,
      side: picked.side,
      startDiff,
      lostExtraPiece: false,
      arrow: null,
      msg: {
        kind: '',
        title: `🤖 ${picked.title} · SF ${botElo}`,
        text: `${picked.tip} Перемога зараховується виключно за мат!`
      }
    };
    enterBoardSession(picked.fen, picked.side, null);
    updateGlobalState({
      mode: 'convertBot',
      fen: picked.fen,
      lastOpponentMove: null,
      lastUserMove: null,
      isMistake: false
    });
    draw();
  }

  function checkConvertBotEnd(fen) {
    const z = session;
    if (!z || z.mode !== 'convertBot') return false;
    const c = new Chess(fen);

    if (c.isCheckmate()) {
      z.done = true;
      z.busy = false;
      const iWon = c.turn() !== z.side;
      if (iWon) {
        const rew = rewards.recordConvertBot({ outcome: 'mate', lostExtraPiece: z.lostExtraPiece });
        launchConfetti();
        z.msg = {
          kind: 'ok',
          title: `🏆 Чистий мат! +${rew.xp} XP · +${rew.coins}🪙`,
          text: z.lostExtraPiece
            ? 'Бот дотиснутий до мату! (Була втрата фігури по дорозі — для «Холодної голови» бережи весь матеріал).'
            : 'Ідеальна реалізація без втрати зайвої фігури й без пату!'
        };
        updateGlobalState({ fen, isMistake: false });
      } else {
        const isBackRank = isBackRankMatePosition(fen, z.side);
        rewards.recordConvertBot({ outcome: 'loss', backRankBlunder: isBackRank });
        z.msg = {
          kind: 'no',
          title: isBackRank ? '❌ Мат по останній горизонталі!' : '❌ Stockfish поставив мат',
          text: isBackRank
            ? 'Ти пропустив мат по останній горизонталі — не забувай про кватирку! Натисни «↺ Спробувати ще раз».'
            : 'Невдала спроба. Натисни «↺ Спробувати ще раз» і грай обережніше.'
        };
        updateGlobalState({ fen, isMistake: true });
      }
      draw();
      return true;
    }

    if (c.isStalemate() || c.isDraw()) {
      z.done = true;
      z.busy = false;
      rewards.recordConvertBot({ outcome: c.isStalemate() ? 'stalemate' : 'draw' });
      z.msg = {
        kind: 'no',
        title: c.isStalemate() ? '❌ Пат! Невдала спроба' : '❌ Нічия! Невдала спроба',
        text: 'У «Дотисни бота» зараховується лише мат. Натисни «↺ Спробувати ще раз».'
      };
      updateGlobalState({ fen, isMistake: true });
      draw();
      return true;
    }

    const curDiff = materialBalance(fen, z.side);
    if (curDiff <= z.startDiff - 3) {
      z.lostExtraPiece = true;
    }
    if (curDiff <= 0) {
      z.done = true;
      z.busy = false;
      rewards.recordConvertBot({ outcome: 'blown', lostExtraPiece: true });
      z.msg = {
        kind: 'no',
        title: '❌ Перевагу повністю втрачено!',
        text: `Твій матеріальний баланс впав до ${curDiff}. Натисни «↺ Спробувати ще раз» і бережи зайвий матеріал.`
      };
      updateGlobalState({ fen, isMistake: true });
      draw();
      return true;
    }
    return false;
  }

  function handleConvertBotMove(move) {
    const z = session;
    if (!z || z.busy || z.done) return;
    pushLineMove(move);
    z.arrow = null;
    const fenAfterUser = getShownFen();
    updateGlobalState({
      fen: fenAfterUser,
      lastUserMove: move.from + move.to + (move.promotion || ''),
      isMistake: false
    });

    if (checkConvertBotEnd(fenAfterUser)) return;

    z.busy = true;
    z.msg = { kind: '', title: `🤖 Stockfish (${botElo} Elo) думає…`, text: z.item.tip };
    draw();

    const myTok = ++sessionToken;
    runQueue(async () => {
      if (session !== z || sessionToken !== myTok || z.done) return;
      let eng = getEngine();
      if (!eng) {
        eng = await startEngine(16, 1);
        setEngine(eng);
      }
      if (botElo >= 1350) {
        eng.postMessage('setoption name Skill Level value 20');
        eng.postMessage('setoption name UCI_LimitStrength value true');
        eng.postMessage('setoption name UCI_Elo value ' + Math.min(2850, botElo));
      } else {
        eng.postMessage('setoption name UCI_LimitStrength value false');
        eng.postMessage('setoption name Skill Level value 4');
      }
      const res = await evaluate(fenAfterUser, 9, 2500, 1);
      resetEngineStrength(eng);
      if (session !== z || sessionToken !== myTok || z.done) return;

      const cNow = new Chess(fenAfterUser);
      const userWinProb = cNow.turn() === z.side ? res.win : (1 - res.win);
      if (userWinProb < 0.35 && materialBalance(fenAfterUser, z.side) <= 1) {
        z.done = true;
        z.busy = false;
        rewards.recordConvertBot({ outcome: 'blown', lostExtraPiece: true });
        z.msg = {
          kind: 'no',
          title: '❌ Перевагу втрачено після зівка!',
          text: 'Бот перехопив ініціативу. Натисни «↺ Спробувати ще раз».'
        };
        updateGlobalState({ fen: fenAfterUser, isMistake: true });
        draw();
        return;
      }

      const u = normalizeUci(fenAfterUser, res.best);
      const reply = u ? cNow.moves({ verbose: true }).find(m => (m.from + m.to + (m.promotion || '')) === u) : null;
      if (!reply) {
        z.busy = false;
        draw();
        return;
      }
      pushLineMove(reply);
      z.busy = false;
      const fenAfterBot = getShownFen();
      updateGlobalState({
        fen: fenAfterBot,
        lastOpponentMove: reply.from + reply.to + (reply.promotion || '')
      });
      if (!checkConvertBotEnd(fenAfterBot)) {
        const diff = materialBalance(fenAfterBot, z.side);
        z.msg = {
          kind: '',
          title: `Твій хід (баланс ${diff >= 0 ? '+' : ''}${diff})`,
          text: z.item.tip
        };
        draw();
      }
    }).catch(err => {
      killEngine();
      if (session === z) {
        z.busy = false;
        z.msg = { kind: 'no', title: 'Помилка рушія', text: err.message };
        draw();
      }
    });
  }

  async function startMateSession(existingStats = null) {
    const tok = ++sessionToken;
    const sStats = existingStats || { startedAt: Date.now(), elapsed: 0, total: 0, correct: 0 };

    if (!mateTimerInterval) {
      mateTimerInterval = setInterval(() => {
        if (!session || session.mode !== 'mate') { clearMateTimer(); return; }
        session.stats.elapsed = Math.floor((Date.now() - session.stats.startedAt) / 1000);
        const meta = $('r15Meta');
        if (meta) meta.textContent = formatMateMeta(session.stats);
      }, 1000);
    }

    session = {
      mode: 'mate',
      loading: true,
      exhausted: false,
      busy: false,
      done: false,
      clean: true,
      step: 0,
      item: null,
      arrow: null,
      stats: sStats,
      msg: { kind: '', title: '⚔️ Завантажую задачу…', text: 'Підтягую свіжу задачу без повторів.' }
    };
    enterBoardSession(new Chess().fen(), 'w', null);
    draw();

    const allowedThemes = mateThemeFilter === 'all'
      ? ['mateIn1', 'mateIn2', 'backRankMate', 'quietMove']
      : [mateThemeFilter];

    let picked = null;

    if (navigator.onLine && !offlineOn()) {
      for (let attempt = 0; attempt < 4 && !picked; attempt++) {
        const angle = allowedThemes[Math.floor(Math.random() * allowedThemes.length)];
        const li = await fetchLichessPuzzle(angle).catch(() => null);
        if (tok !== sessionToken || !session) return;
        if (!li || isSeen('mate', li.id) || isSeen('mate', li.fenKey)) continue;
        picked = {
          id: li.id,
          theme: angle,
          rating: li.rating,
          fen: li.fen,
          solution: li.solution,
          lastOpp: li.lastOpp,
          hint: angle === 'quietMove'
            ? 'Шукай сильний тихий хід без шаху й взяття.'
            : angle === 'backRankMate'
              ? 'Зверни увагу на слабку останню горизонталь суперника!'
              : 'Шукай форсуючий шлях до мату.'
        };
      }
    }

    if (!picked) {
      const pool = MATE_RESERVE.filter(x =>
        allowedThemes.includes(x.theme) && !isSeen('mate', x.id) && !isSeen('mate', normalizeFenKey(x.fen))
      );
      if (pool.length) picked = pool[Math.floor(Math.random() * pool.length)];
    }

    if (tok !== sessionToken || !session) return;

    if (!picked) {
      session.loading = false;
      session.exhausted = true;
      session.done = true;
      session.msg = {
        kind: 'hint',
        title: '✅ Усі резервні задачі цієї теми пройдено!',
        text: 'Офлайн-резерв вичерпано. Натисни кнопку скидання історії нижче або обери іншу тему.'
      };
      draw();
      return;
    }

    markSeen('mate', picked.id, normalizeFenKey(picked.fen));
    const side = new Chess(picked.fen).turn();
    session = {
      mode: 'mate',
      loading: false,
      exhausted: false,
      busy: false,
      done: false,
      clean: true,
      step: 0,
      item: picked,
      side,
      arrow: null,
      stats: sStats,
      msg: {
        kind: '',
        title: `${side === 'w' ? 'Хід білих' : 'Хід чорних'} · ${themeLabel(picked.theme)}`,
        text: 'Знайди точний матовий патерн або тихий вирішальний хід!'
      }
    };
    enterBoardSession(picked.fen, side, picked.lastOpp || null);
    updateGlobalState({
      mode: 'mate',
      fen: picked.fen,
      lastOpponentMove: picked.lastOpp ? `${picked.lastOpp.from}${picked.lastOpp.to}` : null,
      lastUserMove: null,
      isMistake: false
    });
    draw();
  }

  function themeLabel(code) {
    return ({
      mateIn1: 'Мат в 1',
      mateIn2: 'Мат у 2',
      backRankMate: 'Остання горизонталь',
      quietMove: 'Тихий хід'
    })[code] || 'Тактика';
  }

  function formatMateMeta(s) {
    const mins = Math.floor((s.elapsed || 0) / 60);
    const secs = String((s.elapsed || 0) % 60).padStart(2, '0');
    const acc = s.total ? Math.round((s.correct / s.total) * 100) : 100;
    return `⏱ ${mins}:${secs} · 🎯 ${acc}%`;
  }

  function handleMateMove(move) {
    const z = session;
    if (!z || z.busy || z.done || z.loading || z.exhausted) return;
    const expected = normalizeUci(move.before, z.item.solution[z.step]);
    const played = move.from + move.to + (move.promotion || '');
    const isMateNow = new Chess(move.after).isCheckmate();
    const ok = played === expected || isMateNow;

    pushLineMove(move);
    z.arrow = null;

    if (!ok) {
      z.clean = false;
      z.stats.total++;
      rewards.recordMateAttempt({ solved: false, clean: false });
      z.msg = {
        kind: 'no',
        title: `❌ ${move.san} — не той хід`,
        text: 'Спробуй ще раз або натисни 💡 Підказка.'
      };
      updateGlobalState({ fen: move.before, lastUserMove: played, isMistake: true });
      draw();
      z.busy = true;
      setTimeout(() => {
        if (session !== z || z.done) return;
        popLineMove();
        z.busy = false;
        draw();
      }, 750);
      return;
    }

    z.step++;
    updateGlobalState({ fen: move.after, lastUserMove: played, isMistake: false });

    if (isMateNow || z.step >= z.item.solution.length) {
      z.done = true;
      z.stats.total++;
      if (z.clean) z.stats.correct++;
      const acc = z.stats.total ? Math.round((z.stats.correct / z.stats.total) * 100) : 100;
      const rew = rewards.recordMateAttempt({ solved: true, clean: z.clean, sessionAccuracy: acc });
      launchConfetti();
      z.msg = {
        kind: 'ok',
        title: `✅ Розв’язано! +${rew.xp} XP · +${rew.coins}🪙`,
        text: `Точність сесії: ${acc}%${acc < 70 ? ' (потрібно ≥70% для повного денного бонусу)' : ''}. Натисни «Далі ▶».`
      };
      draw();
      return;
    }

    z.busy = true;
    z.msg = { kind: 'ok', title: '✅ Точно!', text: 'Суперник відповідає…' };
    draw();
    setTimeout(() => {
      if (session !== z || z.done) return;
      const fenNow = getShownFen();
      const repUci = normalizeUci(fenNow, z.item.solution[z.step]);
      try {
        const rep = new Chess(fenNow).move({ from: repUci.slice(0, 2), to: repUci.slice(2, 4), promotion: repUci[4] });
        if (rep) {
          pushLineMove(rep);
          updateGlobalState({ fen: rep.after, lastOpponentMove: repUci });
        }
      } catch {}
      z.step++;
      z.busy = false;
      if (z.step >= z.item.solution.length) {
        z.done = true;
        z.stats.total++;
        if (z.clean) z.stats.correct++;
        const acc = z.stats.total ? Math.round((z.stats.correct / z.stats.total) * 100) : 100;
        const rew = rewards.recordMateAttempt({ solved: true, clean: z.clean, sessionAccuracy: acc });
        launchConfetti();
        z.msg = { kind: 'ok', title: `✅ Розв’язано! +${rew.xp} XP · +${rew.coins}🪙`, text: `Точність сесії: ${acc}%.` };
      } else {
        z.msg = { kind: 'ok', title: 'Продовжуй!', text: 'Добий позицію наступним ходом.' };
      }
      draw();
    }, 450);
  }

  function startPlanTrainer() {
    ++sessionToken;
    clearMateTimer();
    const pool = PLAN_TRAINER_BANK.filter(x => !isSeen('plan', x.id) && !isSeen('plan', normalizeFenKey(x.fen)));

    if (!pool.length) {
      session = {
        mode: 'plan',
        loading: false,
        exhausted: true,
        step: 1,
        done: true,
        item: null,
        msg: {
          kind: 'hint',
          title: '✅ Усі позиції «Тренажера плану» пройдено!',
          text: `Ти пройшов усі ${PLAN_TRAINER_BANK.length} стратегічних позицій. Натисни «Скинути історію цього режиму», щоб повторити їх.`
        }
      };
      enterBoardSession(new Chess().fen(), 'w', null);
      draw();
      return;
    }

    const picked = pool[Math.floor(Math.random() * pool.length)];
    markSeen('plan', picked.id, normalizeFenKey(picked.fen));

    session = {
      mode: 'plan',
      loading: false,
      exhausted: false,
      step: 1,
      done: false,
      firstTry: true,
      wrongIndices: new Set(),
      item: picked,
      side: picked.side,
      arrow: null,
      msg: {
        kind: '',
        title: `🧭 ${picked.title}`,
        text: `Крок 1/2 (${picked.side === 'w' ? 'білі' : 'чорні'}): обери найкращий стратегічний план серед варіантів нижче!`
      }
    };
    enterBoardSession(picked.fen, picked.side, null);
    updateGlobalState({
      mode: 'plan',
      fen: picked.fen,
      lastOpponentMove: null,
      lastUserMove: null,
      isMistake: false
    });
    draw();
  }

  function handlePlanQuizPick(idx) {
    const z = session;
    if (!z || z.mode !== 'plan' || z.step !== 1 || z.done) return;
    if (idx === z.item.correctIndex) {
      z.step = 2;
      if (!getMuted()) beep([660, 880], .08);
      z.msg = {
        kind: 'ok',
        title: '✅ Правильний план! Крок 2/2: Зроби хід',
        text: `${z.item.moveHint}`
      };
      updateGlobalState({ isMistake: false });
    } else {
      z.firstTry = false;
      z.wrongIndices.add(idx);
      if (!getMuted()) beep([220], .1);
      rewards.recordPlan({ solved: false, wrongChoice: true });
      z.msg = {
        kind: 'no',
        title: '❌ Не найкращий план',
        text: 'Ця ідея пасивна або послаблює твою позицію. Подумай, як покращити фігури чи центр, і обери іншу картку.'
      };
      updateGlobalState({ isMistake: true });
    }
    draw();
  }

  function handlePlanMove(move) {
    const z = session;
    if (!z || z.mode !== 'plan' || z.step !== 2 || z.done) return;
    const uci = move.from + move.to + (move.promotion || '');
    pushLineMove(move);

    if (z.item.validMoves.includes(uci)) {
      z.done = true;
      z.arrow = null;
      const rew = rewards.recordPlan({ solved: true, firstTry: z.firstTry });
      launchConfetti();
      z.msg = {
        kind: 'ok',
        title: `✅ План реалізовано! +${rew.xp} XP · +${rew.coins}🪙`,
        text: z.item.explanation
      };
      updateGlobalState({ fen: move.after, lastUserMove: uci, isMistake: false });
      draw();
      return;
    }

    z.firstTry = false;
    z.msg = {
      kind: 'no',
      title: `❌ ${move.san} не відповідає обраному плану`,
      text: `${z.item.moveHint} Спробуй інший хід або натисни 💡 Підказка.`
    };
    updateGlobalState({ fen: z.item.fen, lastUserMove: uci, isMistake: true });
    draw();
    setTimeout(() => {
      if (session !== z || z.done) return;
      popLineMove();
      draw();
    }, 800);
  }

  function onTap(sq) {
    if (!session) return false;
    if (session.loading || session.exhausted || session.done || session.busy) return true;
    if (session.mode === 'antiBlunder' && session.step === 1) {
      return handleAntiBlunderTap(sq);
    }
    if (session.mode === 'plan' && session.step === 1) {
      session.msg = {
        kind: 'hint',
        title: 'Спочатку обери план!',
        text: 'Клікни одну з карток плану над дошкою — після правильної відповіді дошка розблокується.'
      };
      draw();
      return true;
    }
    return false;
  }

  function onMove(move) {
    if (!session) return;
    if (session.mode === 'antiBlunder') handleAntiBlunderMove(move);
    else if (session.mode === 'convertBot') handleConvertBotMove(move);
    else if (session.mode === 'mate') handleMateMove(move);
    else if (session.mode === 'plan') handlePlanMove(move);
  }

  function decorateBoard(squares) {
    if (!session || !squares) return;
    if (session.mode === 'antiBlunder' && session.item) {
      const lm = session.item.lastOpponentMove;
      if (lm) {
        if (squares[lm.from]) squares[lm.from].d.classList.add('r15Opp');
        if (squares[lm.to]) squares[lm.to].d.classList.add('r15Opp');
      }
      if (session.okSq && squares[session.okSq]) squares[session.okSq].d.classList.add('r15ThreatOk');
      if (session.wrongSq && squares[session.wrongSq]) squares[session.wrongSq].d.classList.add('r15ThreatNo');
    }
  }

  function getArrows() {
    if (!session || !session.arrow) return [];
    return [{ uci: session.arrow, color: '#3fa34d', op: .85 }];
  }

  function renderSessionUI() {
    if (!session) return;
    $('tutor').hidden = false;
    $('r15Head').hidden = false;
    $('r15Bar').hidden = false;
    $('ai-coach-panel').hidden = false;

    const titleMap = {
      antiBlunder: '🛡️ Анти-зівок',
      convertBot: '🤖 Дотисни бота',
      mate: '⚔️ Матові патерни',
      plan: '🧭 Тренажер плану'
    };
    $('r15Title').textContent = titleMap[session.mode] || 'Шлях до 1500';
    if (session.mode === 'mate') {
      $('r15Meta').textContent = formatMateMeta(session.stats);
    } else if (session.mode === 'convertBot' && session.item && !session.loading) {
      const diff = materialBalance(getShownFen(), session.side);
      $('r15Meta').textContent = `SF ${botElo} · ${diff >= 0 ? '+' : ''}${diff}`;
    } else if (session.mode === 'antiBlunder' && !session.loading && !session.exhausted) {
      $('r15Meta').textContent = session.step === 1 ? 'Крок 1/2: Загроза' : 'Крок 2/2: Захист';
    } else if (session.mode === 'plan' && !session.loading && !session.exhausted) {
      $('r15Meta').textContent = session.step === 1 ? 'Крок 1/2: План' : 'Крок 2/2: Хід';
    } else {
      $('r15Meta').textContent = '';
    }

    $('tTitle').textContent = session.msg?.title || '';
    $('tTitle').className = session.msg?.kind || '';
    $('tText').textContent = session.msg?.text || '';

    if (session.exhausted) {
      const btn = document.createElement('button');
      btn.textContent = '♻️ Скинути історію цього режиму';
      btn.style.marginTop = '8px';
      btn.style.width = '100%';
      btn.onclick = () => {
        resetSeenMode(session.mode);
        next();
      };
      $('tText').appendChild(btn);
    }

    const quizBox = $('r15Quiz');
    if (session.mode === 'plan' && !session.exhausted && session.item && session.step === 1) {
      quizBox.hidden = false;
      quizBox.innerHTML = session.item.options.map((opt, idx) => {
        const cls = session.wrongIndices.has(idx) ? 'no' : '';
        return `<button class="r15PlanOpt ${cls}" data-pidx="${idx}">${idx + 1}. ${escHtml(opt)}</button>`;
      }).join('');
      quizBox.querySelectorAll('[data-pidx]').forEach(b => {
        b.onclick = () => handlePlanQuizPick(Number(b.dataset.pidx));
      });
    } else {
      quizBox.hidden = true;
      quizBox.innerHTML = '';
    }

    $('r15Hint').disabled = !!session.loading || !!session.exhausted || !!session.done || !!session.busy;
    $('r15Retry').disabled = !!session.loading || !!session.exhausted || !session.item;
    $('r15Retry').textContent = session.mode === 'convertBot' && session.done ? '↺ Ще раз' : '↺';
    $('r15Next').textContent = session.exhausted ? '↩ До хабу' : 'Далі ▶';
    if (aiCoach) aiCoach.renderPanel();
  }

  function hint() {
    const z = session;
    if (!z || z.loading || z.exhausted || z.done || z.busy || !z.item) return;

    if (z.mode === 'antiBlunder') {
      z.clean = false;
      if (z.step === 1) {
        z.okSq = z.item.threatSquares[0];
        z.msg = { kind: 'hint', title: '💡 Підказка (Крок 1)', text: `Зверни увагу на клітинку ${z.item.threatSquares[0]} — клікни по ній!` };
      } else {
        z.arrow = z.item.solutions[0];
        z.msg = { kind: 'hint', title: '💡 Підказка (Крок 2)', text: `Захисний хід: ${san(z.item.fen, z.item.solutions[0])}.` };
      }
      draw();
      return;
    }

    if (z.mode === 'mate') {
      z.clean = false;
      const u = normalizeUci(getShownFen(), z.item.solution[z.step]);
      if (!z.arrow) {
        setSelected(u.slice(0, 2));
        z.arrow = u;
        z.msg = { kind: 'hint', title: '💡 Підказка', text: `${z.item.hint} Спробуй ${san(getShownFen(), u)}.` };
      }
      draw();
      return;
    }

    if (z.mode === 'plan') {
      z.firstTry = false;
      if (z.step === 1) {
        z.msg = { kind: 'hint', title: '💡 Підказка плану', text: `Правильний варіант №${z.item.correctIndex + 1}.` };
      } else {
        z.arrow = z.item.validMoves[0];
        z.msg = { kind: 'hint', title: '💡 Підказка ходу', text: `Реалізуй план ходом ${san(z.item.fen, z.item.validMoves[0])}.` };
      }
      draw();
      return;
    }

    if (z.mode === 'convertBot') {
      const fenNow = getShownFen();
      z.busy = true;
      z.msg = { kind: 'hint', title: '💡 Шукаю найкращий хід…', text: 'Stockfish підбирає точне продовження.' };
      draw();
      runQueue(async () => {
        let eng = getEngine();
        if (!eng) { eng = await startEngine(16, 1); setEngine(eng); }
        resetEngineStrength(eng);
        const res = await evaluate(fenNow, 12, 2200, 1);
        if (session !== z) return;
        z.busy = false;
        z.arrow = normalizeUci(fenNow, res.best);
        z.msg = { kind: 'hint', title: '💡 Підказка', text: `Сильний хід: ${san(fenNow, z.arrow)}.` };
        draw();
      }).catch(() => { z.busy = false; draw(); });
    }
  }

  function retry() {
    const z = session;
    if (!z || !z.item) return;
    if (z.mode === 'convertBot') {
      startConvertBot(z.item);
      return;
    }
    if (z.mode === 'antiBlunder') {
      z.step = 1; z.done = false; z.clean = false; z.okSq = null; z.wrongSq = null; z.arrow = null;
      z.msg = { kind: '', title: 'Крок 1/2: Знайди загрозу', text: 'Клікни на клітинку або фігуру під загрозою.' };
      enterBoardSession(z.item.fen, z.side, null);
      draw();
      return;
    }
    if (z.mode === 'mate') {
      z.step = 0; z.done = false; z.busy = false; z.clean = false; z.arrow = null;
      z.msg = { kind: '', title: 'Повтор спроби', text: 'Знайди точний хід.' };
      enterBoardSession(z.item.fen, z.side, z.item.lastOpp || null);
      draw();
      return;
    }
    if (z.mode === 'plan') {
      z.step = 1; z.done = false; z.firstTry = false; z.wrongIndices = new Set(); z.arrow = null;
      z.msg = { kind: '', title: `🧭 ${z.item.title}`, text: 'Обери стратегічний план серед варіантів.' };
      enterBoardSession(z.item.fen, z.side, null);
      draw();
    }
  }

  function next() {
    const z = session;
    if (!z) return;
    if (z.exhausted) { exitSession(); return; }
    if (z.mode === 'antiBlunder') startAntiBlunder();
    else if (z.mode === 'convertBot') startConvertBot();
    else if (z.mode === 'mate') startMateSession(z.stats);
    else if (z.mode === 'plan') startPlanTrainer();
  }

  function exitSession() {
    if (!session) return;
    sessionToken++;
    clearMateTimer();
    session = null;
    updateGlobalState({ mode: null, fen: '', lastOpponentMove: null, lastUserMove: null, isMistake: false });
    if (aiCoach) aiCoach.resetPanel();
    exitBoardSession();
  }

  return {
    isActive: () => !!session,
    renderHub,
    onTap,
    onMove,
    decorateBoard,
    getArrows,
    renderSessionUI,
    hint,
    retry,
    next,
    exitSession
  };
}
