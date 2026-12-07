"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { CustomerProfile } from "@/lib/types";

const CustomerContext = createContext<CustomerProfile | null>(null);

export function CustomerProvider({
  customer,
  children,
}: {
  customer: CustomerProfile | null;
  children: ReactNode;
}) {
  return (
    <CustomerContext.Provider value={customer}>
      {children}
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  return useContext(CustomerContext);
}
