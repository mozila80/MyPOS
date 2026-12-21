import { CategoriesClient } from "@/components/categories/categories-client";
import { requireAdminPage } from "@/lib/auth";
import { getCategories } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  await requireAdminPage();
  const categories = await getCategories();
  return <CategoriesClient categories={categories} />;
}
