import { initials } from "@/lib/initials";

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
}: {
  name: string;
  image?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const box = size === "sm" ? "h-8 w-8 text-xs" : size === "lg" ? "h-16 w-16 text-xl" : "h-10 w-10 text-sm";

  if (image) {
    return <img src={image} alt="" className={`${box} shrink-0 rounded-full object-cover`} />;
  }

  const tone = tones[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones.length];

  return (
    <span className={`${box} ${tone} inline-flex shrink-0 items-center justify-center rounded-full font-semibold`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
