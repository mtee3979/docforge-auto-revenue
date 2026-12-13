# DocForge AI — Hệ thống Tự động hóa Kiếm tiền 3-trong-1 (VN + Quốc tế)

Hệ thống đầy đủ **3 Cỗ máy** chạy **24/7 trên Cloud với chi phí 0 đồng** (tắt máy tính cá nhân vẫn tự vận hành):

1. **Cỗ máy 1 — Trạm 4 Công cụ Web thực chiến & Cửa hàng Sản phẩm số (VN + EN):**
   - Chấm điểm CV chuẩn ATS theo JD (`/`)
   - Làm sạch dữ liệu Excel / CSV chuẩn UTF-8 BOM tiếng Việt (`/`)
   - Tạo đề trắc nghiệm & xuất Flashcard Anki từ ghi chú (`/`)
   - Tạo Báo giá / Hóa đơn PDF gắn mã VietQR (`/`)
   - Cửa hàng Sản phẩm số tự giao file sau khi kích hoạt License Key (`/store`)
2. **Cỗ máy 2 — Bộ máy tự kéo khách hợp pháp 24/7 trên GitHub Actions (`.github/workflows/autonomous-growth.yml`):**
   - Quét xu hướng công khai (`automation/market_radar.mjs`)
   - Tự viết & xuất bản bài hướng dẫn SEO song ngữ Việt/Anh (`automation/seo_generator.mjs`) -> tự cập nhật `/blog`, `/sitemap.xml`, `/feed.xml` -> tự đẩy lên Vercel để Google lập chỉ mục
   - Tự đăng bài qua **API chính thức** (`automation/social_distributor.mjs`): Telegram Channel, Dev.to, Facebook Page, Discord (tuyệt đối không spam nick cá nhân)
   - **Lead Radar có duyệt 1-click (`automation/lead_radar.mjs`):** Quét câu hỏi công khai từ RSS -> soạn sẵn câu trả lời hữu ích đẩy vào `/dashboard` để bạn duyệt
3. **Cỗ máy 3 — AI Sales 24/7 + Thanh toán tự động (VietQR cá nhân & Gumroad/PayPal) + Live P&L Dashboard (`/dashboard`):**
   - **Việt Nam:** Tạo mã **VietQR động** trỏ về **tài khoản ngân hàng cá nhân của bạn** + Webhook `/api/webhooks/casso` hỗ trợ đồng thời **Casso**, **SePay**, và **PayOS** -> tự xác nhận chuyển khoản trong 3–10 giây -> tự cấp **License Key HMAC-SHA256** (`DFPRO-...`).
   - **Quốc tế:** Webhook `/api/webhooks/gumroad` (rút tiền an toàn về **PayPal cá nhân VN** hoặc ngân hàng VN) + dự phòng `/api/webhooks/paypal`.
   - **Live P&L Dashboard (`/dashboard`):** Theo dõi thời gian thực Doanh thu (VNĐ + USD), Chi phí, Lợi nhuận ròng, Phễu chuyển đổi, Nhật ký Bot, Hàng đợi Warm Leads, nút **Test Webhook PAID** (demo trực tiếp cho thầy) và **Xuất báo cáo CSV**.

---

## Hướng dẫn triển khai chạy thật 24/7 trên Cloud (0 đồng, ~10 phút)

### Bước 1: Đưa mã nguồn lên GitHub
```bash
git init
git add .
git commit -m "feat: DocForge AI 3-in-1 autonomous revenue system"
git branch -M main
git remote add origin https://github.com/<USERNAME>/docforge-auto-revenue.git
git push -u origin main
```

### Bước 2: Deploy lên Vercel (miễn phí 0 đồng)
1. Vào https://vercel.com -> đăng nhập bằng GitHub -> **Add New Project** -> chọn repo `docforge-auto-revenue`.
2. Thêm các biến môi trường trong `.env.example` vào **Settings -> Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL`: link `.vercel.app` của bạn (ví dụ `https://docforge-ai.vercel.app`)
   - `APP_SECRET`: chuỗi bí mật ngẫu nhiên 32 ký tự
   - `ADMIN_PASSWORD`: mật khẩu đăng nhập `/dashboard`
   - `GEMINI_API_KEY`: lấy miễn phí tại https://aistudio.google.com
   - `NEXT_PUBLIC_VIETQR_BANK_ID`, `NEXT_PUBLIC_VIETQR_ACCOUNT_NO`, `NEXT_PUBLIC_VIETQR_ACCOUNT_NAME`: thông tin ngân hàng cá nhân VN của bạn
   - `CASSO_WEBHOOK_SECRET`: chuỗi bí mật đặt trùng với Casso / SePay / PayOS
3. Bấm **Deploy** -> Website chạy 24/7!

### Bước 3: Nối thanh toán tự động (VN + Quốc tế)
- **Việt Nam (Casso / SePay / PayOS):**
  - Vào phần **Webhook** trên Casso (hoặc SePay/PayOS), dán URL:
    `https://<domain-cua-ban>.vercel.app/api/webhooks/casso`
  - Nhập `secure-token` trùng với `CASSO_WEBHOOK_SECRET`.
- **Quốc tế (Gumroad -> rút về PayPal cá nhân VN):**
  - Tạo sản phẩm miễn phí trên https://gumroad.com (liên kết PayPal cá nhân VN trong mục Payouts).
  - Vào **Settings -> Advanced -> Ping URL**, dán:
    `https://<domain-cua-ban>.vercel.app/api/webhooks/gumroad?token=<GUMROAD_WEBHOOK_TOKEN>`
  - Dán link sản phẩm Gumroad vào `NEXT_PUBLIC_GUMROAD_PRO_URL` và `NEXT_PUBLIC_GUMROAD_BUNDLE_URL`.

### Bước 4: Bật Database lưu vĩnh viễn trên Cloud (Supabase miễn phí)
1. Tạo project miễn phí tại https://supabase.com.
2. Vào **SQL Editor**, dán toàn bộ file `supabase/schema.sql` và bấm **Run**.
3. Copy `Project URL` và `service_role key` đưa vào biến `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` trên Vercel.

### Bước 5: Kích hoạt Cỗ máy 2 chạy tự động 24/7 trên GitHub Actions
1. Vào GitHub Repo -> **Settings -> Secrets and variables -> Actions**.
2. Thêm các Secrets: `NEXT_PUBLIC_SITE_URL`, `GEMINI_API_KEY` (và tùy chọn `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `DEVTO_API_KEY`, `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN`, `DISCORD_WEBHOOK_URL`).
3. Vào tab **Actions -> DocForge 24/7 Autonomous Growth Engine -> Run workflow** để chạy thử ngay lập tức. Từ đó về sau, hệ thống tự chạy 2 lần/ngày vào **08:00 và 20:00 giờ Việt Nam** kể cả khi bạn tắt máy tính!

---

## Chạy thử trên máy cá nhân (Local Dev)
```bash
npm install
npm run dev
# Mở http://localhost:3000 (Trang chủ 4 công cụ)
# Mở http://localhost:3000/checkout (Thanh toán VietQR & Global)
# Mở http://localhost:3000/dashboard (Mật khẩu mặc định: admin123)
# Chạy thử Cỗ máy 2:
npm run bot:all
```
