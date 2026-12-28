import { describe, test } from '@e2e-dev/web';
import type { Browser } from '@e2e-dev/web';
import { expect } from 'e2e';

const CART_KEY = 'amachi_cart_v1';
const CART = JSON.stringify([
  {
    product: { id: 1, name: 'Sake', price: 120, image: { url: '/sake.png' } },
    quantity: 2,
  },
]);

const saveCart = (browser: Browser) =>
  browser.evaluate(
    ([key, value]) => {
      localStorage.setItem(key, value);
      return true;
    },
    [CART_KEY, CART] as const,
  );

const readCart = (browser: Browser) =>
  browser.evaluate((key) => localStorage.getItem(key), CART_KEY);

// カートを空にする処理はハイドレーション後に走るので、終わるのを待ってから確かめる
const hydrated = (browser: Browser) =>
  expect(browser.locator('html.motion-ready')).toBeAttached();

// 決済の状態は tests/fake-stripe.mjs がセッション ID ごとに返す
describe('支払いを確認できない決済完了ページ', () => {
  for (const [name, path] of [
    ['セッション ID が無い', '/en/success'],
    ['セッションを取得できない', '/en/success?session_id=cs_test_unknown'],
    ['支払いの途中の', '/en/success?session_id=cs_test_open'],
    ['入金待ちの', '/en/success?session_id=cs_test_pending'],
  ] as const) {
    test(`${name}ときは、カートを残す`, async ({ app, browser }) => {
      await app.open('/en');
      await saveCart(browser);

      await app.open(path);

      await hydrated(browser);
      expect(await readCart(browser)).toBe(CART);
    });
  }
});

describe('支払い済みの決済完了ページ', () => {
  test('保存してあるカートを空にする', async ({ app, browser }) => {
    await app.open('/en');
    await saveCart(browser);

    await app.open('/en/success?session_id=cs_test_paid');

    await expect.poll(() => readCart(browser)).toBeNull();
  });

  test('開き直しても、後から入れたカートは残す', async ({ app, browser }) => {
    await app.open('/en/success?session_id=cs_test_paid');
    await hydrated(browser);
    await saveCart(browser);

    await app.open('/en/success?session_id=cs_test_paid');
    await hydrated(browser);
    expect(await readCart(browser)).toBe(CART);

    await app.open('/en/success?session_id=cs_test_paid_again');
    await expect.poll(() => readCart(browser)).toBeNull();
  });

  test('保存領域が使えなくても表示できる', async ({ app, browser, screen }) => {
    await browser.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('SecurityError');
        },
      });
    });

    await app.open('/en/success?session_id=cs_test_paid');

    await hydrated(browser);
    await expect(screen.getByRole('heading', { level: 1 })).toHaveText('Thank you for your order!');
  });
});

describe('決済完了ページの文', () => {
  for (const [path, title, message] of [
    ['/en/success?session_id=cs_test_paid', 'Thank you for your order!', /completed successfully/],
    ['/ja/success?session_id=cs_test_paid', 'ご注文ありがとうございます！', /正常に完了しました/],
    ['/en/success?session_id=cs_test_pending', 'We received your order', /waiting for your payment/],
    ['/ja/success?session_id=cs_test_pending', 'ご注文を受け付けました', /ご入金の確認をお待ちしています/],
    ['/en/success?session_id=cs_test_open', 'We couldn’t confirm your payment', /please don’t pay again/],
    ['/ja/success', 'お支払いを確認できませんでした', /もう一度お支払いにならないでください/],
  ] as const) {
    test(`${path} は「${title}」と出す`, async ({ app, screen }) => {
      await app.open(path);

      await expect(screen.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(screen.getByText(message)).toHaveCount(1);
    });
  }

  test('支払いを確認できないときは、問い合わせ先を出す', async ({ app, screen }) => {
    await app.open('/en/success');
    await expect(screen.getByRole('heading', 'Contact Information')).toBeAttached();

    await app.open('/ja/success');
    await expect(screen.getByRole('heading', '連絡先')).toBeAttached();
  });
});
