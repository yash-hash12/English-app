#!/usr/bin/env python3
"""Builds the app's word database (public/data/*) from ./sources.

Run scripts/fetch-sources.sh first. Sources and licences:
  EJDict-hand (public domain)              English → Japanese meanings
  WordNet 3.1 (WordNet licence)            English definitions, parts of speech
  CMU Pronouncing Dictionary (BSD-style)   pronunciation → IPA
  Tatoeba (CC BY 2.0 FR)                   example sentences with Japanese translations
  NGSL 1.01 / TSL (CC BY-SA 4.0)           core word lists and their word forms
  wordfreq (data CC BY-SA 4.0)             word frequencies
"""
import ast
import bz2
import collections
import glob
import heapq
import json
import os
import re

import rdata
from wordfreq import zipf_frequency

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "sources")
OUT = os.path.join(ROOT, "public", "data")
WN = os.path.join(SRC, "npm", "wordnet-db-3.1.14", "package", "dict")
CMU = os.path.join(SRC, "npm", "cmu-pronouncing-dictionary-3.0.0", "package", "index.js")

# Words the app never suggests (slurs). People can still add anything themselves.
BLOCK = {"nigger", "nigga", "faggot", "fag", "retard", "chink", "spic", "kike", "tranny", "cunt", "whore", "slut"}

# Function words: kept in the dictionary, left out of the built-in study levels.
FUNCTION = set(
    """a an the and or but nor so yet if then than because while though although since until unless whether as
    of to in on at by for from with without within into onto upon about above below over under between among
    through during before after against across along around behind beside besides beyond toward towards via per
    i me my mine myself you your yours yourself he him his himself she her hers herself it its itself we us our
    ours ourselves they them their theirs themselves this that these those who whom whose which what whatever
    whoever where when why how there here be am is are was were been being have has had do does did will would
    shall should can could may might must ought not no yes all any some each every either neither both few many
    much more most other another such own same one none nothing something anything everything someone anyone
    everyone somebody anybody everybody also too very just only even still already up down out off away back
    o'clock mr mrs ms dr etc ok""".split()
)

