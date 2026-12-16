export function HeroSketch() {
  return (
    <svg
      viewBox="0 0 140 64"
      className="hero-sketch"
      fill="none"
      stroke="#1A1A1A"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* 손으로 쓱 한 번에 그린 소리 파형 */}
      <path d="M18 38 C24 38, 27 29, 32 29 C37 29, 39 46, 45 46 C51 46, 54 16, 61 16 C68 16, 70 50, 77 50 C84 50, 87 24, 93 24 C99 24, 101 38, 107 38" />
      {/* 끝에 살짝 떠 있는 작은 음표 하나 */}
      <path d="M119 30 L121 15 C124 14, 127 14, 129 16" strokeWidth="1.7" />
      <path d="M114 31 C113 29, 115 27, 118 28 C120 29, 120 32, 117 33 C115 33, 114 32, 114 31 Z" fill="#1A1A1A" />
    </svg>
  );
}

export function RecordCircleSketch({ recording }: { recording: boolean }) {
  return (
    <svg
      viewBox="0 0 112 112"
      className="icon-sketch"
      fill="none"
      stroke="#1A1A1A"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* 손으로 그린 동그라미 테두리 (살짝 비대칭의 유기적인 선) */}
      <path d="M57 9 C84 8, 103 28, 102 56 C101 84, 82 104, 54 103 C26 102, 9 82, 10 54 C11 27, 30 10, 59 10" />
      {recording ? (
        /* 손으로 그린 정지 네모 */
        <path
          d="M44 43 C52 42, 60 42, 69 44 C70 52, 69 60, 68 69 C60 70, 52 69, 43 68 C42 60, 43 51, 44 43 Z"
          fill="#1A1A1A"
        />
      ) : (
        /* 손으로 쓱 칠한 녹음 점 */
        <path
          d="M56 42 C64 41, 70 48, 69 56 C68 64, 62 70, 54 69 C46 68, 42 62, 43 54 C44 46, 49 42, 56 42 Z"
          fill="#1A1A1A"
        />
      )}
    </svg>
  );
}

export function PlayCircleSketch({ playing }: { playing: boolean }) {
  return (
    <svg
      viewBox="0 0 112 112"
      className="icon-sketch"
      fill="none"
      stroke="#1A1A1A"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* 손으로 그린 동그라미 테두리 */}
      <path d="M55 9 C83 9, 103 29, 102 57 C101 85, 81 103, 53 102 C25 101, 9 81, 10 53 C11 26, 30 9, 57 10" />
      {playing ? (
        /* 손으로 그린 일시정지 막대 두 개 */
        <>
          <path d="M46 41 C45 51, 46 61, 45 71" strokeWidth="3.2" />
          <path d="M66 41 C67 51, 66 62, 67 71" strokeWidth="3.2" />
        </>
      ) : (
        /* 손으로 그린 재생 삼각형 */
        <path d="M46 39 C54 45, 63 50, 72 56 C63 62, 54 67, 46 73 C45 61, 45 50, 46 39 Z" />
      )}
    </svg>
  );
}

export function MiniRecIcon() {
  return (
    <svg viewBox="0 0 24 24" className="mini-icon" fill="none" stroke="#1A1A1A" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M12 4 C17 4, 20 7.5, 20 12 C20 16.8, 16.5 20, 12 20 C7.2 20, 4 16.5, 4 12 C4 7.5, 7.5 4, 12 4 Z" />
      <circle cx="12" cy="12" r="3.2" fill="#1A1A1A" stroke="none" />
    </svg>
  );
}

export function MiniPlayIcon() {
  return (
    <svg viewBox="0 0 24 24" className="mini-icon" fill="none" stroke="#1A1A1A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4 C17 4, 20 7.5, 20 12 C20 16.8, 16.5 20, 12 20 C7.2 20, 4 16.5, 4 12 C4 7.5, 7.5 4, 12 4 Z" />
      <path d="M10 8.8 L15.5 12 L10 15.2 Z" fill="#1A1A1A" />
    </svg>
  );
}

export function SquiggleLine() {
  return (
    <svg viewBox="0 0 220 10" className="squiggle-line" fill="none" stroke="#1A1A1A" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M2 6 C38 2, 74 9, 110 5 C146 1, 182 8, 218 5" />
    </svg>
  );
}

export function BrandFooter() {
  return (
    <footer className="brand-footer">
      <span className="brand-mark">SOMDELEINE</span>
      <svg
        viewBox="0 0 110 10"
        className="brand-line"
        fill="none"
        stroke="#1A1A1A"
        strokeWidth="1.2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M4 6 C32 3, 76 3, 106 6" />
      </svg>
    </footer>
  );
}
