// "Where did you find it?" — the places Andy meets English.
export interface Source {
  id: string;
  emoji: string;
  name: [string, string]; // [ja, en]
}

export const SOURCES: Source[] = [
  { id: "anime", emoji: "📺", name: ["アニメ", "Anime"] },
  { id: "drama", emoji: "🎬", name: ["ドラマ・映画", "TV & movies"] },
  { id: "music", emoji: "🎵", name: ["音楽", "Music"] },
  { id: "game", emoji: "🎮", name: ["ゲーム", "Games"] },
  { id: "youtube", emoji: "▶️", name: ["YouTube", "YouTube"] },
  { id: "sns", emoji: "💬", name: ["SNS", "Social media"] },
  { id: "book", emoji: "📖", name: ["本・マンガ", "Books & manga"] },
  { id: "school", emoji: "🏫", name: ["授業", "Class"] },
  { id: "talk", emoji: "🗣️", name: ["会話", "Talking"] },
  { id: "work", emoji: "💼", name: ["仕事", "Work"] },
  { id: "travel", emoji: "✈️", name: ["旅行", "Travel"] },
  { id: "street", emoji: "🪧", name: ["看板・街", "Signs & streets"] },
  { id: "list", emoji: "📚", name: ["単語リスト", "Word lists"] },
  { id: "other", emoji: "✨", name: ["その他", "Other"] },
];

export const sourceOf = (id?: string) => SOURCES.find((s) => s.id === id);
