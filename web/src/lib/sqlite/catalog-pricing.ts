type ProductPrice = {
  categorySlug: string;
  name: string;
  sizeVariant: string;
  unit: string;
  price: number;
  description: string;
  synonyms?: string[];
};

const bottlePrices = [
  { sizeVariant: "200 ml", price: 10 },
  { sizeVariant: "500 ml", price: 20 },
  { sizeVariant: "1 L", price: 30 },
  { sizeVariant: "2 L", price: 50 },
] as const;

const bottleFamilies = [
  { categorySlug: "cool-drinks-water", name: "Campa" },
  { categorySlug: "cool-drinks-water", name: "Coca-Cola" },
  { categorySlug: "cool-drinks-water", name: "Diet Coke" },
  { categorySlug: "cool-drinks-water", name: "Pepsi" },
  { categorySlug: "cool-drinks-water", name: "Sprite" },
  { categorySlug: "cool-drinks-water", name: "Zeera Soda" },
  { categorySlug: "cool-drinks-water", name: "Salt Soda" },
  { categorySlug: "cool-drinks-water", name: "Lemon Soda" },
  { categorySlug: "cool-drinks-water", name: "Tata Gluco+" },
  {
    categorySlug: "cool-drinks-water",
    name: "Smoothie - Available Flavours",
    description: "Choose an available market flavour when ordering.",
    synonyms: ["smoothie", "smoothies"],
  },
  {
    categorySlug: "cool-drinks-water",
    name: "Fizz - Available Flavours",
    description: "Choose an available market flavour when ordering.",
    synonyms: ["fizz", "fizzy drink"],
  },
  {
    categorySlug: "cool-drinks-water",
    name: "Zero-Sugar Drink - Available Flavours",
    description: "Choose an available market flavour when ordering.",
    synonyms: ["zero sugar", "sugar free drink"],
  },
  {
    categorySlug: "cool-drinks-water",
    name: "Coconut Drink",
    description: "Coconut-flavoured bottled drink.",
    synonyms: ["coconut water"],
  },
  {
    categorySlug: "cool-drinks-water",
    name: "Pomegranate Drink",
    description: "Pomegranate-flavoured bottled drink.",
    synonyms: ["anar drink"],
  },
  {
    categorySlug: "cool-drinks-water",
    name: "Lychee Drink",
    description: "Lychee-flavoured bottled drink.",
    synonyms: ["lichi drink", "lychee"],
  },
  { categorySlug: "dairy-frozen", name: "Buttermilk" },
  { categorySlug: "dairy-frozen", name: "Smoodh Milk Drink" },
  { categorySlug: "dairy-frozen", name: "Smoodh Chocolate Drink" },
] as const;

export const pricedProducts: ProductPrice[] = [
  ...bottleFamilies.flatMap((family) =>
    bottlePrices.map((bottle) => ({
      categorySlug: family.categorySlug,
      name: family.name,
      sizeVariant: bottle.sizeVariant,
      unit: "bottle",
      price: bottle.price,
      description:
        "description" in family
          ? family.description
          : "Bottled drink; flavour is subject to shop availability.",
      synonyms: "synonyms" in family ? [...family.synonyms] : [],
    })),
  ),
  {
    categorySlug: "cool-drinks-water",
    name: "Minute Maid Pulp",
    sizeVariant: "500 ml",
    unit: "bottle",
    price: 20,
    description: "Minute Maid Pulp, 500 ml bottle.",
    synonyms: ["minute maid", "pulp"],
  },
  {
    categorySlug: "cool-drinks-water",
    name: "Maaza",
    sizeVariant: "800 ml",
    unit: "bottle",
    price: 25,
    description: "Maaza, 800 ml bottle.",
    synonyms: ["mango drink"],
  },
  {
    categorySlug: "biscuits",
    name: "Peanut Biscuit",
    sizeVariant: "1 packet",
    unit: "packet",
    price: 20,
    description: "One packet of peanut biscuits.",
    synonyms: ["peanut biscuits", "groundnut biscuit"],
  },
  {
    categorySlug: "biscuits",
    name: "Tutti Frutti Biscuit",
    sizeVariant: "1 packet",
    unit: "packet",
    price: 20,
    description: "One packet of tutti-frutti biscuits.",
    synonyms: ["tutti frutti", "tooti frooti biscuit"],
  },
  ...[
    ["Osmania Biscuit", ["osmania", "loose biscuit"]],
    ["Peanut Biscuit", ["peanut biscuit", "groundnut biscuit"]],
    ["Coconut Biscuit", ["coconut biscuit"]],
    ["Tutti Frutti Biscuit", ["tutti frutti biscuit", "tooti frooti biscuit"]],
  ].map(([name, synonyms]) => ({
    categorySlug: "biscuits",
    name: name as string,
    sizeVariant: "Loose piece",
    unit: "piece",
    price: 5,
    description: "Loose biscuit, sold individually.",
    synonyms: synonyms as string[],
  })),
  {
    categorySlug: "sweets",
    name: "Chakralu",
    sizeVariant: "Per piece",
    unit: "piece",
    price: 5,
    description: "Chakralu, sold individually.",
    synonyms: ["chakralu", "chakralu sweet"],
  },
  {
    categorySlug: "chocolates",
    name: "Quentella Chocolate",
    sizeVariant: "Per piece",
    unit: "piece",
    price: 5,
    description: "Quentella chocolate, sold individually.",
    synonyms: ["quentella", "chocolate"],
  },
  ...[
    ["KitKat", ["kit kat"]],
    ["Perk", []],
    ["5 Star", ["five star"]],
    ["Lotte Choco Pie", ["choco pie", "lotte"]],
  ].map(([name, synonyms]) => ({
    categorySlug: "chocolates",
    name: name as string,
    sizeVariant: "Per piece",
    unit: "piece",
    price: 10,
    description: `${name} chocolate, sold individually.`,
    synonyms: synonyms as string[],
  })),
  {
    categorySlug: "mouth-fresheners-gums",
    name: "Vicks Cough Lozenges",
    sizeVariant: "Loose piece",
    unit: "piece",
    price: 2,
    description: "Vicks lozenge, sold individually.",
    synonyms: ["vicks", "vicks cough drop"],
  },
  {
    categorySlug: "mouth-fresheners-gums",
    name: "Cofsils Lozenges",
    sizeVariant: "Loose piece",
    unit: "piece",
    price: 2,
    description: "Cofsils lozenge, sold individually.",
    synonyms: ["cofsils", "cof-sils"],
  },
];

