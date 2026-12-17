CREATE TABLE "VoiceSettings" (
  "id" TEXT NOT NULL DEFAULT 'site',
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "VoiceSettings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "VoiceSettings_singleton" CHECK ("id" = 'site')
);
INSERT INTO "VoiceSettings" DEFAULT VALUES;
