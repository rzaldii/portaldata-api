/*
  Warnings:

  - Made the column `description` on table `dashboards` required. This step will fail if there are existing NULL values in that column.
  - Made the column `image_path` on table `dashboards` required. This step will fail if there are existing NULL values in that column.
  - Made the column `url` on table `dashboards` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "dashboards" ALTER COLUMN "description" SET NOT NULL,
ALTER COLUMN "image_path" SET NOT NULL,
ALTER COLUMN "url" SET NOT NULL;