export const oneTimePriceUpdates = [
  {
    categorySlug: "sweets",
    name: "Gulab Jamun",
    oldVariant: "Piece",
    sizeVariant: "Per piece",
    unit: "piece",
    price: 5,
  },
  {
    categorySlug: "sweets",
    name: "Balushahi",
    oldVariant: "Piece",
    sizeVariant: "Per piece",
    unit: "piece",
    price: 5,
  },
  {
    categorySlug: "dairy-frozen",
    name: "Ice Cream",
    oldVariant: "Pack",
    sizeVariant: "Any available flavour",
    unit: "serving",
    price: 20,
  },
  {
    categorySlug: "dairy-frozen",
    name: "Kulfi",
    oldVariant: "Piece",
    sizeVariant: "Per head",
    unit: "piece",
    price: 20,
  },
] as const;

export const hotDrinkFullCupPrices = [
  {
    name: "Coffee",
    price: 25,
    description: "Hot coffee, served as one full cup.",
    synonyms: ["kaapi"],
  },
  {
    name: "Boost",
    price: 25,
    description: "Hot Boost, served as one full cup.",
    synonyms: ["malt drink"],
  },
  {
    name: "Horlicks",
    price: 25,
    description: "Hot Horlicks, served as one full cup.",
    synonyms: ["malt drink"],
  },
  {
    name: "Green Tea",
    price: 25,
    description: "Green tea, served as one full cup.",
    synonyms: ["green chai"],
  },
  {
    name: "Black Coffee",
    price: 15,
    description: "Black coffee, served as one full cup.",
    synonyms: ["kaapi"],
  },
  {
    name: "Hot Milk",
    price: 20,
    description: "Hot milk, served as one full cup.",
    synonyms: ["full cup milk"],
  },
] as const;

export const bakeryItemPrices = [
  {
    name: "Chicken Puff",
    price: 45,
    description: "Chicken puff, sold individually.",
    synonyms: ["chicken puff"],
  },
  {
    name: "Egg Puff",
    price: 20,
    description: "Egg puff, sold individually.",
    synonyms: ["egg puff"],
  },
  {
    name: "Paneer Puff",
    price: 35,
    description: "Paneer puff, sold individually.",
    synonyms: ["paneer puff"],
  },
  {
    name: "Dil Pasand",
    price: 20,
    description: "Dil Pasand, sold individually.",
    synonyms: ["dilpasand"],
  },
  {
    name: "Sweet Pasand",
    price: 20,
    description: "Sweet Pasand, sold individually.",
    synonyms: ["sweet pasad", "sweet pastry"],
  },
] as const;

export const legacyBottleVariants = [
  { categorySlug: "cool-drinks-water", name: "Campa", variant: "Bottle" },
  { categorySlug: "cool-drinks-water", name: "Diet Coke", variant: "Can/Bottle" },
  { categorySlug: "cool-drinks-water", name: "Zeera Soda", variant: "Bottle" },
  { categorySlug: "cool-drinks-water", name: "Salt Soda", variant: "Bottle" },
  { categorySlug: "cool-drinks-water", name: "Lemon Soda", variant: "Bottle" },
  { categorySlug: "dairy-frozen", name: "Buttermilk", variant: "Pack" },
  { categorySlug: "dairy-frozen", name: "Smoodh Milk Drink", variant: "Pack" },
  { categorySlug: "dairy-frozen", name: "Smoodh Chocolate Drink", variant: "Pack" },
] as const;

export const additionalCategories = [
  ["Chocolates", "chocolates", "Chocolate bars and confectionery.", 10],
] as const;

export const extendedMenuCategories = [
  ["Water", "water", "Packaged drinking water in multiple bottle sizes.", 7],
  ["Ice Cream", "ice-cream", "Ice cream, frozen treats, and kulfi.", 8],
] as const;
