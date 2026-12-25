import { useEffect, useState } from 'react';
import { request } from '../api/client';
import type { Plan } from '../api/types';
import { cycleLabels, errorMessage, money } from '../lib/format';

const moduleLabels: Record<string, string> = {
  customers: 'Clientes',
  inventory: 'Stock e inventário',
  sales: 'Vendas',
  purchases: 'Compras',
  reports: 'Relatórios',
  fiscal: 'Fiscalidade',
  accounting: 'Contabilidade',
  hr: 'Recursos humanos',
};

function percentageFromBasisPoints(value: number): string {
  return `${(value / 100).toLocaleString('pt-AO')}%`;
}

export function PlanCatalogPage({ refreshKey }: { refreshKey: number }) {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    request<Plan[]>('/plans')
      .then((result) => { if (active) setPlans(result); })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason, 'Não foi possível carregar o catálogo de planos.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey]);

  return (
    <div className="plan-catalog">
      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {loading ? (
        <section className="card"><div className="empty"><span className="spinner" /><p>A carregar planos…</p></div></section>
      ) : plans?.length ? (
        <div className="plan-grid">
          {plans.map((plan) => (
            <section className="card plan-card" key={plan.code}>
              <div className="plan-card__head">
                <div>
                  <span className="eyebrow">{plan.code}</span>
                  <h2>{plan.name}</h2>
                </div>
                {plan.customizable && <span className="pill pill--pending_payment">Personalizável</span>}
              </div>
              <p className="plan-card__description">{plan.description}</p>
              <div className="plan-card__prices">
                {plan.monthly_price_cents !== null && (
                  <div><small>Mensal</small><strong>{money(plan.monthly_price_cents, plan.currency)}</strong></div>
                )}
                {plan.annual_price_cents !== null && (
                  <div><small>Anual</small><strong>{money(plan.annual_price_cents, plan.currency)}</strong></div>
                )}
                {plan.usage_rate_bp !== null && (
                  <div><small>Taxa de utilização</small><strong>{percentageFromBasisPoints(plan.usage_rate_bp)}</strong></div>
                )}
              </div>
              <div className="plan-card__cycles">
                {plan.billing_cycles.map((cycle) => (
                  <span className="pill" key={cycle}>{cycleLabels[cycle] || cycle}</span>
                ))}
              </div>
              <div className="plan-card__modules">
                <h3>Módulos incluídos</h3>
                {plan.customizable ? (
                  <p>Selecionados pela empresa durante a subscrição.</p>
                ) : (
                  <ul>
                    {plan.modules.map((module) => <li key={module}>{moduleLabels[module] || module}</li>)}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="card"><div className="empty"><strong>Nenhum plano disponível</strong></div></section>
      )}
    </div>
  );
}
