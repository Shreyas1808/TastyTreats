/**
 * Exact mapping from the 25 seeded Tasty Treats menu items to their optimized
 * WebP product images stored under public/images/menu/.
 */
export const MENU_PRODUCT_IMAGE_MAP: Record<string, string> = {
  // Tiramisu
  "Classic Tiramisu": "/images/menu/classic-tiramisu.webp",
  "Berries Blast Tiramisu": "/images/menu/berries-blast-tiramisu.webp",
  "Lemon Meringue Tiramisu": "/images/menu/lemon-meringue-tiramisu.webp",

  // Bakery Specials
  "Cinnamon Roll": "/images/menu/cinnamon-roll.webp",
  "Sourdough Bread": "/images/menu/sourdough-bread.webp",

  // Korean Buns & Berliners
  "Korean Bun": "/images/menu/korean-bun.webp",
  "Chocolate Berliner": "/images/menu/chocolate-berliner.webp",
  "Lotus Biscoff Berliner": "/images/menu/lotus-biscoff-berliner.webp",
  "Blueberry Berliner": "/images/menu/blueberry-berliner.webp",

  // Cupcakes
  "Nutella Cupcake": "/images/menu/nutella-cupcake.webp",
  "Death By Chocolate Cupcake": "/images/menu/death-by-chocolate-cupcake.webp",
  "Lotus Biscoff Cupcake": "/images/menu/lotus-biscoff-cupcake.webp",
  "Blueberry Cupcake": "/images/menu/blueberry-cupcake.webp",
  "Butterscotch Cupcake": "/images/menu/butterscotch-cupcake.webp",

  // Brownies
  "Double Chocolate Brownie": "/images/menu/double-chocolate-brownie.webp",
  Brownie: "/images/menu/brownie.webp",
  "Almond Brownie": "/images/menu/almond-brownie.webp",

  // Mini Cakes
  "Death By Chocolate Mini Cake": "/images/menu/death-by-chocolate-mini-cake.webp",
  "Butterscotch Mini Cake": "/images/menu/butterscotch-mini-cake.webp",
  "Vanilla Mini Cake": "/images/menu/vanilla-mini-cake.webp",
  "Lotus Biscoff Mini Cake": "/images/menu/lotus-biscoff-mini-cake.webp",
  "Chocolate Truffle Mini Cake": "/images/menu/chocolate-truffle-mini-cake.webp",

  // Plum Cakes (shared across weight variants)
  "Plum Cake - 250g": "/images/menu/plum-cake.webp",
  "Plum Cake – 250g": "/images/menu/plum-cake.webp",
  "Plum Cake - 500g": "/images/menu/plum-cake.webp",
  "Plum Cake – 500g": "/images/menu/plum-cake.webp",
  "Plum Cake - 1kg": "/images/menu/plum-cake.webp",
  "Plum Cake – 1kg": "/images/menu/plum-cake.webp",
};

export function getMenuImagePath(productName: string): string | null {
  return MENU_PRODUCT_IMAGE_MAP[productName] ?? null;
}
