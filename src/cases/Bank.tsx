import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import type { Lang } from '../i18n/content';
import Seal from './Seal';

const text = {
  en: { from: 'From', to: 'To', amount: 'Amount', review: 'Review transfer', available: 'available', empty: 'Enter an amount above zero.', over: 'That is more than this account has.', limit: 'Transfers here stop at $5,000.00 a day.', check: 'Check the details', back: 'Change', hold: 'Hold to send', keep: 'Keep holding until it fills.', without: 'Send without holding', sent: 'Sent', left: 'Left in', again: 'New transfer', reference: 'Reference',
    accounts: ['Everyday', 'Savings'], account: 'Account', balance: 'Balance', show: 'Show', all: 'All', in: 'In', out: 'Out', date: 'Date', detail: 'Detail', after: 'Balance after', none: 'No movements of this kind.', today: 'Today', transfer: (name: string) => `Transfer to ${name}`,
    locked: 'Verify it’s you', lockedText: 'The statement opens with a six-digit code. In a bank it would reach your phone; here it is:', use: 'Fill in the code', code: 'Six-digit code', open: 'Open the statement', short: 'The code has six digits.', wrong: (n: number) => (n === 1 ? 'That isn’t the code. 1 try left.' : `That isn’t the code. ${n} tries left.`), renewed: 'Three wrong tries, so that code no longer works. There is a new one above.', statement: 'Statement', closed: 'The statement is locked.' },
  es: { from: 'Desde', to: 'Para', amount: 'Monto', review: 'Revisar transferencia', available: 'disponibles', empty: 'Escribe un monto mayor que cero.', over: 'Esa cuenta no tiene tanto dinero.', limit: 'Aquí el tope diario es de $5,000.00.', check: 'Revisa los datos', back: 'Cambiar', hold: 'Mantén pulsado', keep: 'Sigue pulsando hasta que se llene.', without: 'Enviar sin mantener pulsado', sent: 'Enviado', left: 'Quedan en', again: 'Nueva transferencia', reference: 'Referencia',
    accounts: ['Corriente', 'Ahorros'], account: 'Cuenta', balance: 'Saldo', show: 'Mostrar', all: 'Todo', in: 'Entradas', out: 'Salidas', date: 'Fecha', detail: 'Detalle', after: 'Saldo después', none: 'No hay movimientos de este tipo.', today: 'Hoy', transfer: (name: string) => `Transferencia a ${name}`,
    locked: 'Verifica que eres tú', lockedText: 'El estado de cuenta se abre con un código de seis dígitos. En un banco llegaría a tu teléfono; aquí es este:', use: 'Rellenar el código', code: 'Código de seis dígitos', open: 'Abrir el estado de cuenta', short: 'El código tiene seis dígitos.', wrong: (n: number) => (n === 1 ? 'Ese no es el código. Queda 1 intento.' : `Ese no es el código. Quedan ${n} intentos.`), renewed: 'Tres intentos fallidos: ese código ya no sirve. Arriba tienes uno nuevo.', statement: 'Estado de cuenta', closed: 'El estado de cuenta está cerrado.' },
};
type Copy = (typeof text)['en'];
const payees = ['Marisol Peña', 'Taller Ozama', 'Colegio San Judas'];
const HOLD_MS = 1100;
const LIMIT = 500_000;
const TRIES = 3;

