import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { seller: 'Seller’s panel', shop: 'Café Las Lomas', price: 'Price', stock: 'In stock', live: 'Published', less: 'One less', more: 'One more', store: 'The store', by: 'Sold by', buy: 'Buy', out: 'Sold out', empty: 'Nothing published. Turn on a product in the panel.', left: (n: number) => `${n} left`,
    pay: 'Payment', plan: 'Payments', times: (n: number) => (n === 1 ? 'One payment' : `${n} payments`), each: (first: string, rest: string, n: number) => (n === 1 ? first : first === rest ? `${n} of ${first}` : `One of ${first} and ${n - 1} of ${rest}`), bank: 'The bank declines the card', submit: (total: string) => `Pay ${total}`, busy: 'Asking the bank', close: 'Close',
    declined: 'The bank declined the card. Nothing was charged and the product is still in stock.', gone: 'This product just sold out or left the store.', paid: 'Paid. The seller has the order.', orders: 'Orders', none: 'No orders yet. Buy something in the store.', ship: 'Mark as shipped', states: { packing: 'To pack', shipped: 'Shipped' }, bad: 'Use a price above zero',
    items: ['Ground coffee, 1 lb', 'Clay mug', 'Woven hammock'] },
  es: { seller: 'Panel del vendedor', shop: 'Café Las Lomas', price: 'Precio', stock: 'Inventario', live: 'Publicado', less: 'Uno menos', more: 'Uno más', store: 'La tienda', by: 'Vendido por', buy: 'Comprar', out: 'Agotado', empty: 'No hay nada publicado. Activa un producto en el panel.', left: (n: number) => (n === 1 ? 'Queda 1' : `Quedan ${n}`),
    pay: 'Pago', plan: 'Cuotas', times: (n: number) => (n === 1 ? 'Un pago' : `${n} cuotas`), each: (first: string, rest: string, n: number) => (n === 1 ? first : first === rest ? `${n} de ${first}` : `Una de ${first} y ${n - 1} de ${rest}`), bank: 'El banco rechaza la tarjeta', submit: (total: string) => `Pagar ${total}`, busy: 'Consultando al banco', close: 'Cerrar',
    declined: 'El banco rechazó la tarjeta. No se cobró nada y el producto sigue en inventario.', gone: 'Este producto se acaba de agotar o ya no está en la tienda.', paid: 'Pagado. El vendedor ya tiene el pedido.', orders: 'Pedidos', none: 'Todavía no hay pedidos. Compra algo en la tienda.', ship: 'Marcar como enviado', states: { packing: 'Por empacar', shipped: 'Enviado' }, bad: 'Usa un precio mayor que cero',
    items: ['Café molido, 1 lb', 'Taza de barro', 'Hamaca tejida'] },
};
interface Product { price: string; stock: number; live: boolean }
interface Order { id: number; item: number; cents: number; times: number; shipped: boolean }
const ART = ['M22 14h36l5 12v40a6 6 0 0 1-6 6H23a6 6 0 0 1-6-6V26zM17 28h46M30 42h20v14H30z', 'M18 24h36v36a10 10 0 0 1-10 10H28a10 10 0 0 1-10-10zM54 32h6a8 8 0 0 1 8 8v4a8 8 0 0 1-8 8h-6M28 16c-4-4 4-6 0-10M40 16c-4-4 4-6 0-10', 'M6 22c16 44 52 44 68 0M6 22l8 6M74 22l-8 6M18 37l44 0M26 46l28 0M24 30l8 24M40 32v24M56 30l-8 24'];
/** Whole cents only, so installments always add up to the price. */
const cents = (price: string) => (/^\d{1,4}([.,]\d{1,2})?$/.test(price.trim()) ? Math.round(Number(price.trim().replace(',', '.')) * 100) : 0);
const money = (value: number) => `$${(value / 100).toFixed(2)}`;
const split = (total: number, times: number) => {
  const rest = Math.floor(total / times);
  return { first: total - rest * (times - 1), rest };
};

