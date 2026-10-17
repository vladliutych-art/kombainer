/** Бесплатная проверка текста карточки на то, за что площадки снижают или блокируют карточку. */

export interface LintIssue {
  level: "error" | "warn";
  text: string;
}

interface Rule {
  re: RegExp;
  level: LintIssue["level"];
  why: string;
}

const RULES: Rule[] = [
  { re: /\bлучш(ий|ая|ее|ие|его|ую)\b|\bсам(ый|ая|ое|ые) (лучш|качествен|деш[её]в)/giu, level: "error", why: "превосходная степень — площадки считают это непроверяемым обещанием" },
  { re: /№\s*1\b|номер один|\bтоп[- ]?1\b/giu, level: "error", why: "«№1» без подтверждения запрещено" },
  { re: /\bоригинал(ьн\S*)?\b|\b100\s*%\s*оригинал/giu, level: "warn", why: "«оригинал» требует подтверждения правообладателя" },
  { re: /гаранти\S* качества|сертифицирован\S*/giu, level: "warn", why: "нужны документы, иначе это обещание без подтверждения" },
  { re: /\b(леч(ит|ение|ебн\S*)|излеч\S*|вылеч\S*|от всех болезней|исцел\S*)\b/giu, level: "error", why: "медицинские обещания запрещены для обычных товаров" },
  { re: /\b(скидк\S*|акци[яию]|распродаж\S*|дешевле\b|бесплатн\S*)\b/giu, level: "warn", why: "акции и цены не пишут в тексте — площадка показывает их сама" },
  { re: /\b(wildberries|вайлдберриз|вб|ozon|озон|яндекс\s?маркет|aliexpress|алиэкспресс|kaspi|каспи)\b/giu, level: "error", why: "упоминание площадок и конкурентов запрещено" },
  { re: /https?:\/\/\S+|www\.\S+|\b[\w-]+\.(ru|by|com|kz|net|org)\b/giu, level: "error", why: "ссылки запрещены" },
  { re: /\+?\d[\d\s()-]{8,}\d/gu, level: "error", why: "похоже на телефон — контакты запрещены" },
  { re: /[\w.-]+@[\w-]+\.\w+/gu, level: "error", why: "e-mail запрещён" },
  { re: /\p{Extended_Pictographic}/gu, level: "warn", why: "эмодзи в тексте карточки нежелательны" },
  { re: /!{2,}|\?{2,}/gu, level: "warn", why: "много восклицательных знаков выглядит как спам" },
];

/** Слова КАПСОМ длиннее 3 букв (кроме единиц измерения и аббревиатур вроде USB, LED). */
const CAPS = /\b[А-ЯЁA-Z]{4,}\b/gu;
const CAPS_OK = new Set(["USB", "LED", "HDMI", "WIFI", "BLUETOOTH", "SPF"]);

// В JS «\b» понимает только латиницу — заменяем на границу слова для любых букв
const UB = String.raw`(?:(?<![\p{L}\p{N}])(?=[\p{L}\p{N}])|(?<=[\p{L}\p{N}])(?![\p{L}\p{N}]))`;
const unicodeWord = (re: RegExp) => new RegExp(re.source.replaceAll(String.raw`\b`, UB), re.flags.includes("u") ? re.flags : re.flags + "u");
for (const r of RULES) r.re = unicodeWord(r.re);
const CAPS_U = unicodeWord(CAPS);

export function lintText(text: string, maxLen?: number): LintIssue[] {
  const issues: LintIssue[] = [];
  if (!text.trim()) return issues;
  if (maxLen && text.length > maxLen)
    issues.push({ level: "error", text: `Длина ${text.length} символов — больше лимита ${maxLen}. Площадка обрежет или не примет.` });
  for (const r of RULES) {
    const found = Array.from(new Set((text.match(r.re) ?? []).map((m) => m.trim()))).slice(0, 3);
    if (found.length) issues.push({ level: r.level, text: `«${found.join("», «")}» — ${r.why}.` });
  }
  const caps = Array.from(new Set(text.match(CAPS_U) ?? [])).filter((w) => !CAPS_OK.has(w.toUpperCase()));
  if (caps.length) issues.push({ level: "warn", text: `«${caps.slice(0, 3).join("», «")}» — слова КАПСОМ площадки считают спамом.` });
  return issues;
}
