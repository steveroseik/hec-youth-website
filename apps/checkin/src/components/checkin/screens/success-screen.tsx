import { ActionButton } from "@hec/ui";

interface SuccessScreenProps {
  message: string | null;
  onReset: () => void;
  subtitle: string;
  title: string;
}

export function SuccessScreen({
  message,
  onReset,
  subtitle,
  title,
}: SuccessScreenProps) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
          {subtitle}
        </p>
        <h1 className="mt-4 text-4xl font-black tracking-tight">{title}</h1>
      </div>
      <div className="rounded-[1.5rem] border border-[var(--border)] bg-white/80 p-5 text-black/75">
        {message}
      </div>
      <ActionButton fullWidth onClick={onReset} tone="secondary">
        Back to start
      </ActionButton>
    </div>
  );
}
