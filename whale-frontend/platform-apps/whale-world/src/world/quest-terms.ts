// 城民委托词表：委托标题、托付/催问/复命/收尾四句话、目标句、奖励名、委托界面用词。
//
// 为什么单独一份，而不是塞进 city-terms：
// city-terms 管「城」——殿名、时辰、天象、HUD，随城建规模增长；
// 这里管「委托」——内容由 QUESTS 数组决定，改一条委托就得同步一条译文。
// 门禁据此可以把 quests.ts 里的中文逐字对到这里，漏一条立刻报出来；
// 混进 city-terms 就只能靠人记得补，等于没门禁。
//
// 口径仍是「中文原文即键」：quests.ts 是唯一原文，本表只放译文。
// 本文件**不导入任何模块**——city-terms 反向引用它，导入会成环。

/** 委托固定词（标题、句子、界面用词）：中文原文即键 */
export const QUEST_TERMS: Record<string, string> = {
  // ---- 三件委托的标题 ----
  认得这城: 'Know This City',
  账要看三处: 'Three Ledgers',
  三道门: 'Three Gates',
  乐坊听一曲: 'A Tune at the Music Hall',

  // ---- 一 · 认得这城（门吏韩五） ----
  '主公初来，这城看着齐整，其实九座殿各管一摊事。先替我走三处：户部看钱粮、市舶司看买卖、礼部看仪典——回来我再跟主公说门道。':
    'You have just arrived, my lord. The city looks tidy, yet nine halls each mind their own business. Walk three places for me first: the Ministry of Revenue for money and grain, the Maritime Trade Office for trade, the Ministry of Rites for ceremonies — then come back and I will tell you the ropes.',
  '三处牌坊都还空着。主公右键点地就走过去了，不必一步步挪。':
    'All three archways are still unvisited. Right-click the ground and you will walk there — no need to step one by one.',
  '三处都去过了？那主公再抬头看这城，就不是一堆房子了。':
    'All three visited? Then look up at this city again — it is no longer just a pile of houses.',
  '这便对了。往后主公进城，不必我引路。':
    'That is right. From now on you need no guide to enter the city.',
  '门吏的腰牌 · 过正门不必再验': 'Gatekeeper pass · no inspection at the main gate',
  '进户部坊，绕到正房后院看粮道':
    'Enter the Revenue district and walk round to the grain lane behind the main hall',
  去市舶司牌坊看市面上的买卖: 'See the market trade at the Maritime Trade archway',
  去礼部牌坊看仪典名册: 'Read the ceremony rolls at the Rites archway',

  // ---- 二 · 账要看三处（户部主事沈文昭） ----
  '主公来得巧。总账与分账对不上时，最忌坐在屋里算。去数枢殿看一眼总数，再去兵部牌坊核一遍军械开销，回来我就能断。':
    'Good timing, my lord. When the general ledger and the sub-ledgers disagree, the worst thing is to sit indoors and calculate. Go to the Hall of the Pivot and glance at the total, then check munitions spending at the War archway — then I can judge.',
  '总账与军械两处，主公还差几步。数目不会自己走过来。':
    'The general ledger and the munitions — a few steps remain. Numbers will not walk over by themselves.',
  '总数与分项都看过了？那便好办了。':
    'You have seen both the total and the breakdown? Then this is easy.',
  '账上的窟窿，原在这里。主公这双眼，比我的算盘快。':
    'So the hole in the accounts was here. Your eyes are quicker than my abacus, my lord.',
  '户部的一枚算珠 · 往后数目不对可以先问我':
    'A bead from the Revenue abacus · ask me first when numbers disagree',
  去数枢殿前看一遍总账: 'Look over the general ledger before the Hall of the Pivot',
  去兵部牌坊核军械开销: 'Check munitions spending at the War archway',

  // ---- 三 · 三道门（御前侍卫卫临） ----
  '宵禁的事，纸上说不清。主公替我走一趟三道门——皇城、内城、外城，各站一站，看有无灯火不熄。':
    'The curfew is hard to explain on paper. Walk the three gates for me, my lord — Royal City, Inner City, Outer City — stand at each and see whether any lamp stays lit.',
  '三道门还差着。皇城那道在御道尽北，外城那道最远。':
    'The three gates are not done. The Royal City gate is at the far north of the Imperial Way; the Outer City gate is the farthest.',
  '三道门都看了？好，今夜我这班就交卸了。':
    'All three gates checked? Good — my shift is handed over tonight.',
  '有劳主公。城里的灯，今夜总算都是该亮的。':
    'My thanks, my lord. Tonight every lamp in the city is lit as it should be.',
  '侍卫的巡令牌 · 夜里行走无人拦': 'Guard patrol token · walk at night without challenge',
  巡到皇城门洞: 'Patrol to the Royal City gate arch',
  巡到内城门洞: 'Patrol to the Inner City gate arch',
  巡到外城门洞: 'Patrol to the Outer City gate arch',

  // ---- 四 · 乐坊听一曲（琴师阿箬） ----
  '主公来得正好。今晚这一段是《平沙》，先到台前看台上坐定——灯亮了、弦起了，再回来与我说话。':
    'You come at the right moment, my lord. Tonight it is "Level Sand" — first take a seat on the stand before the stage. Once the lamps are lit and the strings begin, come back and speak with me.',
  '看台就在台前，寻个灯下的位子坐一坐，听我起完这一曲。':
    'The stand is right before the stage. Find a seat under the lamps and hear this piece through.',
  '主公听完了？这一段可还入耳？': 'You heard it through, my lord? Did this piece please you?',
  '那便好。往后夜里开台，主公只管来，台前第一位给主公留着。':
    'Good. On any night the stage opens, just come — the first seat before the stage is kept for you.',
  '乐坊的铜拨片 · 开台前可先入席':
    'A bronze plectrum from the Music Hall · early seat before the show',
  到乐坊戏台的看台坐下听一曲: 'Sit on the Music Hall stand and hear a tune',

  // ---- 五 · 殿里那一页（户部主事钱衡） ----
  殿里那一页: 'The Page Inside',
  '主公若只在坊门口看，账永远是一张纸。去数枢殿推门进去，走近公案把屏风翻开；出来再到御道问卫临一句，今夜殿门何时落锁。两样都看过，回来告诉我。':
    'If you only look from the district gate, the ledger is always just paper. Go to the Hall of the Pivot, push the door open, and turn the screen by the desk. Then ask Wei Lin on the Imperial Way when the hall gates are locked tonight. See both, then come back and tell me.',
  '数枢殿的门、殿里的屏风、御道的卫临——还差着。':
    'The Hall of the Pivot, the screen inside, and Wei Lin on the Imperial Way — all still to do.',
  '殿里那一页看过了，卫临也问过了？那主公看的就不是一张纸了。':
    'You have seen the page inside and asked Wei Lin? Then what you saw is no longer just paper.',
  '好。往后主公进任何一殿，都知道该先看哪一页。':
    'Good. From now on, whenever you enter any hall, you will know which page to read first.',
  '户部的对账簿 · 殿内屏风与账册可对照':
    'A Revenue reconciliation ledger · compare it with the screens inside halls',
  推门进数枢殿: 'Push open the Hall of the Pivot',
  在数枢殿内翻开公案屏风: 'Open the screen by the desk inside the Hall of the Pivot',
  到御道问卫临今夜门禁: 'Ask Wei Lin on the Imperial Way about tonight’s gate curfew',

  // ---- 六 · 田伯的托付（南郊农庄老农田伯） ----
  田伯的托付: 'Tian Bo’s Errand',
  '农庄的菜畦空了大半，主公来得正好。替我种一畦、浇一遍水，等它熟了收上来；再送一篮到外城茶楼，那儿的茶博士等着新菜。':
    'Most of the farm plots stand empty, and you come at the right time. Plant a plot for me, water it once, and harvest when it ripens; then take a basket to the Outer City tea house — the tea keeper there is waiting for fresh greens.',
  '菜畦要种、要浇、要收，收了还得送去茶楼。农事急不得，也慢不得。':
    'The plot must be planted, watered and harvested, and the greens carried to the tea house. Farm work cannot be rushed, nor can it wait.',
  '菜都送到茶楼了？好，这一季总算没荒。':
    'The greens reached the tea house? Good — this season is not wasted after all.',
  '有劳主公。往后这农庄的收成，主公随时来取。':
    'My thanks, my lord. From now on, come take the farm’s harvest whenever you like.',
  '农庄的旧锄头 · 往后下地顺手些': 'The farm’s old hoe · easier work in the plots',
  在南郊农庄播下一畦种子: 'Plant a plot at the Southern Farm',
  给播下的菜畦浇一遍水: 'Water the planted plot once',
  等菜熟了再收一畦上来: 'Wait for the crop to ripen and harvest a plot',
  把新菜送到外城茶楼: 'Deliver the fresh greens to the Outer City tea house',

  // ---- 界面用词（委托卡、追踪面板、按钮） ----
  委托: 'Quest',
  可回禀: 'Ready',
  进行中: 'In progress',
  接下此事: 'Accept',
  回禀: 'Report back',
  回去向委托人复命: 'Return to the client',
  '路上留神。都走完了回来找我。': 'Mind the road. Come back to me once you have walked them all.',
};

/**
 * 委托参数化整句（中文模板即键）。
 *
 * <p>与固定词分开：模板要填 `{title}`/`{dist}`，门禁才能单独校验占位符两侧一致，
 * 不至于把一条漏了参数的英文印到屏上。</p>
 */
export const QUEST_TEMPLATES: Record<string, string> = {
  '接下委托 · {title}': 'Quest accepted · {title}',
  '委托 · {title}': 'Quest · {title}',
  '{count} 处要走 · 右键点地即可前往': '{count} stops · right-click the ground to go',
  '委托已成 · {title}': 'Quest complete · {title}',
  '委托可回禀 · {title}': 'Quest ready · {title}',
  '回去找{name}复命': 'Report back to {name}',
  '还差 {dist} 米': '{dist} m to go',
  '委托人 {dist} 米外': 'Client {dist} m away',
  '还差：{label}': '{label} to go',
  '接着了：{title}。头一处是「{label}」。': 'Taken: {title}. First stop: “{label}”.',
  '{name}把「{reward}」给主公了。': '{name} hands you “{reward}”.',
};
