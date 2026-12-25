import { useCallback, useEffect, useState } from 'react';
import { request } from '../api/client';
import type { Notification, Page } from '../api/types';
import { dateTime, errorMessage } from '../lib/format';

const PER_PAGE = 20;

export function NotificationsPage({ refreshKey }: { refreshKey: number }) {
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [result, setResult] = useState<Page<Notification> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({
        page: String(page),
        per_page: String(PER_PAGE),
        unread_only: String(unreadOnly),
      });
      setResult(await request<Page<Notification>>(`/notifications?${query.toString()}`));
    } catch (reason) {
      setError(errorMessage(reason, 'Não foi possível carregar as notificações.'));
    } finally {
      setLoading(false);
    }
  }, [page, unreadOnly]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  async function markRead(notification: Notification) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request<Notification>(`/notifications/${notification.id}/read`, { method: 'POST' });
      setNotice('Notificação marcada como lida.');
      await load();
    } catch (reason) {
      setError(errorMessage(reason, 'Não foi possível atualizar a notificação.'));
    } finally {
      setBusy(false);
    }
  }

  async function markAllRead() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request<{ updated: number }>('/notifications/read-all', { method: 'POST' });
      setNotice('Notificações não lidas marcadas como lidas.');
      await load();
    } catch (reason) {
      setError(errorMessage(reason, 'Não foi possível atualizar as notificações.'));
    } finally {
      setBusy(false);
    }
  }

  const pages = result ? Math.max(1, Math.ceil(result.total / PER_PAGE)) : 1;

  return (
    <section className="card">
      <div className="card__head">
        <div>
          <h2>Notificações da plataforma</h2>
          <p>Alertas e atualizações enviados à sua conta.</p>
        </div>
        <button
          className="btn btn--small"
          type="button"
          disabled={busy || !result?.total}
          onClick={() => void markAllRead()}
        >
          Marcar todas como lidas
        </button>
      </div>

      <label className="notification-filter">
        <input
          type="checkbox"
          checked={unreadOnly}
          onChange={(event) => { setUnreadOnly(event.target.checked); setPage(1); }}
        />
        Mostrar apenas não lidas
      </label>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {notice && <div className="notice notice--success" role="status">{notice}</div>}

      {loading && !result ? (
        <div className="empty"><span className="spinner" /><p>A carregar notificações…</p></div>
      ) : result?.items.length ? (
        <>
          <div className="notification-list" aria-live="polite">
            {result.items.map((item) => (
              <article className={item.read_at ? 'notification-item' : 'notification-item notification-item--unread'} key={item.id}>
                <div className="notification-item__head">
                  <div>
                    <strong>{item.title}</strong>
                    <small>{dateTime(item.created_at)}</small>
                  </div>
                  {!item.read_at && (
                    <button className="btn btn--small" type="button" disabled={busy} onClick={() => void markRead(item)}>
                      Marcar como lida
                    </button>
                  )}
                </div>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
          <div className="pager">
            <span>Página {page} de {pages} · {result.total} notificações</span>
            <span className="pager__actions">
              <button className="btn btn--small" type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>
                Anterior
              </button>
              <button className="btn btn--small" type="button" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)}>
                Seguinte
              </button>
            </span>
          </div>
        </>
      ) : (
        <div className="empty">
          <strong>{unreadOnly ? 'Nenhuma notificação por ler' : 'Ainda não há notificações'}</strong>
          <p>As atualizações enviadas à sua conta aparecerão aqui.</p>
        </div>
      )}
    </section>
  );
}
