'use client';

import type { ReactNode } from 'react';
import { SWRConfig } from 'swr';
import { SessionProvider } from '@/lib/session';
import { AgeGate } from './AgeGate';
import { DepositProvider } from './DepositModal';
import { ToastProvider } from './Toast';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SWRConfig value={{ shouldRetryOnError: false, revalidateOnFocus: false }}>
      <ToastProvider>
        <SessionProvider>
          <DepositProvider>
            {children}
            <AgeGate />
          </DepositProvider>
        </SessionProvider>
      </ToastProvider>
    </SWRConfig>
  );
}
