import { ActionButton } from "@hec/ui";

interface RemoteBlockedScreenProps {
  message: string | null;
  onBack: () => void;
  subtitle: string;
  title: string;
}

export function RemoteBlockedScreen({
  message,
  onBack,
  subtitle,
  title,
}: RemoteBlockedScreenProps) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
          {subtitle}
        </p>
        <h1 className="mt-4 text-4xl font-black tracking-tight">{title}</h1>
      </div>
      <div className="rounded-[1.5rem] border border-[var(--border)] bg-white/80 p-5 text-black/75">
        {message ?? "Attendance is blocked from this location."}
      </div>
      <ActionButton fullWidth onClick={onBack} tone="secondary">
        Back
      </ActionButton>
    </div>
  );
}
