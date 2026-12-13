import Recorder from './Recorder';

export const metadata = { title: '목소리 남기기 — 목소리' };

export default function RecordPage() {
  return (
    <main className="shell">
      <Recorder />
    </main>
  );
}
