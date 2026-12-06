// Minimal pairs: English sounds that are easy to mix up for Japanese speakers.
// Each pair differs by one sound. Listen and pick, or say it and see what the phone heard.

export interface SoundPair {
  a: string;
  b: string;
  ja: [string, string]; // meanings of a and b
}

export interface SoundSet {
  id: string;
  name: [string, string]; // [ja, en]
  label: [string, string]; // the two sounds, e.g. ["L", "R"]
  tip: [string, string]; // how to make the sounds [ja, en]
  pairs: SoundPair[];
}

const P = (a: string, b: string, ja: string, jb: string): SoundPair => ({ a, b, ja: [ja, jb] });

export const SOUND_SETS: SoundSet[] = [
  {
    id: "lr",
    name: ["L と R", "L and R"],
    label: ["L", "R"],
    tip: [
      "L：舌先を上の前歯の裏にしっかりつける。R：舌をどこにもつけず、少し奥に引いて唇を丸める（「ゥル」）。",
      "L: touch the tip of your tongue behind your top teeth. R: don't touch anything; pull the tongue back and round your lips.",
    ],
    pairs: [
      P("light", "right", "光、軽い", "右、正しい"),
      P("rice", "lice", "米、ご飯", "シラミ"),
      P("play", "pray", "遊ぶ", "祈る"),
      P("glass", "grass", "ガラス、コップ", "草"),
      P("fly", "fry", "飛ぶ", "揚げる"),
      P("long", "wrong", "長い", "間違った"),
      P("lock", "rock", "鍵をかける", "岩"),
      P("collect", "correct", "集める", "正しい"),
      P("load", "road", "荷物", "道路"),
      P("lane", "rain", "車線", "雨"),
      P("alive", "arrive", "生きている", "到着する"),
      P("cloud", "crowd", "雲", "群衆"),
      P("climb", "crime", "登る", "犯罪"),
      P("lamp", "ramp", "ランプ", "スロープ"),
      P("belly", "berry", "お腹", "ベリー"),
      P("flee", "free", "逃げる", "自由な、無料の"),
    ],
  },
  {
    id: "bv",
    name: ["B と V", "B and V"],
    label: ["B", "V"],
    tip: [
      "B：両唇を閉じてパッと開く。V：上の前歯を下唇に軽く当てて、震わせながら声を出す。",
      "B: close both lips, then open. V: rest your top teeth on your lower lip and buzz.",
    ],
    pairs: [
      P("berry", "very", "ベリー", "とても"),
      P("best", "vest", "最高の", "ベスト（服）"),
      P("ban", "van", "禁止する", "バン（車）"),
      P("boat", "vote", "ボート", "投票する"),
      P("bet", "vet", "賭ける", "獣医"),
      P("base", "vase", "基礎", "花瓶"),
      P("bowl", "vowel", "ボウル", "母音"),
      P("curb", "curve", "縁石", "カーブ"),
      P("marble", "marvel", "大理石", "驚く"),
      P("bolt", "volt", "ボルト（ねじ）", "ボルト（電圧）"),
    ],
  },
  {
    id: "th",
    name: ["TH と S", "TH and S"],
    label: ["TH", "S"],
    tip: [
      "TH：舌先を上下の歯で軽くはさんで息を出す。S：舌は歯の後ろで、歯の間から出さない。",
      "TH: put your tongue between your teeth and blow. S: keep your tongue behind your teeth.",
    ],
    pairs: [
      P("think", "sink", "考える", "沈む、流し台"),
      P("thick", "sick", "厚い", "病気の"),
      P("thing", "sing", "物、こと", "歌う"),
      P("mouth", "mouse", "口", "ネズミ"),
      P("path", "pass", "小道", "通る、渡す"),
      P("thank", "sank", "感謝する", "沈んだ"),
      P("worth", "worse", "価値がある", "もっと悪い"),
      P("faith", "face", "信頼", "顔"),
      P("thumb", "sum", "親指", "合計"),
      P("theme", "seem", "テーマ", "〜に見える"),
    ],
  },
  {
    id: "dh",
    name: ["TH と D・Z", "TH, D and Z"],
    label: ["TH", "D/Z"],
    tip: [
      "this / they の TH は、舌を歯ではさんだまま声を出す（震える音）。「ザ」や「ダ」にならないように。",
      "The TH in \"this\" and \"they\" is voiced: tongue between your teeth, and use your voice. Not \"za\" or \"da\".",
    ],
    pairs: [
      P("they", "day", "彼ら", "日"),
      P("there", "dare", "そこに", "思い切って〜する"),
      P("then", "den", "それから", "巣穴"),
      P("though", "dough", "〜だけど", "パン生地"),
      P("breathe", "breeze", "呼吸する", "そよ風"),
      P("clothing", "closing", "衣類", "閉まること"),
      P("those", "doze", "それらの", "うたた寝する"),
      P("then", "zen", "それから", "禅"),
    ],
  },
  {
    id: "fh",
    name: ["F と H", "F and H"],
    label: ["F", "H"],
    tip: [
      "F：上の前歯を下唇に当てて息を出す。日本語の「フ」より強くこする。H：口を開けて、のどから息だけ。",
      "F: top teeth on your lower lip and blow (stronger than Japanese 「フ」). H: open mouth, just breath.",
    ],
    pairs: [
      P("food", "hood", "食べ物", "フード（帽子）"),
      P("fall", "hall", "落ちる、秋", "ホール"),
      P("fair", "hair", "公平な", "髪"),
      P("fire", "hire", "火", "雇う"),
      P("feet", "heat", "足（複数）", "熱"),
      P("fold", "hold", "たたむ", "持つ"),
      P("fear", "hear", "恐れ", "聞こえる"),
      P("fit", "hit", "合う", "打つ"),
      P("fat", "hat", "脂肪、太った", "帽子"),
      P("fight", "height", "戦う", "高さ"),
    ],
  },
  {
    id: "si",
    name: ["SI と SHI", "S and SH"],
    label: ["S", "SH"],
    tip: [
      "see / sit の S は「シ」ではなく「スィ」。舌を歯の後ろに置いて、唇は丸めない。SH は唇を前に突き出す。",
      "\"see\" and \"sit\" start with S, not 「シ」. Keep your lips flat. For SH, push your lips forward.",
    ],
    pairs: [
      P("see", "she", "見る", "彼女"),
      P("seat", "sheet", "座席", "シーツ、紙"),
      P("sip", "ship", "少しずつ飲む", "船"),
      P("sell", "shell", "売る", "貝殻"),
      P("save", "shave", "救う、貯める", "剃る"),
      P("sock", "shock", "靴下", "衝撃"),
      P("sign", "shine", "合図、看板", "輝く"),
      P("sort", "short", "種類", "短い"),
      P("sue", "shoe", "訴える", "靴"),
      P("sour", "shower", "酸っぱい", "シャワー"),
    ],
  },
  {
    id: "ii",
    name: ["短い i と 長い ee", "Short i and long ee"],
    label: ["i", "ee"],
    tip: [
      "ship の i は短くて力を抜いた「イ」（エに近い）。sheep の ee は口を横に引いて長く「イー」。",
      "The i in \"ship\" is short and relaxed (close to 「エ」). The ee in \"sheep\" is long; smile a little.",
    ],
    pairs: [
      P("ship", "sheep", "船", "羊"),
      P("live", "leave", "住む", "去る"),
      P("hit", "heat", "打つ", "熱"),
      P("fill", "feel", "満たす", "感じる"),
      P("sit", "seat", "座る", "座席"),
      P("chip", "cheap", "かけら", "安い"),
      P("bin", "bean", "ゴミ箱", "豆"),
      P("still", "steal", "まだ", "盗む"),
      P("rich", "reach", "金持ちの", "届く"),
      P("will", "wheel", "〜だろう", "車輪"),
    ],
  },
  {
    id: "au",
    name: ["a と u（ア の音）", "a and u (\"a\" sounds)"],
    label: ["æ", "ʌ"],
    tip: [
      "cat の a は「エ」と「ア」の中間で口を大きく横に開く。cut の u は短く軽い「ア」で、口はあまり開けない。",
      "The a in \"cat\" is between 「エ」 and 「ア」: open wide. The u in \"cut\" is a short, relaxed 「ア」.",
    ],
    pairs: [
      P("cat", "cut", "猫", "切る"),
      P("hat", "hut", "帽子", "小屋"),
      P("bag", "bug", "かばん", "虫"),
      P("ran", "run", "走った", "走る"),
      P("match", "much", "試合、合う", "たくさん"),
      P("cap", "cup", "帽子", "カップ"),
      P("fan", "fun", "ファン、扇風機", "楽しみ"),
      P("bat", "but", "バット", "しかし"),
      P("lack", "luck", "不足", "運"),
      P("began", "begun", "始めた", "始められた"),
    ],
  },
  {
    id: "er",
    name: ["er と ar・or", "er, ar and or"],
    label: ["er", "ar/or"],
    tip: [
      "work / first の er・ir・or は、口をあまり開けずに舌を丸めた「ア〜」。walk / fast は口を大きく開ける。",
      "The \"er\" in \"work\" and \"first\" is said with a small mouth and a curled tongue. \"walk\" and \"fast\" open wide.",
    ],
    pairs: [
      P("work", "walk", "働く", "歩く"),
      P("first", "fast", "最初の", "速い"),
      P("hurt", "heart", "傷つける", "心臓、心"),
      P("burn", "barn", "燃える", "納屋"),
      P("firm", "farm", "会社、堅い", "農場"),
      P("shirt", "short", "シャツ", "短い"),
      P("bird", "board", "鳥", "板"),
      P("fur", "far", "毛皮", "遠い"),
      P("turn", "torn", "回る", "破れた"),
      P("curl", "call", "巻き毛、カールする", "呼ぶ、電話する"),
    ],
  },
];

export const soundSet = (id: string) => SOUND_SETS.find((s) => s.id === id);