# Modern / casual meanings EJDict lacks (shown first). Andy finds words in anime, games and YouTube.
OVERRIDES = {
    "awesome": ["すごい", "最高の"],
    "cool": ["かっこいい", "涼しい", "冷静な"],
    "cute": ["かわいい"],
    "okay": ["オーケー", "大丈夫", "いいよ"],
    "ok": ["オーケー", "大丈夫", "いいよ"],
    "hey": ["ねえ", "おい", "やあ"],
    "yeah": ["うん", "そう"],
    "yep": ["うん"],
    "nope": ["ううん", "いや"],
    "wow": ["わあ", "すごい"],
    "sorry": ["ごめんなさい", "すみません", "残念に思う"],
    "thanks": ["ありがとう"],
    "please": ["お願いします", "どうぞ"],
    "guy": ["男", "やつ", "（複数で）みんな"],
    "dude": ["やつ", "おい（呼びかけ）"],
    "stuff": ["もの", "こと", "物事"],
    "kinda": ["ちょっと", "なんか"],
    "gotta": ["〜しなきゃ"],
    "wanna": ["〜したい"],
    "gonna": ["〜するつもり", "〜しそう"],
    "epic": ["すごい", "壮大な"],
    "weird": ["変な", "奇妙な"],
    "crazy": ["めちゃくちゃな", "おかしい", "夢中な"],
    "totally": ["完全に", "まったく", "マジで"],
    "literally": ["文字通り", "マジで"],
    "hilarious": ["めちゃくちゃ面白い"],
    "spoiler": ["ネタバレ"],
    "meme": ["ミーム"],
    "vibe": ["雰囲気", "ノリ"],
    "streamer": ["配信者"],
    "stream": ["配信する", "小川", "流れ"],
    "subscribe": ["（チャンネル）登録する", "定期購読する"],
    "binge": ["一気見する", "やりすぎる"],
    "chill": ["まったりする", "落ち着く", "冷たさ"],
    "hang": ["掛ける", "ぶら下がる", "遊ぶ（hang out）"],
    "boss": ["ボス", "上司"],
    "noob": ["初心者"],
    "lol": ["笑"],
    "app": ["アプリ"],
    "smartphone": ["スマホ"],
    "online": ["オンラインの", "ネットで"],
    "website": ["ウェブサイト", "ホームページ"],
    "email": ["メール", "メールを送る"],
    "text": ["文章", "（携帯の）メッセージ", "メッセージを送る"],
    "post": ["投稿する", "郵便", "柱"],
    "upload": ["アップロードする"],
    "download": ["ダウンロードする"],
    "level": ["レベル", "水準", "高さ"],
    "anime": ["アニメ"],
    "manga": ["マンガ"],
    "sushi": ["寿司"],
    "karaoke": ["カラオケ"],
    "emoji": ["絵文字"],
    "selfie": ["自撮り"],
    "awkward": ["気まずい", "ぎこちない"],
    "annoying": ["うっとうしい", "イライラさせる"],
    "amazing": ["すごい", "驚くべき"],
    "huge": ["巨大な", "ものすごい"],
    "basically": ["基本的に", "要するに"],
    "seriously": ["本気で", "マジで", "深刻に"],
    "actually": ["実は", "実際に"],
    "anyway": ["とにかく", "ともかく"],
    "whatever": ["何でも", "どうでもいい"],
    # Everyday senses EJDict lists late for some core words.
    "well": ["よく", "うまく", "ええと", "井戸"],
    "day": ["日", "1日", "昼間"],
    "look": ["見る", "〜に見える", "顔つき"],
    "want": ["ほしい", "〜したい", "必要とする"],
    "like": ["好き", "〜のような", "〜のように"],
    "lot": ["たくさん（a lot）", "くじ", "区画"],
    "mean": ["意味する", "つもりで言う", "意地悪な"],
    "kid": ["子ども", "からかう"],
    "watch": ["見る", "腕時計", "見守る"],
    "fine": ["元気な", "素晴らしい", "晴れた", "罰金"],
    "bear": ["クマ", "耐える", "産む"],
    "point": ["点", "要点", "指さす"],
    "base": ["基礎", "基地", "〜に基づかせる"],
    "check": ["確認する", "調べる", "小切手"],
    "miss": ["見逃す", "乗り遅れる", "〜がいなくて寂しい"],
    "match": ["試合", "マッチ", "合う"],
    "company": ["会社", "仲間", "来客"],
    "deal": ["取引", "扱う", "たくさん（a great deal）"],
    "present": ["プレゼント", "現在の", "出席している"],
    "staff": ["スタッフ", "職員"],
    "message": ["メッセージ", "伝言"],
    "version": ["バージョン", "版"],
    "strategy": ["戦略", "作戦"],
    "campaign": ["キャンペーン", "運動"],
    "network": ["ネットワーク", "網"],
    "quality": ["質", "品質", "特質"],
    "relationship": ["関係", "つながり"],
    "option": ["選択肢", "オプション"],
    "facility": ["施設", "設備"],
    "property": ["財産", "所有物", "特性"],
    "traditional": ["伝統的な"],
    "organization": ["組織", "団体"],
    "application": ["申し込み", "アプリ", "適用"],
    "benefit": ["利益", "恩恵", "手当"],
    "court": ["裁判所", "コート", "中庭"],
    "bank": ["銀行", "土手"],
    "firm": ["会社", "堅い", "しっかりした"],
    "cell": ["細胞", "携帯電話", "独房"],
    "address": ["住所", "あて名", "演説"],
    "screen": ["画面", "スクリーン", "ついたて"],
    "file": ["ファイル", "書類", "やすり"],
    "club": ["クラブ", "部", "こん棒"],
    "issue": ["問題", "発行する", "（雑誌の）号"],
    "business": ["仕事", "商売", "会社"],
    "account": ["口座", "アカウント", "説明"],
    "course": ["コース", "講座", "もちろん（of course）"],
    "note": ["メモ", "注意する", "覚え書き"],
    "draw": ["描く", "引く", "引き分け"],
    "sign": ["合図", "標識", "署名する"],
    "august": ["8月", "威厳のある"],
    # Modern words and senses (phones, games, media, cafés).
    "video": ["動画", "ビデオ", "映像"],
    "internet": ["インターネット", "ネット"],
    "laptop": ["ノートパソコン"],
    "wifi": ["Wi-Fi", "無線LAN"],
    "username": ["ユーザー名"],
    "login": ["ログイン"],
    "hashtag": ["ハッシュタグ"],
    "podcast": ["ポッドキャスト"],
    "blog": ["ブログ"],
    "vlog": ["Vlog", "動画ブログ"],
    "screenshot": ["スクリーンショット", "スクショ"],
    "influencer": ["インフルエンサー"],
    "youtuber": ["ユーチューバー"],
    "streamer": ["配信者", "ストリーマー"],
    "streaming": ["配信", "ストリーミング"],
    "gamer": ["ゲーマー"],
    "chatbot": ["チャットボット"],
    "headphones": ["ヘッドホン"],
    "earphones": ["イヤホン"],
    "bluetooth": ["ブルートゥース"],
    "cellphone": ["携帯電話"],
    "vending machine": ["自動販売機", "自販機"],
    "convenience store": ["コンビニ"],
    "latte": ["ラテ", "カフェラテ"],
    "ramen": ["ラーメン"],
    "otaku": ["オタク"],
    "cosplay": ["コスプレ"],
    "sneakers": ["スニーカー"],
    "hoodie": ["パーカー"],
    "jeans": ["ジーンズ", "ジーパン"],
    "t-shirt": ["Tシャツ"],
    "takeout": ["テイクアウト", "持ち帰り"],
    "fries": ["フライドポテト"],
    "burger": ["ハンバーガー"],
    "lyrics": ["歌詞"],
    "level up": ["レベルアップする"],
    "tablet": ["タブレット", "錠剤"],
    "charger": ["充電器"],
    "episode": ["（ドラマなどの）回", "エピソード", "出来事"],
    "click": ["クリックする", "カチッと鳴る"],
    "swipe": ["スワイプする", "（カードを）通す"],
    "scroll": ["スクロールする", "巻物"],
    "channel": ["チャンネル", "水路", "海峡"],
    "follower": ["フォロワー", "信奉者"],
    "comic": ["マンガ", "喜劇の", "おもしろい"],
    "cartoon": ["アニメ", "漫画"],
    "subtitle": ["字幕", "副題"],
    "cashier": ["レジ係"],
    "coupon": ["クーポン", "割引券"],
    "season": ["季節", "（ドラマの）シーズン", "味つけをする"],
    "link": ["リンク", "つながり", "つなぐ"],
    "tap": ["タップする", "軽くたたく", "蛇口"],
    "share": ["共有する", "分ける", "分け前"],
    "comment": ["コメント", "意見"],
    "content": ["内容", "コンテンツ", "満足して"],
    "creator": ["作者", "クリエイター"],
    "drama": ["ドラマ", "演劇"],
    "singer": ["歌手"],
    "battery": ["電池", "バッテリー"],
    "skill": ["技術", "スキル", "腕前"],
    "item": ["項目", "品物", "アイテム"],
    "lag": ["遅れ", "ラグ", "遅れる"],
    "game": ["ゲーム", "試合", "遊び"],
    "character": ["キャラクター", "登場人物", "性格"],
    "series": ["シリーズ", "連続"],
    "concert": ["コンサート", "演奏会"],
    "chat": ["おしゃべり", "チャット", "雑談する"],
    "order": ["注文", "順番", "命令"],
    "bill": ["お会計", "お札", "法案"],
    "tip": ["チップ", "コツ", "先端"],
    "receipt": ["レシート", "領収書"],
    # Core words whose first dictionary sense is rare, old or broken.
    "story": ["話", "物語", "階"],
    "computer": ["コンピューター", "パソコン"],
    "news": ["ニュース", "知らせ"],
    "data": ["データ", "資料"],
    "decide": ["決める", "決心する"],
    "ask": ["尋ねる", "頼む", "質問する"],
    "power": ["力", "電力", "権力"],
    "employee": ["従業員", "社員"],
    "worker": ["労働者", "働く人"],
    "sleep": ["眠る", "睡眠"],
    "fish": ["魚", "釣りをする"],
    "dress": ["ドレス", "ワンピース", "服を着る"],
    "image": ["イメージ", "画像", "像"],
    "style": ["スタイル", "やり方", "様式"],
    "seat": ["席", "座席"],
    "baby": ["赤ちゃん"],
    "bar": ["バー", "棒", "（チョコなどの）1本"],
    "track": ["曲", "跡", "線路"],
    "rock": ["岩", "ロック（音楽）", "揺れる"],
    "dream": ["夢", "夢を見る"],
    "shape": ["形", "形作る"],
    "generation": ["世代", "発生"],
    "speech": ["スピーチ", "演説", "話すこと"],
    "officer": ["警察官", "役人", "将校"],
    "access": ["アクセス", "利用する権利", "接近"],
    "fun": ["楽しいこと", "楽しみ", "おもしろい"],
    "amount": ["量", "総額", "（〜に）達する"],
    "project": ["計画", "プロジェクト", "投影する"],
    "round": ["丸い", "一周", "（〜を）回って"],
    "rest": ["休み", "残り", "休む"],
    "single": ["たった一つの", "独身の", "片道の"],
    "society": ["社会", "協会"],
    "choice": ["選択", "選んだもの"],
    "notice": ["気づく", "お知らせ", "掲示"],
    "wonder": ["不思議に思う", "〜かなと思う", "驚き"],
    "least": ["最も少ない", "少なくとも（at least）"],
    "old": ["古い", "年をとった", "〜歳の"],
    "never": ["一度も〜ない", "決して〜ない"],
    "official": ["公式の", "職員", "役人"],
    "station": ["駅", "署", "局"],
    "medium": ["中くらいの", "手段", "媒体"],
    "however": ["しかし", "どんなに〜でも"],
    "case": ["場合", "ケース", "事件"],
    "bit": ["少し（a bit）", "かけら"],
    "development": ["発達", "開発"],
    "type": ["タイプ", "種類", "（キーボードで）打つ"],
    "free": ["自由な", "無料の", "暇な"],
    "moment": ["瞬間", "ちょっとの間"],
    "cover": ["覆う", "カバー", "表紙"],
    "film": ["映画", "フィルム", "膜"],
    "design": ["デザイン", "設計", "設計する"],
    "rise": ["上がる", "昇る", "増加"],
    "community": ["地域社会", "コミュニティー"],
    "particular": ["特定の", "特別な", "好みがうるさい"],
    "date": ["日付", "デート", "日付を書く"],
    "model": ["モデル", "模型", "型"],
    "site": ["場所", "（ウェブ）サイト", "用地"],
    "charge": ["料金", "充電する", "責任"],
    "concern": ["心配", "関係する", "関心事"],
    "product": ["製品", "産物"],
    "effect": ["効果", "影響", "結果"],
    "drive": ["運転する", "ドライブ", "追い立てる"],
    "add": ["加える", "足す"],
    "improve": ["改善する", "上達する", "よくなる"],
    "couple": ["2,3の（a couple of）", "カップル", "夫婦"],
    "measure": ["測る", "対策", "寸法"],
    "serve": ["（食事を）出す", "仕える", "役立つ"],
    "field": ["分野", "野原", "競技場"],
    "vote": ["投票する", "票"],
    "realize": ["気づく", "理解する", "実現する"],
    "performance": ["演技", "公演", "成績"],
    "chance": ["チャンス", "可能性", "偶然"],
    "mention": ["言及する", "触れる"],
    "culture": ["文化", "教養"],
    "lie": ["うそ", "横になる", "うそをつく"],
    "reduce": ["減らす", "下げる"],
    "discuss": ["話し合う", "議論する"],
    "apply": ["申し込む", "応募する", "適用する"],
    "heart": ["心", "心臓", "中心"],
    "source": ["源", "情報源", "原因"],
    "manage": ["なんとか〜する", "管理する", "経営する"],
    "feature": ["特徴", "機能", "特集"],
    "pretty": ["かわいい", "きれいな", "かなり"],
    "pause": ["一時停止", "止まる", "小休止"],
    "key": ["かぎ", "鍵となる", "キー"],
    "structure": ["構造", "建造物"],
    "drug": ["薬", "麻薬"],
    "director": ["監督", "取締役", "指導者"],
    "advantage": ["利点", "有利"],
    "solution": ["解決策", "答え", "溶液"],
    "capital": ["首都", "大文字", "資本"],
    "treatment": ["治療", "扱い"],
    "energy": ["エネルギー", "元気", "精力"],
    "positive": ["前向きな", "肯定的な", "確信している"],
    "search": ["探す", "検索する", "調べる"],
    "career": ["キャリア", "職業", "経歴"],
    "disease": ["病気"],
    "balance": ["バランス", "つり合い", "残高"],
    "memory": ["記憶", "思い出", "メモリー"],
    "credit": ["クレジット", "信用", "功績"],
    "prefer": ["〜のほうを好む", "むしろ〜したい"],
    "variety": ["いろいろ", "種類", "多様性"],
    "responsibility": ["責任"],
    "original": ["最初の", "独創的な", "オリジナルの"],
    "still": ["まだ", "それでも", "静かな"],
    "very": ["とても", "非常に", "まさにその"],
    "glue": ["のり", "接着剤"],
}
DISPLAY = {"august": "August", "youtuber": "YouTuber", "bluetooth": "Bluetooth", "t-shirt": "T-shirt"}
GRAMMAR_MARKS = {"名", "形", "動", "副", "自", "他", "前", "接", "間", "代", "助"}

