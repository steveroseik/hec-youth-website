import type { ReactNode } from "react";

interface ActionButtonProps {
  children: ReactNode;
  disabled?: boolean;
  fullWidth?: boolean;
  onClick?: () => void;
  tone?: "primary" | "secondary";
  type?: "button" | "submit";
}

export function ActionButton({
  children,
  disabled = false,
  fullWidth = false,
  onClick,
  tone = "primary",
  type = "button",
}: ActionButtonProps) {
  const toneClasses =
    tone === "primary"
      ? "bg-[var(--accent)] text-white hover:bg-[var(--accent-strong)]"
      : "border border-[var(--border)] bg-white/80 text-[var(--foreground)] hover:bg-white";

  return (
    <button
      className={[
        "inline-flex min-h-14 items-center justify-center rounded-full px-6 text-base font-semibold transition disabled:cursor-not-allowed disabled:opacity-45",
        toneClasses,
        fullWidth ? "w-full" : "",
      ].join(" ")}
      disabled={disabled}
      onClick={onClick}
      type={type}
    >
      {children}
    </button>
  );
}
