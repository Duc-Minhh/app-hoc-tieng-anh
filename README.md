# English Master – Học Tiếng Anh
### Ứng dụng Web Học Tiếng Anh Hoàn Chỉnh & Sẵn Sàng Chia Sẻ Online

---

## 1. Giới thiệu

**English Master – Học Tiếng Anh** là nền tảng web học tiếng Anh hiện đại (đồng bộ phong cách với `app-hoc-tieng-han`), hỗ trợ đầy đủ phiên âm IPA, phát âm tiếng Anh bằng Web Speech API, lặp lại ngắt quãng SRS (SM-2), luyện dịch Việt → Anh có chấm điểm bằng Gemini AI, nhập/xuất Excel, tra cứu từ điển nội bộ và **chia sẻ trực tuyến qua link/QR cho nhiều người cùng học chung 1 kho dữ liệu**.

---

## 2. Công nghệ sử dụng

- **Frontend & Full-stack Framework:** Next.js 14 (App Router) + TypeScript
- **Styling & UI:** Tailwind CSS, Lucide React Icons, Canvas Confetti
- **Phát âm Tiếng Anh (TTS):** Web Speech API (`SpeechSynthesis` – `en-US` / `en-GB`)
- **AI Sinh đề & Chấm dịch:** Google Gemini API (`@google/genai` – `gemini-3.5-flash-lite`)
- **Biểu đồ & Thống kê:** Recharts
- **Xử lý File Excel / CSV:** SheetJS (`xlsx`)
- **Cơ sở dữ liệu & ORM:** Prisma ORM
  - Mặc định sẵn sàng deploy: **PostgreSQL** (Neon / Supabase) cho Vercel.
  - Có sẵn bản dự phòng **SQLite** tại `prisma/schema.sqlite.prisma` nếu muốn chạy offline trên máy.

---

## 3. Hướng dẫn Đưa lên Mạng (Vercel + PostgreSQL miễn phí)

### Bước 1: Tạo Database PostgreSQL miễn phí (chọn Neon hoặc Supabase)
- **Cách A — Neon (nhanh nhất):** Truy cập [neon.tech](https://neon.tech) → Tạo Project mới (chọn region Singapore `ap-southeast-1`) → Copy **Connection string** (dạng `postgresql://...?sslmode=require`).
- **Cách B — Supabase:** Truy cập [supabase.com](https://supabase.com) → Tạo Project mới (region Singapore) → Vào **Connect → Session Pooler** → Copy chuỗi `postgresql://...`.

### Bước 2: Đẩy mã nguồn lên GitHub
Tạo một repository mới trên GitHub (ví dụ `app-hoc-tieng-anh`), sau đó chạy tại thư mục dự án:
```powershell
git remote add origin https://github.com/<ten-github-cua-ban>/app-hoc-tieng-anh.git
git branch -M main
git push -u origin main
```

### Bước 3: Deploy lên Vercel
1. Truy cập [vercel.com](https://vercel.com) → **Add New Project** → Chọn repo `app-hoc-tieng-anh`.
2. Trong mục **Environment Variables**, thêm biến:
   - `DATABASE_URL` = chuỗi PostgreSQL bạn vừa copy ở Bước 1.
   - *(Tùy chọn)* `GEMINI_API_KEY` = API key từ Google AI Studio (nếu muốn bật sẵn tính năng AI cho mọi người dùng mà không cần nhập trong Cài đặt).
3. Nhấn **Deploy**. Vercel sẽ tự động chạy `npm run vercel-build` (`prisma generate && prisma db push && next build`) để tạo toàn bộ bảng database và xuất bản ứng dụng!

### Bước 4: Nạp dữ liệu mẫu & Chia sẻ cho mọi người
1. Mở link `.vercel.app` vừa deploy → Vào mục **Cài đặt & Sao lưu** → Bấm nút **Nạp dữ liệu mẫu** (tạo sẵn 8 chủ đề, giáo trình mẫu, 16 từ vựng IPA và 6 cấu trúc ngữ pháp).
2. Bấm nút **Chia sẻ / Mobile** ở góc trên phải để lấy **mã QR hoặc copy đường link** gửi cho bạn bè/người khác dùng ngay trên điện thoại hoặc máy tính!

---

## 4. Chạy trên máy tính cá nhân (Local)

- **Nếu dùng chung database PostgreSQL cloud:** dán chuỗi `DATABASE_URL` vào file `.env`, rồi chạy:
  ```powershell
  npm install
  npx prisma db push
  npm run dev
  ```
- **Nếu muốn chạy offline bằng SQLite:** sao chép `prisma/schema.sqlite.prisma` đè lên `prisma/schema.prisma`, sửa `DATABASE_URL="file:./dev.db"` trong `.env`, rồi chạy `npx prisma db push`, `npm run seed` và `npm run dev`.
