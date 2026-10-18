/** Готовые сцены для ИИ-фона. Описания для генератора — на английском: так он понимает точнее. */
export interface ScenePreset {
  id: string;
  name: string;
  prompt: string;
}

export const SCENES: ScenePreset[] = [
  { id: "wood", name: "Деревянный стол", prompt: "a light oak wooden tabletop in a cozy bright kitchen, background softly blurred" },
  { id: "marble", name: "Мрамор", prompt: "a white marble countertop in a minimalist bright interior, background softly blurred" },
  { id: "podium", name: "Студия с подиумом", prompt: "a minimal beige studio with a round stone podium pedestal in the center, soft shadows" },
  { id: "living", name: "Гостиная", prompt: "a wooden coffee table in a modern scandinavian living room with plants, background softly blurred" },
  { id: "bathroom", name: "Ванная", prompt: "a bathroom shelf by a window with white tiles and green plants, background softly blurred" },
  { id: "desk", name: "Рабочий стол", prompt: "a clean light office desk, laptop and notebook far in the blurred background" },
  { id: "kids", name: "Детская", prompt: "a soft pastel kids room floor with a fluffy rug, toys far in the blurred background" },
  { id: "nature", name: "Природа", prompt: "a flat mossy stone in a sunlit forest, green bokeh background" },
  { id: "beach", name: "Пляж", prompt: "smooth sand on a beach at golden hour, sea softly blurred in the background" },
  { id: "dark", name: "Тёмный премиум", prompt: "a dark slate surface with dramatic soft rim light, deep charcoal background" },
];

/** Общая часть описания: пустое место в центре под товар, без текста и людей. */
export const SCENE_SUFFIX =
  ", empty surface in the foreground center with free space for a product, professional product photography backdrop, soft natural light, shallow depth of field, photorealistic, high detail, no text, no people, no objects in the center";

/** Подбор сцены по описанию товара для «Сделать всё сразу». Порядок важен: первое совпадение побеждает. */
const SCENE_RULES: [RegExp, string][] = [
  [/игрушк|детск|малыш|младен|ребён|ребен|погрем|пазл/i, "kids"],
  [/крем|шампун|мыл|гел[ья] для|сыворот|космет|маск[аи] для|зубн|полотенц|ванн/i, "bathroom"],
  [/ноутбук|клавиатур|мыш[ьк]|наушник|гаджет|чехол|зарядк|кабел|канцел|ручк|блокнот|ежедневник/i, "desk"],
  [/кружк|термо|посуд|сковород|кастрюл|нож|тарел|чай|кофе|бутыл|контейнер|кухн|ложк|вилк|бокал|стакан/i, "wood"],
  [/свеч|ваз|декор|подушк|плед|ламп|светильник|рамк|постер|часы настен/i, "living"],
  [/палатк|поход|турист|рыбал|спорт|велос|гантел|коврик для йог|фляг/i, "nature"],
  [/кольц|серьг|браслет|цепочк|украшен|часы|парфюм|духи|кошел|ремень|очки/i, "dark"],
  [/пляж|купальн|солнцезащит|панам|шлёпан|шлепан/i, "beach"],
];

export function pickScene(text: string): string {
  return SCENE_RULES.find(([re]) => re.test(text))?.[1] ?? "podium";
}
