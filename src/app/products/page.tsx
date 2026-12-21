import { ProductsClient } from "@/components/products/products-client";
import { requireAdminPage } from "@/lib/auth";
import { getCategories, getProducts } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  await requireAdminPage();
  const [products, categories] = await Promise.all([
    getProducts(),
    getCategories(),
  ]);
  return <ProductsClient products={products} categories={categories} />;
}
