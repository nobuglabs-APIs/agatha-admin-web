import { useState, type FormEvent } from 'react';
import { request } from '../api/client';
import { errorMessage } from '../lib/format';

export function PasswordChangePage({ onChanged }: { onChanged: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('A confirmação não corresponde à nova palavra-passe.');
      return;
    }

    setBusy(true);
    try {
      await request<void>('/auth/change-password', {
        method: 'POST',
        body: { current_password: currentPassword, new_password: newPassword },
      });
      onChanged();
    } catch (reason) {
      setError(errorMessage(reason, 'Não foi possível alterar a palavra-passe.'));
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <div className="card__head">
        <div>
          <h2>Alterar palavra-passe</h2>
          <p>Por segurança, todas as sessões serão encerradas depois da alteração.</p>
        </div>
      </div>
      {error && <div className="notice notice--error" role="alert">{error}</div>}
      <form className="password-form" onSubmit={(event) => void submit(event)}>
        <label className="fact">
          <small>Palavra-passe atual</small>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        </label>
        <label className="fact">
          <small>Nova palavra-passe</small>
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
        </label>
        <label className="fact">
          <small>Confirmar nova palavra-passe</small>
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </label>
        <p className="password-form__hint">Use entre 10 e 128 caracteres.</p>
        <button className="btn btn--primary" type="submit" disabled={busy}>
          {busy ? 'A alterar…' : 'Alterar palavra-passe'}
        </button>
      </form>
    </section>
  );
}
