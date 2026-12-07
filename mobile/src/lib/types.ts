export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
};

export type Product = {
  id: string;
  name: string;
  category_id: string;
  price: number | null;
  size_variant: string;
  unit: string;
  image_url: string | null;
  in_stock: boolean;
  is_signature: boolean;
  description: string | null;
  synonyms: string[];
};

export type CartLine = {
  id: string;
  name: string;
  price: number;
  size_variant: string;
  unit: string;
  quantity: number;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

export type TrackedOrder = {
  id: string;
  status: string;
  total: number;
  created_at: string;
  items: {
    name: string;
    variant: string;
    quantity: number;
    unit_price: number;
  }[];
};