/** Money is integer cents everywhere; only the label turns it into text. */
const money = (cents: number) => `${cents < 0 ? '−' : ''}$${(Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
function toCents(value: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(value.replaceAll(',', '').trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null;
}

interface Movement { id: number; account: number; date: string; detail: string; cents: number; fresh?: boolean }
const opening = [184_250, 920_000];
const history = (lang: Lang): Movement[] =>
  (lang === 'en'
    ? ([[4, 0, 'Mar 14', 'Salary', 125_000], [3, 0, 'Mar 12', 'Electricity bill', -6_480], [2, 1, 'Mar 10', 'Interest', 1_840], [1, 0, 'Mar 8', 'Colegio San Judas', -32_000], [0, 1, 'Mar 1', 'From Everyday', 50_000]] as const)
    : ([[4, 0, '14 mar', 'Salario', 125_000], [3, 0, '12 mar', 'Recibo de luz', -6_480], [2, 1, '10 mar', 'Intereses', 1_840], [1, 0, '8 mar', 'Colegio San Judas', -32_000], [0, 1, '1 mar', 'Desde Corriente', 50_000]] as const)
  ).map(([id, account, date, detail, cents]) => ({ id, account, date, detail, cents }));

function Access({ t, onOpen }: { t: Copy; onOpen: () => void }) {
  const [code, setCode] = useState('471902');
  const [typed, setTyped] = useState('');
  const [tries, setTries] = useState(TRIES);
  const [error, setError] = useState('');

  function check(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (typed.length < 6) return setError(t.short);
    if (typed === code) return onOpen();
    setTyped('');
    if (tries > 1) {
      setTries(tries - 1);
      setError(t.wrong(tries - 1));
    } else {
      setCode(String(100_000 + Math.floor(Math.random() * 900_000)));
      setTries(TRIES);
      setError(t.renewed);
    }
  }
  return (
    <form className="transfer access" onSubmit={check} noValidate>
      <h4>{t.locked}</h4>
      <p>{t.lockedText}</p>
      <p className="access-code"><b>{code.slice(0, 3)} {code.slice(3)}</b><button type="button" className="text-button" onClick={() => { setTyped(code); setError(''); }}>{t.use}</button></p>
      <label className="field">
        <span>{t.code}</span>
        <input className="access-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={typed} aria-invalid={error !== ''} aria-describedby="access-error"
          onChange={(event) => { setTyped(event.target.value.replace(/\D/g, '')); setError(''); }} />
      </label>
      <p id="access-error" className="field-error" role="alert">{error}</p>
      <button className="button">{t.open}</button>
    </form>
  );
}

function Statement({ t, account, onAccount, balances, movements }: { t: Copy; account: number; onAccount: (account: number) => void; balances: number[]; movements: Movement[] }) {
  const [kind, setKind] = useState<'all' | 'in' | 'out'>('all');
  let running = balances[account]!;
  const rows = movements.filter((movement) => movement.account === account).map((movement) => {
    const after = running;
    running -= movement.cents;
    return { ...movement, after };
  }).filter(({ cents }) => kind === 'all' || (kind === 'in') === cents > 0);
  return (
    <section className="statement" aria-label={t.statement}>
      <div className="statement-head">
        <div className="tabs" role="group" aria-label={t.account}>
          {t.accounts.map((name, index) => <button type="button" key={name} aria-pressed={index === account} onClick={() => onAccount(index)}>{name}</button>)}
        </div>
        <p><span>{t.balance}</span><b className="big-amount">{money(balances[account]!)}</b></p>
      </div>
      <div className="filters" role="group" aria-label={t.show}>
        {(['all', 'in', 'out'] as const).map((value) => <button type="button" key={value} aria-pressed={value === kind} onClick={() => setKind(value)}>{t[value]}</button>)}
      </div>
      {rows.length === 0 ? <p>{t.none}</p> : (
        <table>
          <thead><tr><th>{t.date}</th><th>{t.detail}</th><th>{t.amount}</th><th>{t.after}</th></tr></thead>
          <tbody>
            {rows.map(({ id, date, detail, cents, after, fresh }) => (
              <tr key={id} data-fresh={fresh}>
                <td>{date}</td><td><Seal text={`${detail}${Math.abs(cents)}`} />{detail}</td><td data-in={cents > 0}>{money(cents)}</td><td>{money(after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default function Bank({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState(0);
  const [balances, setBalances] = useState(opening);
  const [movements, setMovements] = useState(() => history(lang));
  const page = useRef<HTMLDivElement>(null);

  // The button that opened it is gone, so the keyboard continues from the statement.
  useEffect(() => {
    if (open) page.current?.focus({ preventScroll: true });
  }, [open]);
  function pay(from: number, to: string, cents: number) {
    setBalances((all) => all.map((balance, index) => (index === from ? balance - cents : balance)));
    setMovements((all) => [{ id: all.length, account: from, date: t.today, detail: t.transfer(to), cents: -cents, fresh: true }, ...all]);
    setAccount(from);
  }
  return (
    <div className="bank" data-open={open} data-solid>
      <div className="bank-page" ref={page} tabIndex={-1}>
        {open ? <Statement t={t} account={account} onAccount={setAccount} balances={balances} movements={movements} /> : <p className="bank-closed"><Seal text="Credicomer" /><span>{t.closed}</span></p>}
      </div>
      <div className="bank-page">
        {open ? <Transfer t={t} balances={balances} onPay={pay} /> : <Access t={t} onOpen={() => setOpen(true)} />}
      </div>
    </div>
  );
}

function Transfer({ t, balances, onPay }: { t: Copy; balances: number[]; onPay: (from: number, to: string, cents: number) => void }) {
  const names = t.accounts;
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
  const seal = <Seal text={`${t.transfer(to)}${cents}`} />;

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
    onPay(from, to, cents);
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
        <p className="sealed"><b className="big-amount">{money(cents)}</b>{seal}</p>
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
      <p className="sealed"><b className="big-amount">{money(cents)}</b>{seal}</p>
      <dl>
        <div><dt>{t.to}</dt><dd>{to}</dd></div>
        <div><dt>{t.left} {names[from]}</dt><dd>{money(balances[from]!)}</dd></div>
        <div><dt>{t.reference}</dt><dd>TR-{reference}</dd></div>
      </dl>
      <button type="button" className="button" onClick={() => { setAmount(''); setStep('form'); }}>{t.again}</button>
    </div>
  );
}