HIRA_KATA_KANJI = re.compile(r"[぀-ヿ一-鿿]")
KANJI = re.compile(r"[一-鿿]")


def ensure(d):
    os.makedirs(d, exist_ok=True)


# --- EJDict ---------------------------------------------------------------------------------


def load_ejdict():
    ent = {}
    for f in sorted(glob.glob(os.path.join(SRC, "ejdict", "*.txt"))):
        for line in open(f, encoding="utf-8"):
            line = line.rstrip("\n")
            if "\t" not in line:
                continue
            h, m = line.split("\t", 1)
            for w in (x.strip() for x in h.split(",")):
                if w and w not in ent:
                    ent[w] = m.strip()
    # "=OK,O.K." style cross references: use the referenced entry's meaning.
    for w, m in list(ent.items()):
        r = re.match(r"^=([^/;]+?)(?:\s*/|$)", m)
        if r:
            ref = r.group(1).split(",")[0].strip()
            if ref in ent and not ent[ref].startswith("="):
                rest = m[r.end():].strip()
                ent[w] = ent[ref] + (" / " + rest if rest else "")
    return ent


FRAGMENT = re.compile(r"^(?:=.*|の|なる|する|させる|こと|もの|ある|いる|にも|[のを].*[一-鿿ァ-ヿ].*)$")
PAREN = re.compile(r"\([^()]*\)|（[^（）]*）")
SENSE_SPLIT = re.compile(r"\s+/\s+|\s+・|(?<=[)）])・")


