import { ActionButton } from "@hec/ui";

interface NewVisitorScreenProps {
  onBack: () => void;
  phone: string;
  subtitle: string;
  title: string;
}

export function NewVisitorScreen({
  onBack,
  phone,
  subtitle,
  title,
}: NewVisitorScreenProps) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
          {subtitle}
        </p>
        <h1 className="mt-4 text-4xl font-black tracking-tight">{title}</h1>
      </div>
      <p className="rounded-[1.5rem] border border-[var(--border)] bg-white/80 p-5 text-lg leading-8 text-black/70">
        No existing member was found for <span dir="ltr">{phone}</span>. The visitor registration form is the next task slice.
      </p>
      <ActionButton fullWidth onClick={onBack} tone="secondary">
        Back
      </ActionButton>
    </div>
  );
}
