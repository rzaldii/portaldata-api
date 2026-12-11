/*
  Warnings:

  - You are about to drop the column `is_webview` on the `dashboards` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "idx_dashboard_webview";

-- AlterTable
ALTER TABLE "dashboards" DROP COLUMN "is_webview";
