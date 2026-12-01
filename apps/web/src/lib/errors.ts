'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { ApiError } from './api';

/** Maps API error codes to translated messages. */
export function useErrorMessage() {
  const t = useTranslations('errors');
  return useCallback(
    (e: unknown): string => {
      if (e instanceof ApiError) {
        return t.has(e.code) ? t(e.code) : e.message || t('generic');
      }
      return t('generic');
    },
    [t],
  );
}
