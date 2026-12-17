"use client";

import { useState } from "react";
import { TextInput } from "./controls";

// Preserve a partial edit and use only valid values for live calculations.
export function NumberInput({ id, value, onValue, min, max, step = 1 }: {
  id: string; value: number; onValue: (value: number) => void;
  min: number; max: number; step?: number;
}) {
  const [draft, setDraft] = useState(String(value));
  const [error, setError] = useState("");
  return <>
    <TextInput id={id} type="number" min={min} max={max} step={step} value={draft}
      aria-invalid={Boolean(error)} aria-describedby={error ? id + "-error" : undefined}
      onChange={event => {
        const input = event.currentTarget;
        setDraft(input.value);
        const number = input.valueAsNumber;
        if (!Number.isFinite(number) || number < min || number > max) {
          setError(`Enter a number from ${min} to ${max}.`);
        } else if (input.validity.stepMismatch) {
          setError(step === 1 ? "Enter a whole number." : `Use increments of ${step}.`);
        } else {
          setError("");
          onValue(number);
        }
      }} />
    {error && <small id={id + "-error"} className="control-error" role="alert">{error}</small>}
  </>;
}
