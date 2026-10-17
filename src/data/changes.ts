/**
 * Лента изменений площадок. Чтобы добавить новость — допишите объект в начало массива.
 * impact.kind = "commission" включает кнопку «Посчитать для моих товаров».
 */

export type ChangeTag = "wb" | "ozon" | "by" | "commission" | "fines" | "taxes" | "api" | "analytics";
export type ChangeTone = "bad" | "good" | "neutral";

export interface PlatformChange {
  id: string;
  date: string; // ГГГГ-ММ-ДД — когда вступает в силу или когда объявлено
  title: string;
  summary: string;
  todo: string;
  tags: ChangeTag[];
  tone: ChangeTone;
  sources: { label: string; url: string }[];
  /** Оговорка, если источники расходятся */
  caveat?: string;
  impact?: { kind: "commission"; marketplace: "wb" | "ozon"; deltaPp: number; label: string };
}

export const TAG_LABELS: Record<ChangeTag, string> = {
  wb: "Wildberries",
  ozon: "Ozon",
  by: "Беларусь",
  commission: "Комиссии",
  fines: "Штрафы",
  taxes: "Налоги",
  api: "API",
  analytics: "Аналитика",
};

export const CHANGES: PlatformChange[] = [
  {
    id: "by-ozon-vat",
    date: "2026-10-13",
    title: "Беларусь: НДС 20% на вознаграждение Ozon платит сам продавец",
    summary:
      "Ozon работает с белорусскими продавцами через российскую компанию. Поэтому продавец сам начисляет белорусский НДС 20% на вознаграждение Ozon и выставляет ЭСЧФ до 20-го числа следующего месяца. На УСН этот НДС к вычету не принимается — это прямой расход.",
    todo: "Заложите +20% к услугам Ozon в юнит-экономику. В Комбайнере это включено в «Настройках» для Беларуси.",
    tags: ["ozon", "by", "taxes"],
    tone: "bad",
    sources: [{ label: "Палата налоговых консультантов РБ", url: "https://pnkbel.by/publiconsul/torgovlya_tovarami_na_marketpleiise_ozon_nalogovyiii_gid_dlya_belorusskogo_prodavaorganizaii/" }],
    caveat: "Более старые разъяснения (около 2022 г.) трактовали этот НДС иначе. Уточните у своего бухгалтера.",
  },
  {
    id: "wb-fbs-fines-soft",
    date: "2026-10-07",
    title: "WB смягчил штрафы за долгую отгрузку FBS до конца 2026 года",
    summary:
      "При опоздании 48–52 часа штраф растёт на 0,2% в час вместо 0,3%, а свыше 52 часов ограничен 1% цены вместо прежних до 9%. Штраф считается от цены после скидки продавца.",
    todo: "Если отгружаете со своего склада — риск штрафов временно ниже, но с 2027 года правила могут вернуться.",
    tags: ["wb", "fines"],
    tone: "good",
    sources: [{ label: "Ведомости", url: "https://www.vedomosti.ru/business/news/2026/10/07/1235049-wildberries-snizil-shtrafi" }],
  },
  {
    id: "ozon-api-keys-90",
    date: "2026-09-03",
    title: "Ozon: новые API-ключи живут 90 дней",
    summary:
      "Ключи для подключения сервисов, созданные после 3 сентября, перестают работать через 90 дней. Старые ключи переведут на новые правила позже.",
    todo: "Поставьте напоминание обновлять ключ в сервисах аналитики, иначе данные перестанут подтягиваться.",
    tags: ["ozon", "api"],
    tone: "neutral",
    sources: [{ label: "1С-Виктория", url: "https://www.1c-victory.ru/about/news/ozon_vvodit_srok_deystviya_api_klyuchey_chto_nuzhno_znat_prodavtsam/" }],
  },
  {
    id: "wb-fbs-late-fine",
    date: "2026-08-31",
    title: "WB: вместо повышенной комиссии — штраф за долгую отгрузку FBS",
    summary:
      "Надбавку к комиссии за медленную сборку заменили штрафом. Он применяется ко всем заказам — и выкупленным, и отменённым.",
    todo: "Следите за временем сборки заказов: отменённые заказы теперь тоже могут стоить денег.",
    tags: ["wb", "fines"],
    tone: "bad",
    sources: [{ label: "SelSup", url: "https://selsup.ru/blog/wildberries-menyaet-mehaniku-shtrafov-dlya-fbs-i-dbw-s-31-avgusta/" }],
  },
  {
    id: "wb-monopallet-fine",
    date: "2026-08-15",
    title: "WB: штраф за недовоз монопаллет",
    summary: "5 000 ₽ за каждую недовезённую монопаллету, но не больше 25 000 ₽ за одну поставку.",
    todo: "Планируйте поставки так, чтобы привозить столько паллет, сколько заявлено.",
    tags: ["wb", "fines"],
    tone: "bad",
    sources: [{ label: "Uniseller", url: "https://uniseller.io/blog/novaya-oferta-wildberries-1-iyulya-2026/" }],
  },
  {
    id: "wb-fast-fbs-discount",
    date: "2026-08-07",
    title: "WB: скидка к комиссии за быструю отгрузку FBS",
    summary:
      "Если отгрузить заказ быстрее 13 часов — комиссия ниже на 5 п.п., от 13 до 42 часов — на 3,5 п.п.",
    todo: "Для продавцов со своего склада это реальная экономия: посчитайте, окупится ли ускорение сборки.",
    tags: ["wb", "commission"],
    tone: "good",
    sources: [{ label: "SelSup", url: "https://selsup.ru/blog/komissii-wildberries/" }],
    impact: { kind: "commission", marketplace: "wb", deltaPp: -3.5, label: "Скидка к комиссии, п.п. (отгрузка за 13–42 ч)" },
  },
  {
    id: "ozon-premium-price",
    date: "2026-08-01",
    title: "Ozon подняла цены на подписки Premium",
    summary:
      "По данным SelSup, Premium Pro подорожал с 24 990 до 69 990 ₽ в месяц плюс 2,5% с каждого заказа, Premium Plus — до 34 990 ₽. Базовый Premium — 9 990 ₽ в месяц.",
    todo: "Проверьте, окупается ли подписка. Сводную прибыль по WB и Ozon можно считать в Комбайнере.",
    tags: ["ozon", "analytics"],
    tone: "bad",
    sources: [
      { label: "SelSup", url: "https://selsup.ru/blog/ozon-povyshaet-stoimost-premium-podpisok-s-1-avgusta-2026-goda-chto-delat-prodavtsam/" },
      { label: "Uniseller", url: "https://uniseller.io/blog/ozon-premium-2026-okupaemost" },
    ],
    caveat: "Источники расходятся в названиях и ценах тарифов. Сверьтесь с личным кабинетом Ozon.",
  },
  {
    id: "ozon-app-14-days",
    date: "2026-07-14",
    title: "Ozon: в приложении без Premium — статистика только за 14 дней",
    summary:
      "В мобильном приложении Ozon Seller без подписки осталась статистика за 14 дней в одной единице измерения. Веб-версия раздела «Продажи» по-прежнему бесплатна.",
    todo: "Смотрите аналитику в веб-кабинете или выгружайте отчёты в Комбайнер.",
    tags: ["ozon", "analytics"],
    tone: "bad",
    sources: [{ label: "vc.ru", url: "https://vc.ru/soykasoft/3026615-podpiska-premium-na-ozon" }],
  },
  {
    id: "wb-offer-july",
    date: "2026-07-07",
    title: "WB: новая оферта и рост комиссий",
    summary:
      "С 7 июля комиссия зависит от товара, модели продаж и уровня продавца. В среднем она выросла примерно на 5 п.п. для FBW, на 6 п.п. для FBS и до 20 п.п. для DBS.",
    todo: "Пересчитайте юнит-экономику каждого товара: часть позиций могла уйти в минус. Нажмите «Посчитать для моих товаров».",
    tags: ["wb", "commission"],
    tone: "bad",
    sources: [
      { label: "SHEER", url: "https://sheer.ru/komissiya-dlya-sellerov-na-wildberries-v-2026-godu/" },
      { label: "Uniseller", url: "https://uniseller.io/blog/novaya-oferta-wildberries-1-iyulya-2026/" },
    ],
    caveat: "Цифры роста — средние оценки аналитиков, точная ставка зависит от категории.",
    impact: { kind: "commission", marketplace: "wb", deltaPp: 5, label: "Рост комиссии, п.п." },
  },
  {
    id: "wb-api-tokens",
    date: "2026-03-30",
    title: "WB: урезаны лимиты API для «базовых» токенов",
    summary:
      "Полные лимиты остались у персональных токенов (для своих интеграций) и сервисных (для сервисов из каталога WB). Передавать персональный токен сторонним облачным сервисам запрещено.",
    todo: "Подключайте сторонние сервисы только через каталог решений WB, не отдавайте им персональный токен.",
    tags: ["wb", "api"],
    tone: "neutral",
    sources: [{ label: "AVOSHOP", url: "https://avoshop.ru/company/news/2026/wildberries_wb_api_proverte_svoi_tipy_tokenov_do_30_marta/" }],
  },
  {
    id: "by-ip-wholesale",
    date: "2026-01-01",
    title: "Беларусь: ИП больше не могут торговать оптом",
    summary:
      "С 2026 года оптовая торговля убрана из перечня видов деятельности для ИП. Минэкономики считает продажу чужого товара маркетплейсу оптом, поэтому перепродавцам на ИП советуют переходить в ООО или ЧУП.",
    todo: "Если вы ИП и продаёте не свой товар — обсудите с юристом переход в ООО/ЧУП.",
    tags: ["by", "taxes"],
    tone: "bad",
    sources: [
      { label: "PravoGrand", url: "https://pravogrand.by/ip-restrictions/" },
      { label: "Abeslab", url: "https://abeslab.by/news/ip-v-belarusi-s-2026-goda-komu-zapretyat-torgovlyu-na-marketplejsah-i-chto-delat/" },
    ],
    caveat: "Разъяснения ведомств расходятся. Это не юридическая консультация.",
  },
];
