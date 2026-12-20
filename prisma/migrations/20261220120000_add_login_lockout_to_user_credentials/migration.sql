-- DEF-BE-070: bloqueo temporal del login con backoff exponencial (aditiva: nullable + default 0)
ALTER TABLE "user_credentials" ADD COLUMN     "locked_until" TIMESTAMP(3),
ADD COLUMN     "lock_count" INTEGER NOT NULL DEFAULT 0;
