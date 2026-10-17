/**
 * Лента изменений площадок. Чтобы добавить новость — допишите объект в начало массива.
 * impact.kind = "commission" включает кнопку «Посчитать для моих товаров».
 */

export type ChangeTag = "wb" | "ozon" | "by" | "commission" | "fines" | "taxes" | "api" | "analytics" | "logistics";
export type ChangeTone = "bad" | "good" | "neutral";

export type ChangeImpact =
  /** Изменение комиссии на deltaPp процентных пунктов */
  | { kind: "commission"; marketplace: "wb" | "ozon"; deltaPp: number; label: string }
  /** Штраф в процентах от цены для доли заказов */
  | { kind: "fine"; marketplace: "wb" | "ozon"; finePct: number; sharePct: number; label: string };

export interface PlatformChange {
  id: string;
  date: string; // ГГГГ-ММ-ДД — когда вступает в силу или когда объявлено
  title: string;
  summary: string;
  todo: string;
  tags: ChangeTag[];
  tone: ChangeTone;
  /** Для каких стран продавцов. Не указано — для всех. */
  countries?: ("BY" | "RU")[];
  sources: { label: string; url: string }[];
  /** Оговорка, если источники расходятся */
  caveat?: string;
  impact?: ChangeImpact;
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
  logistics: "Логистика",
};