export default function Shop({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [products, setProducts] = useState<Product[]>([{ price: '8.50', stock: 6, live: true }, { price: '14.00', stock: 1, live: true }, { price: '65.00', stock: 2, live: false }]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [buying, setBuying] = useState<number | null>(null);
  const [times, setTimes] = useState(1);
  const [declines, setDeclines] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'done'; body: string } | null>(null);
  const checkout = useRef<HTMLHeadingElement>(null);
  const store = useRef<HTMLUListElement>(null);
  const now = useRef(products);
  now.current = products;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (buying !== null) checkout.current?.focus({ preventScroll: true });
  }, [buying]);

  const change = (index: number, patch: Partial<Product>) => setProducts((all) => all.map((product, i) => (i === index ? { ...product, ...patch } : product)));
  const total = buying === null ? 0 : cents(products[buying]!.price);
  const parts = split(total, times);

  function open(index: number) {
    setBuying(index);
    setTimes(1);
    setMessage(null);
  }
  function close() {
    const button = store.current?.querySelector<HTMLButtonElement>(`[data-item="${buying}"] button`);
    setBuying(null);
    setMessage(null);
    button?.focus({ preventScroll: true });
  }
  function pay(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || buying === null) return;
    setBusy(true);
    setMessage(null);
    timer.current = setTimeout(() => {
      setBusy(false);
      // The stock may have changed while the bank was answering.
      const product = now.current[buying]!;
      if (!product.live || !product.stock || cents(product.price) !== total) return setMessage({ kind: 'error', body: t.gone });
      if (declines) return setMessage({ kind: 'error', body: t.declined });
      change(buying, { stock: product.stock - 1 });
      setOrders((all) => [{ id: 1041 + all.length, item: buying, cents: total, times, shipped: false }, ...all]);
      setMessage({ kind: 'done', body: t.paid });
    }, 900);
  }
  const live = products.map((product, index) => ({ product, index })).filter(({ product }) => product.live && cents(product.price));

  return (
    <div className="shop" data-solid>
      <section className="shop-seller" aria-label={t.seller}>
        <h4>{t.seller}</h4><p>{t.shop}</p>
        <ul>
          {products.map((product, i) => (
            <li key={i} data-live={product.live}>
              <strong>{t.items[i]}</strong>
              <label className="shop-price"><span>{t.price}</span><input inputMode="decimal" aria-label={`${t.price}: ${t.items[i]}`} aria-invalid={!cents(product.price)} value={product.price} maxLength={7} disabled={busy} onChange={(event) => change(i, { price: event.target.value })} /></label>
              <div className="shop-stock" role="group" aria-label={`${t.stock}: ${t.items[i]}`}><span>{t.stock}</span>
                <button type="button" aria-label={`${t.less}: ${t.items[i]}`} disabled={!product.stock || busy} onClick={() => change(i, { stock: product.stock - 1 })}>−</button><b>{product.stock}</b><button type="button" aria-label={`${t.more}: ${t.items[i]}`} disabled={product.stock > 98 || busy} onClick={() => change(i, { stock: product.stock + 1 })}>+</button>
              </div>
              <label className="switch"><input type="checkbox" role="switch" aria-label={`${t.live}: ${t.items[i]}`} checked={product.live} disabled={busy} onChange={(event) => change(i, { live: event.target.checked })} /><span>{t.live}</span></label>
              {cents(product.price) ? null : <p className="shop-bad" role="alert">{t.bad}</p>}
            </li>
          ))}
        </ul>
        <h4>{t.orders}</h4>
        <ol className="shop-orders">
          {orders.length ? null : <li className="shop-none">{t.none}</li>}
          {orders.map((order) => (
            <li key={order.id}><b>#{order.id}</b><span>{t.items[order.item]}</span><span>{money(order.cents)}, {t.times(order.times).toLowerCase()}</span>
              {order.shipped ? <i>{t.states.shipped}</i> : <button type="button" onClick={() => setOrders((all) => all.map((one) => (one.id === order.id ? { ...one, shipped: true } : one)))}>{t.ship}<span className="sr-only"> #{order.id}</span></button>}
            </li>
          ))}
        </ol>
      </section>
      <section className="shop-store" aria-label={t.store}>
        <h4>{t.store}</h4>
        <ul ref={store}>
          {live.length ? null : <li className="shop-none">{t.empty}</li>}
          {live.map(({ product, index }) => (
            <li key={index} data-item={index}>
              <svg viewBox="0 0 80 80" aria-hidden="true"><path d={ART[index]} /></svg>
              <strong>{t.items[index]}</strong><small>{t.by} {t.shop}</small>
              <b>{money(cents(product.price))}</b><span>{product.stock ? t.left(product.stock) : t.out}</span>
              <button type="button" className="button small" disabled={!product.stock || busy} onClick={() => open(index)}>{t.buy}<span className="sr-only"> {t.items[index]}</span></button>
            </li>
          ))}
        </ul>
        {buying === null ? null : (
          <form className="shop-pay" onSubmit={pay}>
            <h4 ref={checkout} tabIndex={-1}>{t.pay}: {t.items[buying]}</h4>
            {message?.kind === 'done' ? null : (
              <>
                <fieldset className="choice"><legend>{t.plan}</legend>
                  <div className="segments">{[1, 3, 6].map((n) => <label key={n}><input type="radio" name="shop-times" checked={times === n} disabled={busy} onChange={() => setTimes(n)} /><span>{t.times(n)}</span></label>)}</div>
                </fieldset>
                <p className="shop-parts">{t.each(money(parts.first), money(parts.rest), times)}</p>
                <label className="switch"><input type="checkbox" role="switch" checked={declines} disabled={busy} onChange={(event) => setDeclines(event.target.checked)} /><span>{t.bank}</span></label>
              </>
            )}
            <p role={message?.kind === 'error' ? 'alert' : 'status'} className="shop-message" data-kind={message?.kind}>{message?.body}</p>
            <div className="shop-actions">{message?.kind === 'done' ? null : <button className="button" disabled={busy || !total}>{busy ? t.busy : t.submit(money(total))}</button>}<button type="button" className="text-button" onClick={close} disabled={busy}>{t.close}</button></div>
          </form>
        )}
      </section>
    </div>
  );
}
