export type WatchlistKind = "person" | "domestic";

export type WatchlistHit = {
  id: string;
  label: string;
  kind: WatchlistKind;
};

type WatchTarget = WatchlistHit & {
  aliases: string[];
};

export const WATCHLIST: WatchTarget[] = [
  {
    id: "elon-musk",
    label: "Elon Musk",
    kind: "person",
    aliases: ["elon musk", "马斯克", "@elonmusk"],
  },
  {
    id: "thibault-sottiaux",
    label: "Tibo Sottiaux",
    kind: "person",
    aliases: ["thibault sottiaux", "tibo sottiaux", "@thsottiaux"],
  },
  {
    id: "sam-altman",
    label: "Sam Altman",
    kind: "person",
    aliases: ["sam altman", "山姆·奥特曼", "山姆奥特曼", "@sama"],
  },
  {
    id: "greg-brockman",
    label: "Greg Brockman",
    kind: "person",
    aliases: ["greg brockman", "格雷格·布罗克曼", "@gdb"],
  },
  {
    id: "demis-hassabis",
    label: "Demis Hassabis",
    kind: "person",
    aliases: ["demis hassabis", "哈萨比斯", "@demishassabis"],
  },
  {
    id: "boris-cherny",
    label: "Boris Cherny",
    kind: "person",
    aliases: ["boris cherny", "@bcherny"],
  },
  {
    id: "mustafa-suleyman",
    label: "Mustafa Suleyman",
    kind: "person",
    aliases: ["mustafa suleyman", "穆斯塔法·苏莱曼", "@mustafasuleyman"],
  },
  {
    id: "michael-truell",
    label: "Michael Truell",
    kind: "person",
    aliases: ["michael truell", "@michaeltruell"],
  },
  {
    id: "alexandr-wang",
    label: "Alexandr Wang",
    kind: "person",
    aliases: ["alexandr wang", "亚历山大·王", "@alexandr_wang"],
  },
  {
    id: "andrej-karpathy",
    label: "Andrej Karpathy",
    kind: "person",
    aliases: ["andrej karpathy", "卡帕西", "@karpathy"],
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    kind: "domestic",
    aliases: ["deepseek", "深度求索"],
  },
  {
    id: "zhipu",
    label: "智谱 AI",
    kind: "domestic",
    aliases: ["智谱", "智普", "zhipu", "chatglm", "glm-"],
  },
  {
    id: "moonshot",
    label: "月之暗面",
    kind: "domestic",
    aliases: ["月之暗面", "moonshot ai", "kimi"],
  },
  {
    id: "minimax",
    label: "MiniMax",
    kind: "domestic",
    aliases: ["minimax", "海螺 ai", "海螺视频"],
  },
  {
    id: "qwen",
    label: "阿里千问",
    kind: "domestic",
    aliases: ["通义千问", "阿里千问", "通义实验室", "qwen"],
  },
  {
    id: "hunyuan",
    label: "腾讯混元",
    kind: "domestic",
    aliases: ["腾讯混元", "混元大模型", "hunyuan", "hy3"],
  },
  {
    id: "ernie",
    label: "百度文心",
    kind: "domestic",
    aliases: ["百度文心", "文心一言", "文心大模型", "ernie"],
  },
  {
    id: "doubao",
    label: "字节豆包",
    kind: "domestic",
    aliases: ["豆包大模型", "豆包 ai", "doubao", "seedream", "字节跳动 seed"],
  },
  {
    id: "stepfun",
    label: "阶跃星辰",
    kind: "domestic",
    aliases: ["阶跃星辰", "阶跃大模型", "stepfun", "step-"],
  },
  {
    id: "baichuan",
    label: "百川智能",
    kind: "domestic",
    aliases: ["百川智能", "百川大模型", "baichuan"],
  },
  {
    id: "01-ai",
    label: "零一万物",
    kind: "domestic",
    aliases: ["零一万物", "01.ai", "yi-large", "yi-lightning"],
  },
  {
    id: "modelbest",
    label: "面壁智能",
    kind: "domestic",
    aliases: ["面壁智能", "minicpm", "modelbest"],
  },
  {
    id: "sensetime",
    label: "商汤科技",
    kind: "domestic",
    aliases: ["商汤科技", "商汤", "sensetime", "sensenova"],
  },
  {
    id: "iflytek",
    label: "讯飞星火",
    kind: "domestic",
    aliases: ["讯飞星火", "科大讯飞", "sparkdesk"],
  },
  {
    id: "kling",
    label: "快手可灵",
    kind: "domestic",
    aliases: ["快手可灵", "可灵 ai", "kling ai"],
  },
  {
    id: "mimo",
    label: "小米 MiMo",
    kind: "domestic",
    aliases: ["小米 mimo", "mimo-v", "mimo v"],
  },
  {
    id: "longcat",
    label: "美团 LongCat",
    kind: "domestic",
    aliases: ["美团 longcat", "longcat-", "longcat ai"],
  },
  {
    id: "shengshu",
    label: "生数科技",
    kind: "domestic",
    aliases: ["生数科技", "vidu ai", "vidu q"],
  },
  {
    id: "ant-bailing",
    label: "蚂蚁百灵",
    kind: "domestic",
    aliases: ["蚂蚁百灵", "百灵大模型", "lingbot", "ant ling"],
  },
  {
    id: "tiangong",
    label: "昆仑万维天工",
    kind: "domestic",
    aliases: ["昆仑万维", "天工大模型", "tiangong ai"],
  },
];

export const WATCHLIST_COUNTS = {
  people: WATCHLIST.filter((target) => target.kind === "person").length,
  domestic: WATCHLIST.filter((target) => target.kind === "domestic").length,
};

export function matchWatchlist(...values: Array<string | undefined>): WatchlistHit[] {
  const text = values.filter(Boolean).join(" ").toLocaleLowerCase("zh-CN");
  if (!text) return [];

  return WATCHLIST.filter((target) =>
    target.aliases.some((alias) => text.includes(alias.toLocaleLowerCase("zh-CN"))),
  ).map(({ id, label, kind }) => ({ id, label, kind }));
}

export function watchlistScore(hits: WatchlistHit[]): number {
  return hits.reduce(
    (score, hit) => score + (hit.kind === "person" ? 40 : 32),
    0,
  );
}
