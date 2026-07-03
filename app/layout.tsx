import type { Metadata } from "next";
import { Trirong } from "next/font/google";
import "./globals.css";

// Self-hosted at build time by next/font — the woff2 files are fetched once
// during `next build` and bundled locally; no runtime request to Google
// Fonts ever happens, so this doesn't touch the zero-storage/network
// invariant. Used only for the afterglow consolation line.
const trirong = Trirong({
  subsets: ["thai", "latin"],
  weight: ["300", "400"],
  style: ["italic"],
  variable: "--font-trirong",
  display: "swap",
});

export const metadata: Metadata = {
  title: "สารภาพกับความว่างเปล่า",
  description:
    "พิมพ์สิ่งที่อยากปล่อยไป แล้วปล่อยมันจริงๆ ต่อหน้าต่อตา ไม่มีการบันทึก ไม่มีการส่งข้อมูลไปที่ไหนเลย",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={trirong.variable}>
      <head>
        <script
          defer
          src="https://umami-host-peerapongsms-projects.vercel.app/script.js"
          data-website-id="3f09453d-0b39-443e-8845-5e65611cc58a"
        />
      </head>
      <body>
        <div className="night-sky" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
