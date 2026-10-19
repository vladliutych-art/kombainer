"use client";

import { AlertTriangle, CheckCircle2, Heart, Minimize2, RefreshCw } from "lucide-react";
import { Card, inputCls } from "@/components/ui";
import { CopyButton } from "@/components/ai";
import { lintText } from "@/lib/cardLint";

export type Action = "rewrite" | "shorter" | "emotional";

const ACTION_UI: Record<Action, { label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  rewrite: { label: "Другой вариант", Icon: RefreshCw },
  shorter: { label: "Короче", Icon: Minimize2 },
  emotional: { label: "Живее", Icon: Heart },
};

export function Block({
  label,
  hint,
  value,
  onChange,
  maxLen,
  rows,
  counter,
  actions,
  busy,
  onAction,
  copyValue,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  maxLen?: number;
  rows?: number;
  counter?: boolean;
  actions: Action[];
  busy: boolean;
  onAction: (a: Action) => void;
  copyValue?: string;
}) {
  const issues = lintText(value, maxLen);
  const multiline = !!rows;
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">
          {label}{" "}
          {(maxLen || counter) && (
            <span className={`text-xs font-normal ${maxLen && value.length > maxLen ? "text-danger" : "text-muted"}`}>
              · {value.length}
              {maxLen ? ` / ${maxLen}` : ""} симв.
            </span>
          )}
          {hint && <span className="text-xs font-normal text-muted"> · {hint}</span>}
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {actions.map((a) => {
            const { label: l, Icon } = ACTION_UI[a];
            return (
              <button
                key={a}
                disabled={busy || !value.trim()}
                onClick={() => onAction(a)}
                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-semibold hover:bg-brand-soft disabled:opacity-50"
              >
                <Icon className="h-3.5 w-3.5" /> {busy ? "…" : l}
              </button>
            );
          })}
          <CopyButton text={copyValue ?? value} />
        </div>
      </div>
      {multiline ? (
        <textarea rows={rows} className={`${inputCls} leading-relaxed`} value={value} onChange={(e) => onChange(e.target.value)} disabled={busy} />
      ) : (
        <input className={`${inputCls} text-base font-semibold`} value={value} onChange={(e) => onChange(e.target.value)} disabled={busy} />
      )}
      {value.trim() &&
        (issues.length ? (
          <ul className="mt-2 flex flex-col gap-1 text-xs">
            {issues.map((i) => (
              <li key={i.text} className={`flex items-start gap-1.5 ${i.level === "error" ? "text-danger" : "text-accent-ink"}`}>
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {i.text}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-success">
            <CheckCircle2 className="h-3.5 w-3.5" /> Нарушений не найдено
          </div>
        ))}
    </Card>
  );
}
