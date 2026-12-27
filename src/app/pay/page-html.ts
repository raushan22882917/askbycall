import { randomBytes } from "node:crypto";

/** A small page of its own, because only this page may load Razorpay's code. */
export function payPage(title: string, text: string, more: { button?: string; script?: (nonce: string) => string; back?: boolean; note?: string } = {}, status = 200) {
  const nonce = randomBytes(16).toString("base64");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>AskByCall payment</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f2f6fe;color:#14213d;font:17px/1.5 system-ui,sans-serif}main{width:100%;max-width:400px;padding:28px 24px;border-radius:24px;background:#fff;text-align:center}h1{margin:0 0 8px;font-size:26px;line-height:1.25}p{margin:0 0 20px;color:#294488}.b{display:block;width:100%;min-height:52px;padding:13px;border:0;border-radius:26px;background:#1d65e5;color:#fff;font:600 17px/26px system-ui,sans-serif;text-decoration:none}.n{margin:20px 0 0;font-size:15px}</style></head>
<body><main><h1>${title}</h1><p role="status" id="t">${text}</p>${more.button ? `<button class="b" id="pay">${more.button}</button>` : ""}${more.back ? `<a class="b" href="askbycall://account/wallet">Back to AskByCall</a>` : ""}${more.note ? `<p class="n">${more.note}</p>` : ""}</main>${more.script?.(nonce) ?? ""}</body></html>`;
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "strict-origin-when-cross-origin",
      "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; script-src 'nonce-${nonce}' https://checkout.razorpay.com; frame-src https://*.razorpay.com; connect-src https://*.razorpay.com; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}
