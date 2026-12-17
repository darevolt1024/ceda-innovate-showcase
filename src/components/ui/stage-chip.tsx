import { STAGE_LABEL, STAGE_TONE } from "@/lib/format";

const toneClass = { neutral: "chip", info: "chip chip-info", warn: "chip chip-warn", pos: "chip chip-pos", neg: "chip chip-neg", accent: "chip chip-accent" };

export function StageChip({ stage }: { stage: string }) {
  return <span className={toneClass[STAGE_TONE[stage] ?? "neutral"]}>{STAGE_LABEL[stage] ?? stage}</span>;
}
