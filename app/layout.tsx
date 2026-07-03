import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "สารภาพกับความว่างเปล่า",
  description:
    "พิมพ์สิ่งที่อยากปล่อยไป แล้วปล่อยมันจริงๆ ต่อหน้าต่อตา ไม่มีการบันทึก ไม่มีการส่งข้อมูลไปที่ไหนเลย",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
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
