import { prisma } from "@/lib/db";
import { voiceEnabled } from "@/lib/voice/validation";
import { VoiceError } from "@/lib/voice/http";

// Missing configuration, an unavailable database or a missing row must never
// turn the provider on. Read the current state even for older open tabs.
export async function voiceAvailable(db: Pick<typeof prisma, "voiceSettings"> = prisma) {
  if (!voiceEnabled()) return false;
  try {
    return (await db.voiceSettings.findUnique({ where: { id: "site" } }))?.enabled === true;
  } catch {
    console.error("Voice settings unavailable; voice disabled");
    return false;
  }
}

export async function requireVoice(db?: Pick<typeof prisma, "voiceSettings">) {
  if (!await voiceAvailable(db)) throw new VoiceError("Voice is unavailable. Your enquiry has been saved for Suchay.", 503);
}

export async function setVoiceEnabled(enabled: boolean) {
  if (enabled && !voiceEnabled()) throw new Error("Voice is not configured");
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(16120901)`;
    await tx.voiceSettings.update({ where: { id: "site" }, data: { enabled } });
  });
}
