ALTER TABLE "products"
ADD COLUMN "relatedProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
