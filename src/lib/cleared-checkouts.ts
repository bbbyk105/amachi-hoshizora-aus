// このブラウザでカートを空にした決済を覚える（決済完了ページを開き直したときのため）
const STORAGE_KEY = "amachi_cleared_checkouts_v1";
const MAX_SAVED = 20;

// 保存領域が使えない環境では、開いている間だけ覚える
const clearedHere = new Set<string>();

function readSaved(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

/** 同じ決済では 1 回だけ clearCart を呼ぶ */
export function clearCartOnce(sessionId: string, clearCart: () => void) {
  const saved = readSaved();
  if (clearedHere.has(sessionId) || saved.includes(sessionId)) return;

  clearCart();
  clearedHere.add(sessionId);
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([...saved, sessionId].slice(-MAX_SAVED)),
    );
  } catch {
    /* 保存できない環境では clearedHere だけで判断する */
  }
}
