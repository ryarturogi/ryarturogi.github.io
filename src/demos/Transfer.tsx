import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { from: 'From', to: 'To', amount: 'Amount', review: 'Review transfer', available: 'available', empty: 'Enter an amount above zero.', over: 'That is more than this account has.', limit: 'Transfers here stop at $5,000.00 a day.', check: 'Check the details', back: 'Change', hold: 'Hold to send', keep: 'Keep holding until it fills.', without: 'Send without holding', sent: 'Sent', left: 'Left in', again: 'New transfer', reference: 'Reference' },
  es: { from: 'Desde', to: 'Para', amount: 'Monto', review: 'Revisar transferencia', available: 'disponibles', empty: 'Escribe un monto mayor que cero.', over: 'Esa cuenta no tiene tanto dinero.', limit: 'Aquí el tope diario es de $5,000.00.', check: 'Revisa los datos', back: 'Cambiar', hold: 'Mantén pulsado', keep: 'Sigue pulsando hasta que se llene.', without: 'Enviar sin mantener pulsado', sent: 'Enviado', left: 'Quedan en', again: 'Nueva transferencia', reference: 'Referencia' },
};
const payees = ['Marisol Peña', 'Taller Ozama', 'Colegio San Judas'];
const HOLD_MS = 1100;
const LIMIT = 500_000;

/** Money is integer cents everywhere; only the label turns it into text. */
const money = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
function toCents(value: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(value.replaceAll(',', '').trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null;
}

export default function Transfer({ lang }: { lang: Lang }) {
  const t = text[lang];
  const names = lang === 'en' ? ['Everyday', 'Savings'] : ['Corriente', 'Ahorros'];
  const [balances, setBalances] = useState([184_250, 920_000]);
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(payees[0]!);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [step, setStep] = useState<'form' | 'review' | 'sent'>('form');
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const [reference, setReference] = useState(4821);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settled = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const cents = toCents(amount) ?? 0;

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (step !== 'form') heading.current?.focus({ preventScroll: true });
  }, [step]);

  function review(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = cents <= 0 ? t.empty : cents > balances[from]! ? t.over : cents > LIMIT ? t.limit : '';
    setError(problem);
    if (problem) return;
    settled.current = false;
    setHint(false);
    setStep('review');
  }
  function send() {
    // The ref flips before React re-renders, so a second trigger finds it closed.
    if (settled.current) return;
    settled.current = true;
    setHolding(false);
    setBalances((all) => all.map((balance, index) => (index === from ? balance - cents : balance)));
    setReference((value) => value + 1);
    setStep('sent');
  }
  function press() {
    if (holding) return;
    setHolding(true);
    timer.current = setTimeout(send, HOLD_MS);
  }
  function letGo() {
    clearTimeout(timer.current);
    if (holding) setHint(true);
    setHolding(false);
  }

  if (step === 'form') {
    return (
      <form className="transfer" onSubmit={review} noValidate>
        <label className="field">
          <span>{t.from}</span>
          <select value={from} onChange={(event) => setFrom(Number(event.target.value))}>
            {names.map((name, index) => <option key={name} value={index}>{name}, {money(balances[index]!)} {t.available}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{t.to}</span>
          <select value={to} onChange={(event) => setTo(event.target.value)}>
            {payees.map((payee) => <option key={payee}>{payee}</option>)}
          </select>
        </label>
        <label className="field amount">
          <span>{t.amount}</span>
          <span className="amount-box"><i aria-hidden="true">$</i>
            <input inputMode="decimal" autoComplete="off" placeholder="0.00" value={amount} aria-invalid={error !== ''} aria-describedby="transfer-error"
              onChange={(event) => { setAmount(event.target.value); setError(''); }} />
          </span>
        </label>
        <p id="transfer-error" className="field-error" role="alert">{error}</p>
        <button className="button">{t.review}</button>
      </form>
    );
  }
  if (step === 'review') {
    return (
      <div className="transfer">
        <h4 ref={heading} tabIndex={-1}>{t.check}</h4>
        <p className="big-amount">{money(cents)}</p>
        <dl><div><dt>{t.from}</dt><dd>{names[from]}</dd></div><div><dt>{t.to}</dt><dd>{to}</dd></div></dl>
        <button type="button" className="button hold" data-holding={holding}
          onPointerDown={press} onPointerUp={letGo} onPointerLeave={letGo} onPointerCancel={letGo}
          onContextMenu={(event) => event.preventDefault()}
          onKeyDown={(event) => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) { event.preventDefault(); press(); } }}
          onKeyUp={letGo} onBlur={letGo}>
          <span>{t.hold}</span>
        </button>
        <p className="field-hint" role="status">{hint ? t.keep : ''}</p>
        <div className="row">
          <button type="button" className="text-button" onClick={() => setStep('form')}>{t.back}</button>
          <button type="button" className="text-button" onClick={send}>{t.without}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="transfer">
      <h4 ref={heading} tabIndex={-1}>{t.sent}</h4>
      <p className="big-amount">{money(cents)}</p>
      <dl>
        <div><dt>{t.to}</dt><dd>{to}</dd></div>
        <div><dt>{t.left} {names[from]}</dt><dd>{money(balances[from]!)}</dd></div>
        <div><dt>{t.reference}</dt><dd>TR-{reference}</dd></div>
      </dl>
      <button type="button" className="button" onClick={() => { setAmount(''); setStep('form'); }}>{t.again}</button>
    </div>
  );
}
