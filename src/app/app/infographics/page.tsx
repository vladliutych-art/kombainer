import { redirect } from "next/navigation";

/** Инфографика теперь — шаг 4 раздела «Карточка товара» */
export default function InfographicsRedirect() {
  redirect("/app/cards#step-4");
}
