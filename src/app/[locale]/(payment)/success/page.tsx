// src/app/[locale]/(payment)/success/page.tsx - 決済完了
// Stripe のセッションはサーバーで取得する（秘密鍵をブラウザに渡さない）
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { buttonVariants } from "@/components/ui/button";
import { getCheckoutSessionSummary } from "@/lib/stripe";
import { ClearCartOnMount } from "@/components/cart/ClearCartOnMount";

interface SuccessPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ session_id?: string | string[] }>;
}

/** 支払い済み・入金待ちのときだけ注文を返す。それ以外は「支払いを確認できない」として扱う */
async function getOrder(searchParams: SuccessPageProps["searchParams"]) {
  const { session_id } = await searchParams;
  if (typeof session_id !== "string") return null;
  const session = await getCheckoutSessionSummary(session_id);
  if (!session || session.state === "open") return null;
  return { ...session, state: session.state };
}

const titleKey = { paid: "title", pending: "pendingTitle" } as const;
const messageKey = { paid: "message", pending: "pendingMessage" } as const;

export async function generateMetadata({
  params,
  searchParams,
}: SuccessPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "success" });
  const order = await getOrder(searchParams);
  return {
    title: t(order ? titleKey[order.state] : "unconfirmedTitle"),
    robots: { index: false },
  };
}

const row = "grid grid-cols-[9em_1fr] gap-4 border-b border-border py-3";

export default async function SuccessPage({
  params,
  searchParams,
}: SuccessPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const order = await getOrder(searchParams);
  const t = await getTranslations("success");
  const tCommerce = await getTranslations("commerceLaw");

  return (
    <div className="bg-white">
      {/* 支払いを確認できたときだけ空にする（入金待ち・確認できないときは残す） */}
      {order?.state === "paid" && <ClearCartOnMount sessionId={order.id} />}
      <div className="mx-auto max-w-2xl px-5 pt-32 pb-28 sm:px-8 sm:pt-40 sm:pb-40">
        <h1 className="font-serif text-3xl text-ink sm:text-4xl">
          {t(order ? titleKey[order.state] : "unconfirmedTitle")}
        </h1>
        <p className="mt-5 text-sm text-muted-foreground sm:text-base">
          {t(order ? messageKey[order.state] : "unconfirmedMessage")}
        </p>

        <div className="mt-12 border-t border-ink/80">
          {order ? (
            <>
              <h2 className="pt-6 font-serif text-lg text-ink">{t("orderDetails")}</h2>
              <dl className="mt-3 text-sm">
                <div className={row}>
                  <dt className="text-muted-foreground">{t("orderId")}</dt>
                  <dd className="break-all text-ink">{order.id}</dd>
                </div>
                <div className={row}>
                  <dt className="text-muted-foreground">{t("paymentStatus")}</dt>
                  <dd className="text-ink">
                    {order.state === "paid"
                      ? t("paymentCompleted")
                      : t("paymentProcessing")}
                  </dd>
                </div>
                {order.amountTotal !== null && (
                  <div className={row}>
                    <dt className="text-muted-foreground">{t("totalAmount")}</dt>
                    <dd className="tabular text-ink">
                      ${(order.amountTotal / 100).toFixed(2)}{" "}
                      {order.currency?.toUpperCase()}
                    </dd>
                  </div>
                )}
                {order.email && (
                  <div className={row}>
                    <dt className="text-muted-foreground">{t("email")}</dt>
                    <dd className="break-all text-ink">{order.email}</dd>
                  </div>
                )}
              </dl>
            </>
          ) : (
            <>
              <h2 className="pt-6 font-serif text-lg text-ink">
                {tCommerce("contact")}
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm text-ink">
                {tCommerce("contactInfo")}
              </p>
            </>
          )}
        </div>

        {/* アクション */}
        <div className="mt-12 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/"
            className={buttonVariants()}
          >
            {t("backToHome")}
          </Link>
          <Link
            href="/products"
            className={buttonVariants({ variant: "outline" })}
          >
            {t("backToProducts")}
          </Link>
        </div>

        {order && (
          <p className="mt-12 text-xs text-muted-foreground">{t("additionalInfo")}</p>
        )}
      </div>
    </div>
  );
}