def clean(s):
    s = re.sub(r"\{[^}]*\}", "", s)
    s = re.sub(r"〈[UC]〉", "", s)
    s = re.sub(r"《[^》]*》", "", s)
    s = re.sub(r"〈[^〉]*?が〉", "", s)  # subject markers such as 〈人が〉
    s = s.replace("〈", "").replace("〉", "")
    s = re.sub(r"\([^()]*[A-Za-z][^()]*\)", "", s)  # English hints such as (brightness)
    s = re.sub(r"\[[^\]]*\]", "", s)
    s = s.replace("『", "").replace("』", "")
    s = s.replace("…", "〜")
    s = re.sub(r"\s{2,}", " ", s).strip(" ;,・")
    return s


def senses_of(raw):
    out = []
    for part in SENSE_SPLIT.split(raw):
        c = clean(part)
        if not c or not HIRA_KATA_KANJI.search(c):
            continue
        if len(c) > 46:
            c = c[:45].rstrip("、,;・") + "…"
        if c not in out:
            out.append(c)
    return out[:6]


def terms_of(sense_raw):
    terms = []
    sense_raw = re.sub(r"《[^》]*》", "", sense_raw)
    for t in re.findall(r"『([^』]+)』", sense_raw):
        for p in re.split(r"[,，、;；]", t):
            p = clean(p)
            p = re.sub(r"^〜を", "", p).strip()
            p = re.sub(r"^\([^)]*\)", "", p).strip()
            if p in GRAMMAR_MARKS or FRAGMENT.match(p):
                continue
            if p and HIRA_KATA_KANJI.search(p) and len(p) <= 14 and p not in terms:
                terms.append(p)
    return terms


def short_meanings(raw, n=3):
    """Up to n key translations (EJDict marks them with 『』), preferring different senses."""
    out, used = [], set()
    for si, sense in enumerate(SENSE_SPLIT.split(raw)):
        took = 0
        cands = terms_of(sense)
        if si == 0 and not cands:
            first = re.split(r"[,，、;；]", PAREN.sub("", clean(re.sub(r"《[^》]*》", "", sense))))[0].strip()
            first = re.sub(r"^\([^)]*\)", "", re.sub(r"^〜を", "", first)).strip()
            if first and HIRA_KATA_KANJI.search(first) and len(first) <= 10:
                cands = [first]
        for t in cands:
            if t in out:
                continue
            ks = set(KANJI.findall(t))
            if out and ks & used:
                continue
            out.append(t)
            used |= ks
            took += 1
            if took >= (2 if si == 0 else 1) or len(out) >= n:
                break
        if len(out) >= n:
            break
    if not out:
        for sense in senses_of(raw)[:2]:
            first = re.split(r"[,，、;；]", PAREN.sub("", sense))[0].strip()
            first = re.sub(r"^〜を", "", first)
            if first and first not in out:
                out.append(first[:14])
    return out


# --- Hand-written phrases and collocations (shared with the app's Phrases and Collocations trainings) ---

PHRASES = os.path.join(ROOT, "src", "content", "phrases.json")
COLLOCATIONS = os.path.join(ROOT, "src", "content", "collocations.json")


def to_marked(s):
    """'I'll {pick} you [up] at…' → "I'll {pick you up} at…" (one marked span, as in the dictionary)."""
    starts = [i for i, ch in enumerate(s) if ch in "{["]
    ends = [i for i, ch in enumerate(s) if ch in "}]"]
    if not starts or not ends:
        return None
    a, b = starts[0], ends[-1]
    return s[:a] + "{" + re.sub(r"[{}\[\]]", "", s[a:b + 1]) + "}" + s[b + 1:]


def load_phrases():
    d = json.load(open(PHRASES, encoding="utf-8"))
    out = {}  # key -> (display, meanings, definition, [marked example, Japanese])
    split = lambda ja: [t.strip() for t in re.split(r"[、,]", ja) if t.strip()][:3]
    for p in d["phrasal"]:
        k = f'{p["v"]} {p["p"]}'
        out[k] = (k, split(p["ja"]), p.get("en"), [to_marked(p["x"][0]), p["x"][1]])
    for s in json.load(open(COLLOCATIONS, encoding="utf-8"))["sets"]:
        for c in s["items"]:
            out[c["c"].lower()] = (c["c"], split(c["ja"]), None, [to_marked(c["x"][0]), c["x"][1]])
    for e in d["expr"]:
        out[e["w"].lower()] = (e["w"], e["ja"][:3], None, [e["x"][0], e["x"][1]])
    return out


