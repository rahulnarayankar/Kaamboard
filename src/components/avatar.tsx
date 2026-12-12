import { initials } from "@/lib/initials";
import { normalizePresence, presenceDotClass, presenceLabel, type PresenceStatus } from "@/lib/presence";

const tones = [
  "bg-sky-100 text-sky-800",
  "bg-emerald-100 text-emerald-800",
  "bg-orange-100 text-orange-800",
  "bg-fuchsia-100 text-fuchsia-800",
  "bg-indigo-100 text-indigo-800",
];

export function Avatar({
  name,
  image,
  size = "md",
  presence,
}: {
  name: string;
  image?: string | null;
  size?: "sm" | "md" | "lg";
  presence?: PresenceStatus | string | null;
}) {
  const box = size === "sm" ? "h-8 w-8 text-xs" : size === "lg" ? "h-16 w-16 text-xl" : "h-10 w-10 text-sm";
  const status = presence == null || presence === "" ? null : normalizePresence(presence);
  const tone = tones[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones.length];
  const face = image ? (
    <img src={image} alt="" className={`${box} rounded-full object-cover`} />
  ) : (
    <span className={`${box} ${tone} inline-flex items-center justify-center rounded-full font-semibold`} aria-hidden="true">
      {initials(name)}
    </span>
  );

  if (!status) {
    return <span className="inline-flex shrink-0">{face}</span>;
  }

  const dot = size === "lg" ? "h-4 w-4 border-[3px]" : size === "sm" ? "h-2.5 w-2.5 border-2" : "h-3 w-3 border-2";

  return (
    <span className="relative inline-flex shrink-0" title={presenceLabel(status)}>
      {face}
      <span
        className={`absolute right-0 bottom-0 rounded-full border-white ${dot} ${presenceDotClass(status)}`}
        aria-label={presenceLabel(status)}
      />
    </span>
  );
}
