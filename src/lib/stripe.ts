// Stripe のサーバー用クライアント。秘密鍵を使うので Client から import されたらビルドで止める
import "server-only";
import { cache } from "react";
import Stripe from "stripe";

let client: Stripe | null = null;

/**
 * 初回呼び出し時に作る（import しただけでは作らない）。
 * 秘密鍵が未設定ならここで例外になり、呼び出し側の try/catch で扱える。
 */
export function getStripe(): Stripe {
  if (!client) {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (!apiKey) throw new Error("STRIPE_SECRET_KEY is not set");
    client = new Stripe(apiKey, { apiVersion: "2026-01-28.clover" });
  }
  return client;
}

export interface CheckoutSessionSummary {
  id: string;
  /** paid: 支払い済み / pending: 注文は済み、入金待ち / open: 支払いが済んでいない */
  state: "paid" | "pending" | "open";
  amountTotal: number | null;
  currency: string | null;
  email: string | null;
}

function getState(session: Stripe.Checkout.Session): CheckoutSessionSummary["state"] {
  if (session.payment_status === "paid") return "paid";
  return session.status === "complete" ? "pending" : "open";
}

/** 決済完了ページ用に、必要な項目だけを取り出す。取得できなければ null */
export const getCheckoutSessionSummary = cache(async function (
  sessionId: string,
): Promise<CheckoutSessionSummary | null> {
  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    return {
      id: session.id,
      state: getState(session),
      amountTotal: session.amount_total,
      currency: session.currency,
      email: session.customer_details?.email ?? null,
    };
  } catch (error) {
    console.error("Session retrieval error:", error);
    return null;
  }
});
