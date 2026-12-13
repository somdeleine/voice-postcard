import { Suspense } from 'react';
import Recorder from './Recorder';

export const metadata = { title: '목소리 남기기 — 목소리 엽서' };

export default function RecordPage() {
  return (
    <main className="shell">
      <Suspense>
        <Recorder />
      </Suspense>
    </main>
  );
}