const ALL_CHANGES: PlatformChange[] = [
  {
    id: "ru-bill-pricing",
    date: "2026-10-16",
    title: "Законопроект: площадки не смогут снижать цены за счёт продавца",
    summary:
      "Минэкономразвития предлагает запретить маркетплейсам снижать цены за счёт продавца, выплачивать деньги минимум раз в 30 дней и брать одинаковую комиссию с российских и иностранных продавцов. Если закон примут, он заработает с 1 марта 2027 года.",
    todo: "Пока ничего менять не нужно — следите за новостями, это ещё не закон.",
    tags: ["wb", "ozon", "commission"],
    tone: "neutral",
    sources: [{ label: "PrimaMedia", url: "https://primamedia.ru/news/2652911" }],
    caveat: "Это проект закона, его могут изменить или не принять.",
  },
  {
    id: "wb-payout-delays",
    date: "2026-10-15",
    title: "WB задерживает выплаты продавцам",
    summary:
      "Продавцы жалуются, что вывод денег завис на несколько недель — у некоторых не пришли выплаты за 31 августа, 21 и 28 сентября и 5 октября. WB Банк называет задержки техническими, но говорит, что обязанности по кредитам они не отменяют.",
    todo: "Держите запас денег на налоги и кредиты. Каждую зависшую выплату фиксируйте досудебной претензией.",
    tags: ["wb"],
    tone: "bad",
    sources: [
      { label: "Oborot.ru", url: "https://oborot.ru/news/sellery-govoryat-chto-wildberries-zaderzhivaet-vyplaty-a-wb-bank-schitaet-eto-ih-kommercheskimi-riskami-i281638.html" },
      { label: "ABN", url: "https://abn.agency/2026/10/15/sellery-wildberries-pozhalovalis-na-zavisshie-vyplaty-za-neskolko-nedel/" },
    ],
    caveat: "Это сообщения продавцов, официальных сроков исправления WB не назвал.",
  },
  {
    id: "ozon-clothing-27",
    date: "2026-10-15",
    title: "Ozon: комиссия 27% для новых продавцов одежды",
    summary:
      "Продавцы одежды, обуви и аксессуаров, которые впервые зарегистрировались на Ozon с 1 октября, платят 27% комиссии на FBO, FBS и realFBS до 31 марта 2027 года. Если у вашего ИНН уже был кабинет на Ozon, льгота не действует.",
    todo: "Если вы ещё не продаёте одежду на Ozon — сейчас выгодный момент зайти. Действующим продавцам льгота недоступна.",
    tags: ["ozon", "commission"],
    tone: "good",
    countries: ["RU"],
    sources: [{ label: "e-pepper", url: "https://e-pepper.ru/blogs/news/ozon-predlozhil-novym-prodavtsam-odezhdy-komissiyu-27-do-vesny-2027-goda" }],
  },
  {
    id: "wb-fbw-fix-end",
    date: "2026-10-14",
    title: "WB: закончились фиксированные тарифы логистики для старых поставок",
    summary:
      "Для поставок FBW, созданных до 15 августа, отменены индивидуальные зафиксированные коэффициенты — теперь единый коэффициент 170% для обычных товаров и 100% для сверхгабарита. Для одежды, обуви и детских товаров фиксация длилась 90 дней, они перейдут позже. Касается и белорусских продавцов, которые везут товар на склады WB в России.",
    todo: "В детализации финотчёта проверьте столбцы «Дата конца действия фиксации» и «Коэффициент доставки». Пересчитайте юнит-экономику поставок, где коэффициент был ниже 170%.",
    tags: ["wb", "logistics", "by"],
    tone: "bad",
    sources: [{ label: "Sellers.by", url: "https://sellers.by/news/wildberries-tarif-dostavki-14-oktyabrya/" }],
  },
  {
    id: "ozon-insurance-end",
    date: "2026-10-13",
    title: "Ozon прекратил страхование товаров продавцов",
    summary:
      "С 13 октября нельзя купить страховку Ингосстраха, которая покрывала массовую порчу товара и атаки на склады. Выплаты по случаям до этой даты Ozon обещает провести полностью. 15 октября Ozon зарегистрировал собственные страховые компании — новый продукт ожидается.",
    todo: "Посчитайте, сколько товара лежит на складах без страховки. Не завозите крупные партии на один склад.",
    tags: ["ozon"],
    tone: "bad",
    sources: [{ label: "New Retail", url: "https://new-retail.ru/novosti/retail/ozon_prekrashchaet_programmu_strakhovaniya_dlya_prodavtsov/" }],
  },
  {
    id: "ru-law-289",
    date: "2026-10-01",
    title: "Вступил в силу закон о маркетплейсах",
    summary:
      "Площадки обязаны предупреждать о новых комиссиях, штрафах, изменениях приёмки, хранения, доставки и возвратов минимум за 45 дней, о прочих изменениях — за 15 дней. Скидки за счёт площадки — только с согласия продавца, и отказ не должен снижать рейтинг и позиции товара.",
    todo: "Сверяйте каждое изменение оферты со сроками 45 и 15 дней — если не предупредили вовремя, это повод для претензии. Задайте минимальные цены, чтобы не попасть в убыточные скидки.",
    tags: ["wb", "ozon", "commission", "fines"],
    tone: "good",
    sources: [
      { label: "Retail.ru", url: "https://www.retail.ru/articles/zakon-o-platformennoy-ekonomike-kak-budut-rabotat-marketpleysy-s-1-oktyabrya/" },
      { label: "Sostav", url: "https://www.sostav.ru/blogs/280843/88534" },
    ],
  },
  {
    id: "cards-docs-marking",
    date: "2026-10-01",
    title: "Карточки без документов и маркировки скрывают",
    summary:
      "Ozon скрывает товары без документов о качестве или без регистрации в «Честном знаке» и других системах маркировки. WB усилил проверку разрешительных документов и блокирует карточки; принудительный возврат с заблокированной карточки стоит около 250 ₽ за штуку.",
    todo: "Загрузите в карточки действующие сертификаты и декларации, проверьте регистрацию в «Честном знаке».",
    tags: ["wb", "ozon", "fines"],
    tone: "bad",
    sources: [
      { label: "SelSup: договор Ozon", url: "https://selsup.ru/blog/izmeneniya-dogovora-ozon/" },
      { label: "SelSup: блокировки WB", url: "https://selsup.ru/blog/blokirovki-kartochek-wildberries-za-otsutstvie-dokumentov-chto-delat-prodavtsam/" },
    ],
    caveat: "Точная дата для WB официально не подтверждена.",
  },
  {
    id: "ozon-route-logistics",
    date: "2026-09-29",
    title: "Ozon: сбор 10 ₽ за отправление и логистика по маршруту",
    summary:
      "С 29 сентября Ozon снова берёт 10 ₽ за каждое отправление при поштучной и доверительной приёмке — это 10 000 ₽ в месяц на 1 000 отправлений. С 30 октября логистика и кросс-докинг считаются по маршруту: внутри кластера дешевле, между кластерами дороже.",
    todo: "Переходите на самоприёмку или грузоместа с сортировкой — тогда сбор не берётся. До 30 октября распределите остатки по кластерам ближе к покупателям.",
    tags: ["ozon", "logistics"],
    tone: "bad",
    sources: [{ label: "SelSup", url: "https://selsup.ru/blog/tarify-ozon-logistika-po-marshrutu/" }],
    caveat: "Насколько подорожает доставка между кластерами, Ozon не сообщил.",
  },
  {
    id: "ozon-free-storage",
    date: "2026-09-23",
    title: "Ozon: бесплатное хранение 365 дней",
    summary:
      "Товары, привезённые на склады Ozon с 22 сентября до конца 2026 года, хранятся бесплатно 365 дней, крупногабарит — 40 дней. Плата за смешанные поставки отменена до конца года.",
    todo: "Везите сезонный и медленно продающийся товар на FBO до конца года, пока хранение бесплатное.",
    tags: ["ozon", "logistics"],
    tone: "good",
    sources: [{ label: "Retail.ru", url: "https://www.retail.ru/news/ozon-razrabotal-dopolnitelnye-mery-podderzhki-dlya-prodavtsov-23-sentyabrya-2026-282475/" }],
  },
  {
    id: "by-ozon-vat",
    date: "2026-10-13",
    title: "Беларусь: НДС 20% на вознаграждение Ozon платит сам продавец",
    summary:
      "Ozon работает с белорусскими продавцами через российскую компанию. Поэтому продавец сам начисляет белорусский НДС 20% на вознаграждение Ozon и выставляет ЭСЧФ до 20-го числа следующего месяца. На УСН этот НДС к вычету не принимается — это прямой расход.",
    todo: "Заложите +20% к услугам Ozon в юнит-экономику. В Комбайнере это включено в «Настройках» для Беларуси.",
    tags: ["ozon", "by", "taxes"],
    countries: ["BY"],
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
    impact: { kind: "fine", marketplace: "wb", finePct: 1, sharePct: 5, label: "Сколько заказов отгружаете с опозданием больше 52 ч, %" },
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
    impact: { kind: "fine", marketplace: "wb", finePct: 9, sharePct: 5, label: "Сколько заказов отгружаете с большим опозданием, %" },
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
    countries: ["BY"],
    tone: "bad",
    sources: [
      { label: "PravoGrand", url: "https://pravogrand.by/ip-restrictions/" },
      { label: "Abeslab", url: "https://abeslab.by/news/ip-v-belarusi-s-2026-goda-komu-zapretyat-torgovlyu-na-marketplejsah-i-chto-delat/" },
    ],
    caveat: "Разъяснения ведомств расходятся. Это не юридическая консультация.",
  },
];

/** Новые сверху */
export const CHANGES: PlatformChange[] = [...ALL_CHANGES].sort((a, b) => b.date.localeCompare(a.date));
