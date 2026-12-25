import { useEffect, useState } from 'react';
import { request } from '../api/client';
import type { NotificationPreferences } from '../api/types';
import { errorMessage } from '../lib/format';

export function NotificationPreferencesPage({ refreshKey }: { refreshKey: number }) {
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    request<NotificationPreferences>('/notifications/preferences')
      .then((value) => { if (active) setPreferences(value); })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason, 'Não foi possível carregar as preferências.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey]);

  async function save() {
    if (!preferences) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await request<NotificationPreferences>('/notifications/preferences', {
        method: 'PUT',
        body: preferences,
      });
      setPreferences(saved);
      setNotice('Preferências atualizadas.');
    } catch (reason) {
      setError(errorMessage(reason, 'Não foi possível guardar as preferências.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <div className="card__head">
        <div>
          <h2>Preferências de notificações</h2>
          <p>Escolha se quer receber notificações da conta por email.</p>
        </div>
      </div>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {notice && <div className="notice notice--success" role="status">{notice}</div>}

      {loading ? (
        <div className="empty"><span className="spinner" /><p>A carregar preferências…</p></div>
      ) : preferences ? (
        <div className="preference-row">
          <label>
            <input
              type="checkbox"
              checked={preferences.notify_email}
              disabled={busy}
              onChange={(event) => setPreferences({ notify_email: event.target.checked })}
            />
            <span>
              <strong>Notificações por email</strong>
              <small>Enviar atualizações da conta para o email associado ao perfil.</small>
            </span>
          </label>
          <button className="btn btn--primary" type="button" disabled={busy} onClick={() => void save()}>
            {busy ? 'A guardar…' : 'Guardar preferências'}
          </button>
        </div>
      ) : (
        <div className="empty">
          <strong>Preferências indisponíveis</strong>
          <p>Tente atualizar o console.</p>
        </div>
      )}
    </section>
  );
}
