-- H-11: registro de reportes de calificaciones (quién, cuál, motivo, cuándo), uno por usuario y
-- calificación. Aditiva: los reportes previos siguen en ratings.is_reported/report_reason.

-- CreateTable
CREATE TABLE "rating_reports" (
    "id" SERIAL NOT NULL,
    "rating_id" INTEGER NOT NULL,
    "reporter_id" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rating_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rating_reports_reporter_id_created_at_idx" ON "rating_reports"("reporter_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "rating_reports_rating_id_reporter_id_key" ON "rating_reports"("rating_id", "reporter_id");

-- AddForeignKey
ALTER TABLE "rating_reports" ADD CONSTRAINT "rating_reports_rating_id_fkey" FOREIGN KEY ("rating_id") REFERENCES "ratings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rating_reports" ADD CONSTRAINT "rating_reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