# Simple English definitions for very common words where WordNet's wording is wrong for
# the Japanese meaning shown, or too technical for a beginner.
EN_DEF = {
    'well': 'in a good or satisfactory way',
    'want': 'to wish to have or do something',
    'like': 'to enjoy something or think it is nice',
    'make': 'to create or produce something',
    'take': 'to get hold of something and carry it',
    'time': 'what we measure in hours and minutes',
    'thing': 'an object, idea or event that you do not name exactly',
    'need': 'something that you must have',
    'mean': 'to have a particular meaning',
    'last': 'coming at the end, after all the others',
    'call': 'to phone someone; to say a name loudly',
    'show': 'to let someone see something',
    'life': 'the time when a person is alive',
    'change': 'to make something different',
    'long': 'measuring a great distance or time',
    'write': 'to make letters or words on paper or a screen',
    'great': 'very good; very large',
    'number': 'a word or sign like 1, 2 or 3',
    'part': 'a piece of something',
    'point': 'a small dot; the main idea of what someone says',
    'help': 'to make it easier for someone to do something',
    'put': 'to move something into a place',
    'end': 'the last part of something',
    'world': 'the earth and all the people and things on it',
    'let': 'to allow someone to do something',
    'keep': 'to have something and not give it away',
    'hear': 'to notice sounds with your ears',
    'system': 'a group of things or ways of doing things that work together',
    'question': 'something you ask to get an answer',
    'study': 'the activity of learning about a subject',
    'hand': 'the part of your body at the end of your arm',
    'state': 'the condition that something is in',
    'area': 'a part of a place, town or country',
    'open': 'not closed',
    'order': 'a request to buy or get something, as in a restaurant',
    'hold': 'to have something in your hands',
    'far': 'a long way away',
    'program': 'a show on TV or radio; instructions for a computer',
    'form': 'the shape of something; a paper with spaces to fill in',
    'support': 'to help someone or hold something up',
    'side': 'the left or right part of something',
    'party': 'an event where people meet to have fun',
    'whole': 'all of something',
    'care': 'looking after someone or something to keep them safe and well',
    'bear': 'a large, strong wild animal with thick fur',
    'water': 'the clear liquid in rivers and rain that we drink',
    'power': 'strength or energy; electricity',
    'value': 'how much something is worth',
    'stay': 'to remain in a place',
    'light': 'the brightness from the sun or a lamp that lets us see',
    'develop': 'to grow, or make something grow, bigger or better',
    'figure': "a number; the shape of a person's body",
    'class': 'a group of students who learn together',
    'clear': 'easy to see through or understand; with no clouds',
    'color': 'red, blue, green and so on',
    'sound': 'something that you hear',
    'paper': 'thin material for writing on; a newspaper',
    'near': 'not far away',
    'account': 'a record of your money in a bank; your profile on a website or app',
    'table': 'a piece of furniture with a flat top and legs',
    'forward': 'toward the front',
    'please': 'a polite word you use when you ask for something',
    'phone': 'a device for talking to people who are far away',
    'white': 'the color of snow or milk',
    'raise': 'to lift or move something up',
    'charge': 'the price you pay for something; to put electricity into a battery',
    'sense': 'one of the powers of sight, hearing, smell, taste and touch',
    'cover': 'to put something over something else',
    'father': 'a male parent',
    'maybe': 'perhaps; it is possible',
    'perhaps': 'possibly; maybe',
    'draw': 'to make a picture with a pen or pencil',
    'practice': 'doing something again and again to get better at it',
    'step': 'the movement of lifting your foot and putting it down; one stage of a process',
    'think': 'to have an idea or opinion; to use your mind',
    'people': 'men, women and children',
    'now': 'at this time',
    'new': 'recently made, bought or started',
    'right': 'on the side opposite left; correct',
    'idea': 'a thought or plan',
    'present': 'a gift; the time now',
    'price': 'the amount of money you pay for something',
    'story': 'a description of events, real or imagined',
    'stand': 'to be on your feet',
    'require': 'to need something',
    'reservation': 'an arrangement to keep a seat, table or room for you',
    'borrow': 'to take something and give it back later',
    'library': 'a place where you can read or borrow books',
}


# --- WordNet ------------------------------------------------------------------------------


def load_wordnet():
    idx = collections.defaultdict(list)
    gloss = {}
    for pos, fn in (("n", "noun"), ("v", "verb"), ("a", "adj"), ("r", "adv")):
        for line in open(os.path.join(WN, f"index.{fn}"), encoding="utf-8", errors="replace"):
            if line.startswith(" "):
                continue
            p = line.split()
            lemma, synset_cnt, p_cnt = p[0], int(p[2]), int(p[3])
            rest = p[4 + p_cnt:]
            tagsense = int(rest[1])
            offsets = rest[2:2 + synset_cnt]
            idx[lemma].append((pos, tagsense, offsets))
        for line in open(os.path.join(WN, f"data.{fn}"), encoding="utf-8", errors="replace"):
            if line.startswith(" ") or " | " not in line:
                continue
            gloss[(pos, line[:8])] = line.split(" | ", 1)[1].strip()
    return idx, gloss


def simplify_def(g):
    d = g.split('; "')[0].split(";")[0].strip().strip('"')
    d = re.sub(r"^\([^)]*\)\s*", "", d)  # "(physics) …", "(often used as …) …"
    d = re.sub(r"\s*\([^)]*\)", "", d)
    return d.strip()


def ja_pos(m):
    """Guess the part of speech of a Japanese meaning: 借りる → v, 幸福な → a, 予約 → n."""
    m = re.sub(r"[（(][^）)]*[）)]", "", m or "").strip()
    if not m or re.search(r"[ァ-ヿ]$", m):
        return "n"
    if re.search(r"(する|させる|される)$", m) or re.search(r"[うくぐすつぬぶむる]$", m):
        return "v"
    if re.search(r"(な|の|しい|[^違思願戦匂祝]い)$", m):
        return "a"
    return "n"


