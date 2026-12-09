"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type CustomerState = {
  name: string;
  phone: string;
  hydrated: boolean;
  save: (data: { name: string; phone: string }) => void;
  forget: () => void;
};

/**
 * Nome e WhatsApp de quem já comprou neste aparelho. Ficam no localStorage,
 * como o carrinho, para o próximo pedido e o cartão fidelidade já abrirem
 * preenchidos. Nada disso é sessão: o número só identifica o cartão.
 */
export const useSavedCustomer = create<CustomerState>()(
  persist(
    (set) => ({
      name: "",
      phone: "",
      hydrated: false,
      save: ({ name, phone }) => set({ name: name.trim(), phone }),
      forget: () => set({ name: "", phone: "" }),
    }),
    {
      name: "cdv-customer",
      partialize: ({ name, phone }) => ({ name, phone }),
      onRehydrateStorage: () => (state) => {
        if (state) state.hydrated = true;
      },
    },
  ),
);
