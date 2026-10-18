/** Резервная копия всех данных Комбайнера из браузера в файл и обратно. */

const PREFIX = "kombainer.";
const FORMAT = "kombainer-backup";

export interface Backup {
  format: typeof FORMAT;
  version: 1;
  createdAt: string;
  data: Record<string, unknown>;
}

export function exportBackup() {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(PREFIX)) continue;
    try {
      data[key] = JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {
      // повреждённое значение пропускаем
    }
  }
  const backup: Backup = { format: FORMAT, version: 1, createdAt: new Date().toISOString(), data };
  const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `kombainer-kopiya-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return Object.keys(data).length;
}

/** Восстанавливает данные из файла. Возвращает число восстановленных разделов. */
export async function importBackup(file: File): Promise<number> {
  let parsed: Backup;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error("Это не файл резервной копии Комбайнера.");
  }
  if (parsed?.format !== FORMAT || typeof parsed.data !== "object" || !parsed.data)
    throw new Error("Это не файл резервной копии Комбайнера.");
  const entries = Object.entries(parsed.data).filter(([k]) => k.startsWith(PREFIX));
  for (const [k, v] of entries) localStorage.setItem(k, JSON.stringify(v));
  // Если человек вошёл в аккаунт, восстановленные данные должны заменить данные аккаунта
  try {
    sessionStorage.setItem("kombainer-force-push", "1");
  } catch {}
  return entries.length;
}