def wn_info(idx, gloss, word, zf, ja_first=""):
    ents = idx.get(word.lower().replace(" ", "_"))
    if not ents:
        return None
    ents = sorted(ents, key=lambda e: -e[1])
    # Use the part of speech of the Japanese meaning shown first, so the English definition
    # explains the same thing (train: 列車 → the noun, not "to teach").
    want = ja_pos(ja_first)
    match = [e for e in ents if e[0] == want or (want == "a" and e[0] == "s")]
    pos, _, offs = match[0] if match else ents[0]
    forms = {word.lower()} | {word.lower() + x for x in ("s", "es", "ed", "d", "ing", "er")}
    # Of the first three senses of that part of speech, prefer the one in the plainest words
    # that doesn't explain the word with itself ("cause to change").
    best, best_score = None, -99
    for rank, off in enumerate(offs[:3]):
        g = gloss.get((pos, off), "")
        d = simplify_def(g)
        toks = re.findall(r"[a-z]+", d.lower())
        if not toks:
            continue
        plain = sum(zf(t) for t in toks) / len(toks)
        circular = any(t in forms for t in toks)
        score = plain - 0.06 * len(toks) - 0.7 * rank - (2.5 if circular else 0)
        if score > best_score:
            best, best_score = (d, re.findall(r'"([^"]+)"', g)), score
    if not best:
        return None
    examples = []
    for off in offs[:3]:
        examples += re.findall(r'"([^"]+)"', gloss.get((pos, off), ""))
    return [e[0] for e in ents], best[0], examples


# --- CMU → IPA ----------------------------------------------------------------------------

VOW = {"AA": "ɑː", "AE": "æ", "AH": "ʌ", "AO": "ɔː", "AW": "aʊ", "AY": "aɪ", "EH": "e", "ER": "ɜːr", "EY": "eɪ",
       "IH": "ɪ", "IY": "iː", "OW": "oʊ", "OY": "ɔɪ", "UH": "ʊ", "UW": "uː"}
CONS = {"B": "b", "CH": "tʃ", "D": "d", "DH": "ð", "F": "f", "G": "ɡ", "HH": "h", "JH": "dʒ", "K": "k", "L": "l",
        "M": "m", "N": "n", "NG": "ŋ", "P": "p", "R": "r", "S": "s", "SH": "ʃ", "T": "t", "TH": "θ", "V": "v",
        "W": "w", "Y": "j", "Z": "z", "ZH": "ʒ"}
ONSET2 = {tuple(x.split()) for x in """P R|P L|B R|B L|T R|T W|D R|D W|K R|K L|K W|G R|G L|G W|F R|F L|TH R|TH W|SH R|S P|S T|S K|S M|S N|S L|S W|S F|P Y|B Y|K Y|F Y|M Y|V Y|HH Y|N Y|T Y|D Y|L Y|G Y""".split("|")}
ONSET3 = {tuple(x.split()) for x in "S P R|S P L|S T R|S K R|S K W|S K L|S P Y|S K Y".split("|")}


def load_cmu():
    out = {}
    for m in re.finditer(r'^\s*"([^"]+)": "([^"]+)",?$', open(CMU, encoding="utf-8").read(), re.M):
        w, pron = m.group(1), m.group(2)
        if "(" in w:
            continue
        out[w] = pron.split()
    return out


def to_ipa(phones):
    syms = []  # (ipa, is_vowel, stress)
    for ph in phones:
        base, stress = (ph[:-1], int(ph[-1])) if ph[-1].isdigit() else (ph, None)
        if base in VOW:
            v = VOW[base]
            if stress == 0:
                v = {"AH": "ə", "ER": "ər", "IY": "i", "UW": "u"}.get(base, v)
            syms.append([v, True, stress, base])
        else:
            syms.append([CONS.get(base, base.lower()), False, None, base])
    vowels = [i for i, s in enumerate(syms) if s[1]]
    marks = {}
    for k, i in enumerate(vowels):
        st = syms[i][2]
        if st not in (1, 2) or len(vowels) == 1:
            continue
        prev = vowels[k - 1] if k else -1
        cluster = [syms[j][3] for j in range(prev + 1, i)]
        take = 0
        if len(cluster) >= 3 and tuple(cluster[-3:]) in ONSET3:
            take = 3
        elif len(cluster) >= 2 and tuple(cluster[-2:]) in ONSET2:
            take = 2
        elif len(cluster) >= 1 and cluster[-1] != "NG":
            take = 1
        if prev == -1:
            take = len(cluster)
        marks[i - take] = "ˈ" if st == 1 else "ˌ"
    out = ""
    for i, s in enumerate(syms):
        out += marks.get(i, "") + s[0]
    return out


# --- Word lists and forms -------------------------------------------------------------------


def load_lists():
    conv = lambda f, k: rdata.conversion.convert(rdata.parser.parse_file(os.path.join(SRC, "lists", f)))[k]
    import warnings

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        n = conv("list_ngsl.rda", "list_ngsl")
        t = conv("list_toeic.rda", "list_toeic")
    ngsl = [(str(r.lemma), int(r.group)) for r in n.itertuples()]
    toeic = [str(r.lemma) for r in t.itertuples() if str(r.on_list) == "TOEIC"]
    return ngsl, toeic


def load_ngsl_forms():
    src = open(os.path.join(SRC, "lists", "ngsl-1.0", "ngsl", "dictionary.py"), encoding="utf-8").read()
    return ast.literal_eval(src.split("=", 1)[1].strip())


def regular_forms(w):
    f = {w}
    if not re.fullmatch(r"[a-z]+", w):
        return f
    if re.search(r"(s|x|z|ch|sh)$", w):
        f.add(w + "es")
    elif re.search(r"[^aeiou]y$", w):
        f.add(w[:-1] + "ies")
    else:
        f.add(w + "s")
    if w.endswith("e"):
        f |= {w + "d", w[:-1] + "ing", w + "r", w + "st"}
    elif re.search(r"[^aeiou]y$", w):
        f |= {w[:-1] + "ied", w + "ing", w[:-1] + "ier", w[:-1] + "iest"}
    else:
        f |= {w + "ed", w + "ing", w + "er", w + "est"}
        if re.search(r"(^|[^aeiou])[aeiou][bdgklmnprt]$", w) and len(w) <= 5:
            f |= {w + w[-1] + "ed", w + w[-1] + "ing", w + w[-1] + "er", w + w[-1] + "est"}
    return f


# --- Tatoeba --------------------------------------------------------------------------------


