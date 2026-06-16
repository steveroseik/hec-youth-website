interface PhoneDisplayProps {
  label: string;
  phone: string;
}

export function PhoneDisplay({ label, phone }: PhoneDisplayProps) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
        {label}
      </p>
      <div className="flex min-h-16 items-center rounded-[1.5rem] border border-[var(--border)] bg-white/75 px-5 text-2xl font-black tracking-[0.2em]">
        <span dir="ltr">{phone || "•••••••••••"}</span>
      </div>
    </div>
  );
}
