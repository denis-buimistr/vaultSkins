'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Button, Modal } from './ui';

/** Shown to signed-in users who have not confirmed they are 18+. Games and deposits are blocked server-side until then. */
export function AgeGate() {
  const t = useTranslations('age');
  const { me, refresh, logout } = useSession();
  const [busy, setBusy] = useState(false);
  if (!me || me.ageConfirmed) return null;
  return (
    <Modal open onClose={() => undefined} title={t('title')}>
      <p className="text-sm leading-relaxed text-ink-200">{t('text')}</p>
      <div className="mt-5 flex gap-2">
        <Button
          className="flex-1"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            await api('/me/settings', { method: 'PATCH', body: { confirmAge: true } });
            await refresh();
            setBusy(false);
          }}
        >
          {t('confirm')}
        </Button>
        <Button variant="secondary" onClick={() => logout()}>
          {t('leave')}
        </Button>
      </div>
    </Modal>
  );
}
