// Opens Bold's hosted card checkout. The config is signed on the server.

declare global {
  interface Window {
    BoldCheckout?: new (config: Record<string, string>) => { open: () => void };
  }
}

const SRC = 'https://checkout.bold.co/library/boldPaymentButton.js';

function loadBold(): Promise<void> {
  if (typeof window !== 'undefined' && window.BoldCheckout) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SRC}"]`);
    const done = () => (window.BoldCheckout ? resolve() : reject(new Error('Could not load Bold checkout')));
    if (existing) {
      existing.addEventListener('load', done);
      done();
      return;
    }
    const js = document.createElement('script');
    js.src = SRC;
    js.onload = done;
    js.onerror = () => reject(new Error('Could not load Bold checkout'));
    document.head.appendChild(js);
  });
}

export async function openBoldCheckout(config: Record<string, string>) {
  await loadBold();
  if (!window.BoldCheckout) throw new Error('Could not load Bold checkout');
  new window.BoldCheckout(config).open();
}
