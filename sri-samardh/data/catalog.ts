export type Item = {
  name: string;
  category: "Hot Drinks" | "Biscuits" | "Snacks" | "Cool Drinks" | "Powders";
  price?: number;
  notes?: string;
};

export const catalog: Item[] = [
  // Hot drinks
  { name: "Jaggery Tea (Signature)", category: "Hot Drinks", notes: "Our specialty" },
  { name: "Cardamom Tea", category: "Hot Drinks" },
  { name: "Coffee", category: "Hot Drinks" },
  { name: "Black Coffee", category: "Hot Drinks" },
  { name: "Black Tea", category: "Hot Drinks" },
  { name: "Green Tea", category: "Hot Drinks" },
  { name: "Boost", category: "Hot Drinks" },
  { name: "Horlicks", category: "Hot Drinks" },
  // Biscuits
  { name: "Biscuits (all types)", category: "Biscuits" },
  // Snacks
  { name: "Chips (all flavours)", category: "Snacks" },
  { name: "Egg Puff", category: "Snacks" },
  { name: "Dil Pasand (all types)", category: "Snacks" },
  // Cool drinks
  { name: "Campa (all flavours)", category: "Cool Drinks" },
  { name: "Coca-Cola range incl. Diet Coke", category: "Cool Drinks" },
  { name: "Buttermilk", category: "Cool Drinks" },
  { name: "Lassi", category: "Cool Drinks" },
  { name: "Smoothies", category: "Cool Drinks" },
  { name: "Fizz drinks (all flavours)", category: "Cool Drinks" },
  // Retail
  { name: "Jaggery Tea Powder", category: "Powders", notes: "Available to take home / ship" },
];
