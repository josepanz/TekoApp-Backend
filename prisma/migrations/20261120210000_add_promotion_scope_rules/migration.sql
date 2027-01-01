-- DEF-BE-049: reglas de alcance de las promociones (aditiva, con defaults: no toca filas existentes)
ALTER TABLE "promotions" ADD COLUMN     "applicable_categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "applicable_services" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "is_first_time_only" BOOLEAN NOT NULL DEFAULT false;
