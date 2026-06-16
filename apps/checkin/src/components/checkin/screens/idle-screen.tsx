import { ActionButton } from "@hec/ui";

import { Keypad } from "../keypad/keypad";
import { PhoneDisplay } from "../keypad/phone-display";

interface IdleScreenProps {
  ctaLabel: string;
  deviceId: string | null;
  error: string | null;
  onDelete: () => void;
  onDigit: (digit: string) => void;
  onSubmit: () => void;
  phone: string;
  subtitle: string;
  title: string;
}

export function IdleScreen({
  ctaLabel,
  deviceId,
  error,
  onDelete,
  onDigit,
  onSubmit,
  phone,
  subtitle,
  title,
}: IdleScreenProps) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
          {subtitle}
        </p>
        <h1 className="mt-4 text-4xl font-black tracking-tight">{title}</h1>
      </div>

      <PhoneDisplay label="Phone" phone={phone} />

      {error ? (
        <div className="rounded-[1.5rem] border border-[var(--border)] bg-[#fff0eb] px-4 py-3 text-sm font-medium text-[var(--accent-strong)]">
          {error}
        </div>
      ) : null}

      <Keypad
        onDelete={onDelete}
        onDigit={onDigit}
        onSubmit={onSubmit}
        submitDisabled={phone.length === 0}
        submitLabel={ctaLabel}
      />

      <div className="rounded-[1.5rem] bg-black/5 px-4 py-3 text-sm text-black/70">
        Device ID: <span dir="ltr">{deviceId ?? "Unavailable"}</span>
      </div>

      <ActionButton disabled tone="secondary">
        Visitor registration appears after lookup wiring
      </ActionButton>
    </div>
  );
}
