import { Suspense } from 'react';
import Listener from './Listener';

export const metadata = { title: '목소리 듣기 — 목소리 엽서' };

export default function ListenPage() {
  return (
    <main className="shell">
      <Suspense>
        <Listener />
      </Suspense>
    </main>
  );
}
