import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { choose: 'Choose how to pay', plans: { month: 'By the month', year: 'By the year' }, each: { month: 'every month', year: 'every year' }, twelve: (n: string) => `${n} in 12 months`, save: (n: string) => `You keep ${n}`, card: 'Test card', name: 'Your business', pay: (n: string) => `Pay ${n}`, busy: 'Paying', done: { month: 'Contrata Plus is active. It renews in one month.', year: 'Contrata Plus is active. It renews in one year.' }, again: 'Change the plan' },
  es: { choose: 'Elige cómo pagar', plans: { month: 'Por mes', year: 'Por año' }, each: { month: 'cada mes', year: 'cada año' }, twelve: (n: string) => `${n} en 12 meses`, save: (n: string) => `Te quedas con ${n}`, card: 'Tarjeta de prueba', name: 'Tu negocio', pay: (n: string) => `Pagar ${n}`, busy: 'Pagando', done: { month: 'Contrata Plus está activo. Se renueva en un mes.', year: 'Contrata Plus está activo. Se renueva en un año.' }, again: 'Cambiar el plan' },
};
const PRICE = { month: 900, year: 9000 };
const pesos = (value: number) => `RD$${value.toLocaleString('en-US')}`;

export default function Plans({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [plan, setPlan] = useState<'month' | 'year'>('year');
  const [state, setState] = useState<'choosing' | 'paying' | 'paid'>('choosing');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function pay() {
    if (state === 'paid') return setState('choosing');
    setState('paying');
    timer.current = setTimeout(() => setState('paid'), 900);
  }
  return (
    <div className="plans" data-solid>
      <fieldset disabled={state !== 'choosing'}><legend>{t.choose}</legend>
        {(['month', 'year'] as const).map((id) => (
          <label key={id}><input type="radio" name="plan" checked={plan === id} onChange={() => setPlan(id)} />
            <span><b>{t.plans[id]}</b><strong>{pesos(PRICE[id])}</strong><i>{t.each[id]}</i><small>{id === 'year' ? t.save(pesos(PRICE.month * 12 - PRICE.year)) : t.twelve(pesos(PRICE.month * 12))}</small></span>
          </label>
        ))}
      </fieldset>
      <div className="plans-pay">
        <div className="plans-card" aria-hidden="true"><b>Contrata Plus</b><span>•••• •••• •••• 4242</span><i>{t.name}</i><i>{t.card}</i></div>
        <button type="button" className="button" disabled={state === 'paying'} onClick={pay}>{state === 'paying' ? t.busy : state === 'paid' ? t.again : t.pay(pesos(PRICE[plan]))}</button>
        <p role="status">{state === 'paid' ? t.done[plan] : ''}</p>
      </div>
    </div>
  );
}
