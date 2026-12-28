"use client";

import { useEffect } from "react";
import { clearCartOnce } from "@/lib/cleared-checkouts";
import { useCart } from "@/store/cart";

// 表示されたら、この決済で 1 回だけカートを空にする（表示は何もしない）。
// 支払いを確認できたときだけ置く
export function ClearCartOnMount({ sessionId }: { sessionId: string }) {
  const { clearCart } = useCart();

  useEffect(() => {
    clearCartOnce(sessionId, clearCart);
  }, [sessionId, clearCart]);

  return null;
}
