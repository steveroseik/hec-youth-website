import { ActionButton } from "@hec/ui";

const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

interface KeypadProps {
  onDelete: () => void;
  onDigit: (digit: string) => void;
  onSubmit: () => void;
  submitDisabled: boolean;
  submitLabel: string;
}

export function Keypad({
  onDelete,
  onDigit,
  onSubmit,
  submitDisabled,
  submitLabel,
}: KeypadProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {digits.map((digit, index) => {
          if (digit === "") {
            return <div key={`spacer-${index}`} />;
          }

          if (digit === "⌫") {
            return (
              <button
                key={digit}
                className="min-h-16 rounded-[1.5rem] border border-[var(--border)] bg-white/85 text-2xl font-bold transition hover:bg-white"
                onClick={onDelete}
                type="button"
              >
                {digit}
              </button>
            );
          }

          return (
            <button
              key={digit}
              className="min-h-16 rounded-[1.5rem] border border-[var(--border)] bg-white/85 text-2xl font-bold transition hover:bg-white"
              onClick={() => onDigit(digit)}
              type="button"
            >
              {digit}
            </button>
          );
        })}
      </div>

      <ActionButton disabled={submitDisabled} fullWidth onClick={onSubmit}>
        {submitLabel}
      </ActionButton>
    </div>
  );
}
