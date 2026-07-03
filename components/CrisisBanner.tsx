"use client";

// Slides up when the local keyword detector fires. Prominent but never
// blocks release — the user can dismiss it and keep going, or call 1323.
interface CrisisBannerProps {
  visible: boolean;
  onDismiss: () => void;
}

export default function CrisisBanner({ visible, onDismiss }: CrisisBannerProps) {
  if (!visible) return null;

  return (
    <div className="crisis-banner" role="status" aria-live="polite">
      <h2>ถ้าเรื่องนี้หนักเกินไป</h2>
      <p>โทร 1323 ฟรี 24 ชม. คุยกับคนที่รับฟังได้จริงๆ ไม่ต้องรอให้แย่กว่านี้</p>
      <div className="crisis-banner-actions">
        <button
          type="button"
          className="btn btn-crisis"
          onClick={() => {
            window.location.href = "tel:1323";
          }}
        >
          โทร 1323
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDismiss}>
          ปิด
        </button>
      </div>
    </div>
  );
}
