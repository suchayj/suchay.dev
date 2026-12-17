import { Checkbox, ControlForm } from "@/components/forms/controls";
import { revalidatePath } from "next/cache";
import { AudioLines } from "lucide-react";
import { requireUser } from "@/services/auth-service";
import { setVoiceEnabled, voiceAvailable } from "@/services/voice-settings";
import { voiceEnabled } from "@/lib/voice/validation";

async function changeVoice(form: FormData) {
  "use server";
  await requireUser();
  const action = form.get("voice");
  if (action !== "off" && !(action === "on" && form.get("charges") === "accepted")) return;
  await setVoiceEnabled(action === "on");
  revalidatePath("/career/enquiries");
  revalidatePath("/contact");
}

export async function VoiceControl() {
  const enabled = await voiceAvailable();
  return <details key={String(enabled)} className="voice-switch">
    <summary><AudioLines size={16} aria-hidden="true" /> AI voice: {enabled ? "On" : "Off"}</summary>
    <ControlForm action={changeVoice}>
      {enabled ? <p>Stop new voice calls. Calls already in progress can finish.</p>
        : voiceEnabled() ? <Checkbox name="charges" value="accepted" required>
          I understand that enabling voice allows paid AI calls.</Checkbox>
        : <p>Voice is disabled in server configuration.</p>}
      {(enabled || voiceEnabled()) && <button className="text-button" name="voice" value={enabled ? "off" : "on"}>
        {enabled ? "Disable voice" : "Enable paid voice"}
      </button>}
      <p>Written enquiries stay open.</p>
    </ControlForm>
  </details>;
}
