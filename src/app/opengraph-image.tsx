import { ImageResponse } from "next/og";

export const alt = "Комбайнер — всё для продавца на Wildberries и Ozon";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TITLE = "Один комбайн для всей работы селлера";
const SUB = "Прибыль · Юнит-экономика · Карточки · Инфографика · Отзывы";

/** Шрифт с кириллицей из Google Fonts (только нужные буквы). */
async function loadFont(weight: number, text: string) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Manrope:wght@${weight}&text=${encodeURIComponent(text)}`)).text();
  const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
  if (!url) throw new Error("font not found");
  return (await fetch(url)).arrayBuffer();
}

export default async function Image() {
  const text = `Комбайнер ${TITLE} ${SUB} Wildberries Ozon Беларусь Россия`;
  const [bold, semi] = await Promise.all([loadFont(800, text), loadFont(600, text)]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#1f4d3a", padding: 72, fontFamily: "Manrope" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 72, height: 72, borderRadius: 18, background: "#f2b33d", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, fontWeight: 800, color: "#1f4d3a" }}>
            К
          </div>
          <div style={{ fontSize: 44, fontWeight: 800, color: "#ffffff" }}>Комбайнер</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 76, fontWeight: 800, color: "#ffffff", lineHeight: 1.05, maxWidth: 980 }}>{TITLE}</div>
          <div style={{ fontSize: 30, fontWeight: 600, color: "#cfe3d7" }}>{SUB}</div>
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          {["Wildberries", "Ozon", "Беларусь", "Россия"].map((t) => (
            <div key={t} style={{ fontSize: 26, fontWeight: 600, color: "#1f4d3a", background: "#f2b33d", borderRadius: 999, padding: "8px 24px" }}>
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Manrope", data: bold, weight: 800, style: "normal" },
        { name: "Manrope", data: semi, weight: 600, style: "normal" },
      ],
    },
  );
}
