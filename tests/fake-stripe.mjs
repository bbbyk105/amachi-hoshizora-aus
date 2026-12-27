// e2e のサーバーに読み込ませ、Stripe への通信をここで返す（本物には接続しない）。
// セッション ID ごとに決済の状態を決め、ほかの通信は失敗させる。
import { EventEmitter } from "node:events";
import https from "node:https";
import { syncBuiltinESMExports } from "node:module";
import { Readable } from "node:stream";

const SESSIONS = {
  cs_test_paid: { status: "complete", payment_status: "paid" },
  cs_test_paid_again: { status: "complete", payment_status: "paid" },
  cs_test_pending: { status: "complete", payment_status: "unpaid" },
  cs_test_open: { status: "open", payment_status: "unpaid" },
};

function respond({ method, path }) {
  const id = path.split("?")[0].split("/").pop();
  const session = method === "GET" ? SESSIONS[id] : undefined;
  const body = session
    ? {
        id,
        object: "checkout.session",
        amount_total: 12000,
        currency: "aud",
        customer_details: { email: "customer@example.com" },
        ...session,
      }
    : { error: { type: "invalid_request_error", message: "Not found" } };
  const response = Readable.from([Buffer.from(JSON.stringify(body))]);
  response.statusCode = session ? 200 : 404;
  response.headers = { "content-type": "application/json" };
  return response;
}

const realRequest = https.request;
https.request = function (options, ...rest) {
  if (options?.host !== "api.stripe.com") {
    return realRequest.call(this, options, ...rest);
  }
  const request = new EventEmitter();
  request.setTimeout = () => request;
  request.write = () => true;
  request.end = () => request.emit("response", respond(options));
  request.destroy = () => request;
  process.nextTick(() => request.emit("socket", { connecting: false }));
  return request;
};
syncBuiltinESMExports();