def load_pairs():
    links = collections.defaultdict(list)
    with bz2.open(os.path.join(SRC, "tatoeba", "eng-jpn_links.tsv.bz2"), "rt", encoding="utf-8") as f:
        for line in f:
            a, b = line.rstrip("\n").split("\t")[:2]
            links[int(a)].append(int(b))
    jpn = {}
    with bz2.open(os.path.join(SRC, "tatoeba", "jpn_sentences.tsv.bz2"), "rt", encoding="utf-8") as f:
        for line in f:
            i, _, text = line.rstrip("\n").split("\t", 2)
            jpn[int(i)] = text
    pairs = []
    with bz2.open(os.path.join(SRC, "tatoeba", "eng_sentences.tsv.bz2"), "rt", encoding="utf-8") as f:
        for line in f:
            i, _, text = line.rstrip("\n").split("\t", 2)
            i = int(i)
            if i in links:
                js = [jpn[j] for j in links[i] if j in jpn]
                if js:
                    pairs.append((text.strip(), min(js, key=len).strip()))
    return pairs


TOKEN = re.compile(r"[A-Za-z]+(?:'[A-Za-z]+)?")


def main():
    ensure(OUT)
    ensure(os.path.join(OUT, "dict"))
    print("loading sources…")
    ej = load_ejdict()
    wn_idx, wn_gloss = load_wordnet()
    cmu = load_cmu()
    ngsl, toeic = load_lists()
    ngsl_forms = load_ngsl_forms()
    list_words = {w for w, _ in ngsl} | set(toeic)

    # ---- choose headwords ----
    zc = {}

    def z(w):
        if w not in zc:
            zc[w] = zipf_frequency(w, "en")
        return zc[w]

    chosen = {}  # key (lowercase) -> (display, raw meaning)
    for w, m in ej.items():
        if not re.fullmatch(r"[A-Za-z][A-Za-z' -]*[A-Za-z]|[A-Za-z]", w) or "  " in w:
            continue
        key = w.lower()
        if key in BLOCK or any(b in key.split() for b in BLOCK):
            continue
        multi = " " in w
        zf = z(key)
        if key not in list_words and zf < (2.6 if multi else 1.5):
            continue
        if not w.islower() and not w.isupper() and not w.istitle():
            continue
        if key in chosen and chosen[key][0].islower():
            continue
        if key in chosen and not w.islower():
            continue
        chosen[key] = (w, m)
    phrases = load_phrases()
    for key, (disp, ja, _, _) in phrases.items():
        OVERRIDES.setdefault(key, ja)
        DISPLAY.setdefault(key, disp)
    for key, ms in OVERRIDES.items():
        if key not in chosen:
            chosen[key] = (key, "")
    print("headwords:", len(chosen))

    # ---- forms → lemmas ----
    form2 = collections.defaultdict(set)
    for key in chosen:
        if " " in key:
            continue
        for f in regular_forms(key):
            if f == key or f not in chosen:
                form2[f].add(key)
    for lemma, forms in ngsl_forms.items():
        if lemma in chosen:
            for f in forms:
                if f == lemma or f not in chosen or f in ("am", "is", "are", "was", "were", "been", "has", "had"):
                    form2[f].add(lemma)
    # Irregular forms, from EJDict entries such as "went: goの過去" and "children: childの複数形".
    irregular = {}
    pat = re.compile(r"^([A-Za-z]+)\s*(?:,\s*[A-Za-z]+\s*)*の(?:過去|現在分詞|複数|比較級|最上級|三人称|一人称|二人称)")
    for w, m in ej.items():
        r = pat.match(m)
        if r and re.fullmatch(r"[a-z]+", w):
            lemma = r.group(1).lower()
            if lemma != w and lemma in chosen and w not in regular_forms(lemma):
                irregular.setdefault(w, lemma)
    for f in ("am", "is", "are", "was", "were", "been"):
        irregular[f] = "be"
    irregular.update({"has": "have", "had": "have", "did": "do", "does": "do", "done": "do"})
    for f, lemma in irregular.items():
        form2[f].add(lemma)

    # ---- examples from Tatoeba ----
    # Words that are also the first names Tatoeba uses all the time.
    NAME_WORDS = {"tom", "mary", "jack", "john", "bill", "mike", "ken", "bob", "pat", "sam", "jane", "peter", "will", "rose", "frank", "mark", "ray", "dick", "sue", "jim", "joe", "ted", "tim", "don", "ron", "nick", "max"}
    print("loading tatoeba…")
    pairs = load_pairs()
    print("pairs:", len(pairs))
    # How often a word is written with a capital in mid-sentence: "Itch" almost never, "China" nearly always.
    caps, lows = collections.Counter(), collections.Counter()
    for en, _ in pairs:
        for t in TOKEN.findall(en)[1:]:
            (caps if t[0].isupper() else lows)[t.lower()] += 1
    capital_share = lambda w: caps[w] / max(1, caps[w] + lows[w])
    phrase_keys = {k for k in chosen if " " in k}
    max_len = max(len(k.split()) for k in phrase_keys)
    best = collections.defaultdict(list)  # key -> heap of (score, n, en, ja)
    counter = 0
    seen_en = set()
    for en, ja in pairs:
        if len(en) > 95 or "{" in en or "}" in en or en in seen_en or len(ja) > 70:
            continue
        seen_en.add(en)
        spans = [(m.start(), m.end()) for m in TOKEN.finditer(en)]
        toks = [en[a:b] for a, b in spans]
        n = len(toks)
        if n < 3 or n > 14:
            continue
        low = [t.lower() for t in toks]
        zs = [z(t) for t in low]
        cands = []
        for i, t in enumerate(low):
            lemmas = set(form2.get(t, ())) | ({t} if t in chosen else set())
            for lem in lemmas:
                cands.append((lem, i, i + 1, t == lem))
            for L in range(2, min(max_len, n - i) + 1):
                tail = low[i + 1:i + L]
                for head in {t} | set(form2.get(t, ())):
                    k = " ".join([head] + tail)
                    if k in phrase_keys:
                        cands.append((k, i, i + L, head == t))
        for lem, a, b, exact in cands:
            # A capital in mid-sentence on a lower-case word is a name: "I go by {Itch}." Not after
            # a quote or a full stop ('"{Nope}."'), and not in an acronym ("your {ID}").
            t0 = toks[a]
            if "’" in (en[spans[a][0] - 1: spans[a][0]] + en[spans[b - 1][1]: spans[b - 1][1] + 1]):  # "{don}’t"
                continue
            if t0[0].isupper() and lem in NAME_WORDS:  # "{Tom} said…", "{Bill} is here."
                continue
            if (a > 0 and b - a == 1 and t0[0].isupper() and not (t0.isupper() and len(t0) > 1)
                    and not re.search(r'[.!?:"“”\'‘’(]\s*$', en[: spans[a][0]])
                    and DISPLAY.get(lem, chosen[lem][0])[:1].islower()
                    and capital_share(t0.lower()) < 0.85):  # but "Thanksgiving", "China" are words
                continue
            others = [zz for j, zz in enumerate(zs) if j < a or j >= b]
            hard = min(others) if others else 6.0
            score = min(hard, 5.6) * 1.6 - abs(n - 7) * 0.35 + (0.7 if exact else 0) - (0.4 if toks[0][0].islower() else 0)
            marked = en[: spans[a][0]] + "{" + en[spans[a][0]: spans[b - 1][1]] + "}" + en[spans[b - 1][1]:]
            h = best[lem]
            counter += 1
            item = (score, counter, marked, ja)
            if len(h) < 6:
                heapq.heappush(h, item)
            elif item > h[0]:
                heapq.heapreplace(h, item)

    def examples_for(key, zf, in_list):
        cap = 3 if (zf >= 3.0 or in_list) else 2 if zf >= 2.5 else 1 if zf >= 2.0 else 0
        if not cap:
            return []
        out, used_ja = [], set()
        for score, _, marked, ja in sorted(best.get(key, []), reverse=True):
            if ja in used_ja:
                continue
            out.append([marked, ja])
            used_ja.add(ja)
            if len(out) >= cap:
                break
        return out

    # ---- entries ----
    print("building entries…")
    entries = {}
    index = []
    for key, (disp, raw) in chosen.items():
        zf = z(key)
        in_list = key in list_words
        short = short_meanings(raw) if raw else []
        senses = senses_of(raw) if raw else []
        if key in OVERRIDES:
            ov = OVERRIDES[key]
            short = (ov + [s for s in short if not any(s.startswith(o) or o.startswith(s) for o in ov)])[:3]
            senses = ["・".join(ov)] + senses[:5]
        if not short:
            continue
        info = wn_info(wn_idx, wn_gloss, key, z, short[0])
        pos_list, definition, wn_ex = info if info else ([], "", [])
        if key in EN_DEF:
            definition = EN_DEF[key]
        if key in FUNCTION:
            definition = ""
        phones = None
        if " " in key:
            parts = [cmu.get(p) for p in key.split()]
            if all(parts):
                ipa = " ".join(to_ipa(p) for p in parts)
            else:
                ipa = ""
        else:
            phones = cmu.get(key)
            ipa = to_ipa(phones) if phones else ""
        disp = DISPLAY.get(key, disp)
        e = {"w": disp, "j": short, "s": senses}
        if pos_list:
            e["p"] = "".join(dict.fromkeys(pos_list))
        if definition:
            e["d"] = definition
        if ipa:
            e["i"] = ipa
        ex = examples_for(key, zf, in_list)
        if ex:
            e["x"] = ex
        elif wn_ex and zf >= 2.0:
            good = [x for x in wn_ex if re.search(r"\b" + re.escape(key) + r"\b", x, re.I)]
            if good:
                e["e"] = good[0]
        if key in phrases:
            _, _, pd, pex = phrases[key]
            if pd:
                e["d"] = pd
            if pex[0]:
                e["x"] = [pex] + [x for x in e.get("x", []) if x[1] != pex[1]][:2]
        entries[key] = e
        index.append([disp, "；".join(short), round(zf * 10), e.get("p", "")[:1]])

    index.sort(key=lambda r: (-r[2], r[0].lower()))
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"v": 1, "w": index, "irr": irregular}, f, ensure_ascii=False, separators=(",", ":"))

    shards = collections.defaultdict(dict)
    for key, e in entries.items():
        shards[key[0] if key[0].isalpha() else "_"][key] = e
    for letter, d in shards.items():
        with open(os.path.join(OUT, "dict", f"{letter}.json"), "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, separators=(",", ":"))

    # ---- built-in study lists ----
    def keep(w):
        return w in entries and w not in FUNCTION and not re.fullmatch(r"(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|trillion|zero)", w)

    groups = collections.defaultdict(list)
    for w, g in ngsl:
        if keep(w):
            groups[g].append(w)
    stages = [
        {"id": "s1", "name": ["基本 1", "Core 1"], "words": groups[1]},
        {"id": "s2", "name": ["基本 2", "Core 2"], "words": groups[2]},
        {"id": "s3", "name": ["基本 3", "Core 3"], "words": groups[3][:500]},
        {"id": "s4", "name": ["基本 4", "Core 4"], "words": groups[3][500:]},
        {"id": "s5", "name": ["基本 5", "Core 5"], "words": groups[4]},
        {"id": "toeic", "name": ["TOEIC", "TOEIC"], "words": [w for w in toeic if keep(w)]},
    ]
    for st in stages:
        sub = {}
        for w in st["words"]:
            e = dict(entries[w])
            e.pop("s", None)
            if "x" in e:
                e["x"] = e["x"][:2]
            sub[w] = e
        with open(os.path.join(OUT, f"list-{st['id']}.json"), "w", encoding="utf-8") as f:
            json.dump(sub, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "lists.json"), "w", encoding="utf-8") as f:
        json.dump({"stages": stages}, f, ensure_ascii=False, separators=(",", ":"))
    print("entries:", len(entries), "| with examples:", sum(1 for e in entries.values() if "x" in e), "| stages:", [len(s["words"]) for s in stages])


if __name__ == "__main__":
    main()
