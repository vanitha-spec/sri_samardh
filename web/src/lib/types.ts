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
  brand: string | null;
  variant: string | null;
  price: number | null;
  size_variant: string;
  unit: string;
  image_url: string | null;
  in_stock: boolean;
  is_signature: boolean;
  description: string | null;
  synonyms: string[];
};

export type CustomerProfile = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
};

export type CartLine = Omit<
  Pick<
    Product,
    "id" | "name" | "brand" | "variant" | "price" | "size_variant" | "unit"
  >,
  "price"
> & {
  price: number;
  quantity: number;
};

export type OrderReceipt = {
  id: string;
  customerName: string;
  paymentMethod: "cash_at_pickup" | "upi_at_pickup";
  items: CartLine[];
};
