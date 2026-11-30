import { requireRestaurant } from "@/lib/auth";
import { db } from "@/lib/db";
import { MenuEditor } from "./menu-editor";

export default async function CardapioPage() {
  const { restaurant } = await requireRestaurant();
  const [categories, products] = await Promise.all([db.listCategories(restaurant.id), db.listProducts(restaurant.id)]);
  return <MenuEditor categories={categories} products={products} />;
}
