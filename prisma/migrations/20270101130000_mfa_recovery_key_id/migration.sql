-- Rotación de MFA_ENCRYPTION_KEY: con qué clave se generaron los códigos de recuperación (NULL = antes
-- de la rotación). Columna nueva y opcional.
ALTER TABLE "user_mfa" ADD COLUMN "recovery_key_id" TEXT;
