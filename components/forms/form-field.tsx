import { TextInput } from "@/components/forms/controls";
export function FormField({ label, name, type = "text", autoComplete }: { label: string; name: string; type?: string; autoComplete?: string }) {
  return <label className="form-field" htmlFor={name}><span>{label}</span><TextInput id={name} minLength={name === "newPassword" ? 8 : undefined} name={name} type={type} autoComplete={autoComplete} required /></label>;
}
