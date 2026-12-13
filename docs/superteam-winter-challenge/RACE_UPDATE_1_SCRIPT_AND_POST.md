# DocForge Pay-Sol — Race Update #1 Package (Superteam Vietnam Winter Challenge)

- **Builder:** Nguyen Tan Minh (IUH Ho Chi Minh City)
- **Project Name:** DocForge Pay-Sol
- **One-Sentence Pitch:** AI-powered micro-tools & freelancer invoicing hub with Solana Devnet USDC payment verification and instant digital license delivery.
- **Live App:** https://docforge-auto-revenue.vercel.app/solana (Full Devnet Checkout: `/checkout?product=pro-pass&market=SOLANA_DEVNET` | Live MCP Endpoint: `/api/mcp`)
- **Repository:** https://github.com/mtee3979/docforge-auto-revenue
- **Bounty Listing:** https://superteam.fun/earn/listing/build-station-winter-challenge-race-updates (Deadline: `2027-01-19 23:59 UTC+7`)
- **Capital Spent:** `0 VND / 0 Mainnet USDC` (100% Solana Devnet + Circle Devnet USDC Faucet + Free Vercel/GitHub)

---

## 0. Checklist 5 phút chuẩn bị trước khi quay (0 đồng vốn)

1. **Bật chế độ Devnet trên ví Phantom / Solflare:** `Settings -> Developer Settings -> Testnet Mode -> Solana Devnet`.
2. **Nhận Devnet SOL & Devnet USDC miễn phí (0 đồng):**
   - SOL Devnet (phí gas): https://faucet.solana.com/
   - Circle Devnet USDC (`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`): https://faucet.circle.com/
3. **Cấu hình ví nhận (tùy chọn — khuyến nghị để demo ví thật của bạn):**
   - Trong Vercel Project Settings -> Environment Variables, thêm:
     - `NEXT_PUBLIC_SOLANA_RECIPIENT_WALLET` = địa chỉ Public Key ví Devnet của bạn (TUYỆT ĐỐI không dán Private Key!).
     - Sau buổi workshop ngày `15/12/2026` (*Privacy on Solana with Helius*), bạn có thể tạo API key miễn phí tại Helius và thêm biến server-only `SOLANA_RPC_URL=https://devnet.helius-rpc.com/?api-key=...` (không bao giờ lộ key ra trình duyệt).
4. **Mở sẵn 2 cửa sổ gọn đẹp (Zoom 100%, đóng tab thừa):**
   - Tab 1: `https://docforge-auto-revenue.vercel.app/solana`
   - Tab 2 (tùy chọn): Terminal chạy sẵn `npm run audit:solana` để chiếu kết quả PASS thật.
5. **Tham gia workshop tối `15/12/2026` (*Privacy on Solana with Helius*):**
   - Chụp 1 screenshot màn hình tham dự workshop (để giữ bằng chứng Session Participation Bonus 10%) và điền **1 câu takeaway thật** vào ô `[DIEN_TAKEAWAY_WORKSHOP_15_12]` trước khi bấm quay & đăng bài!

---

## 1. Kịch bản quay màn hình Race Update #1 (Tổng thời lượng: ~1 phút 45 giây < 2 phút)

> Mẹo quay: Nói tự nhiên, tốc độ vừa phải, dùng OBS / Loom / Windows Snipping Tool quay màn hình 1080p, xuất file MP4 kèm phụ đề tiếng Anh (dán trực tiếp các dòng `EN Sub:` bên dưới).

### [0:00 – 0:15] Hook & Tổng quan dự án (Clear Communication — 10%)
- **Màn hình hiển thị:** Mở trang `https://docforge-auto-revenue.vercel.app/solana` (thấy rõ badge `DocForge Pay-Sol • Solana Devnet USDC + SPL Memo` và `MCP JSON-RPC 2.0`).
- **Lời đọc (VI):**
  > "Xin chào Superteam Vietnam! Mình là Nguyễn Tấn Minh, sinh viên IUH TP.HCM. Đây là Race Update #1 cho **DocForge Pay-Sol** — bộ công cụ AI và xuất hóa đơn cho freelancer, vừa tích hợp xác thực thanh toán **USDC trên Solana Devnet** và **MCP Server** để tự động cấp License Key mà không tốn 1 đồng vốn mainnet."
- **EN Sub:**
  > "Hi Superteam Vietnam! I'm Nguyen Tan Minh from IUH HCMC. This is Race Update #1 for DocForge Pay-Sol — an AI micro-tools & freelancer invoicing hub extended with live Solana Devnet USDC verification and a Model Context Protocol (MCP) server for instant license delivery at zero mainnet cost."

### [0:15 – 0:50] Bằng chứng chạy thật trên Solana Devnet (Evidence of Progress — 30%)
- **Thao tác màn hình:**
  1. Chỉ vào **Panel 1 (Live Solana Devnet RPC Status)**: thấy **Confirmed Devnet Slot** thật đang chạy (`#532,...`), Circle Devnet USDC Mint `4zMMC9...`, Decimals `6`, và 3 giao dịch Devnet USDC mới nhất.
  2. Bấm **"Create Live Devnet Order"** ở **Panel 2** -> hiện mã đơn `DF...`, mã **Solana Pay QR** sinh trực tiếp trên trình duyệt (không gọi API bên thứ 3), và bấm toggle **Memo Privacy Mode** (`DF...` <-> `DFH:...` — `0 PII On-Chain`).
  3. Bấm **"Test Reject on Order DF..."** ở 1 giao dịch Devnet thật bên Panel 1 -> màn hình gọi RPC thật và hiện đỏ **REJECTED (`INSUFFICIENT_OR_NO_USDC` / `MEMO_MISMATCH`)** với bảng 6 cổng kiểm tra! *(Nếu bạn đã gửi giao dịch Devnet USDC thật bằng Phantom, dán tx signature thật vào và bấm "Verify & Issue Key" để hiện khóa `DFPRO-...` xanh!)*
- **Lời đọc (VI):**
  > "Ở Panel 1, hệ thống gọi trực tiếp Solana Devnet RPC để đọc Slot hiện tại và verify Circle Devnet USDC mint on-chain. Khi tạo đơn hàng, backend tự sinh mã Solana Pay QR cục bộ kèm khóa `reference` Ed25519 và SPL Memo 0-PII. Để chứng minh không hề mock hay duyệt ảo, mình thử nộp một giao dịch Devnet thật khác ví — cả 6 cổng kiểm tra on-chain lập tức chặn đứng vì lệch người nhận và thiếu Memo."
- **EN Sub:**
  > "In Panel 1, we query Solana Devnet RPC live for confirmed slots and Circle's Devnet USDC mint. Creating an order builds a local Solana Pay QR with a deterministic Ed25519 reference key and a zero-PII SPL Memo. To prove zero mocking, submitting an unrelated real Devnet tx is immediately rejected by our 6 on-chain security gates."

### [0:50 – 1:15] Live AI / MCP Server Playground + Bài học kỹ thuật thật (Useful Learning — 30%)
- **Thao tác màn hình:**
  1. Cuộn xuống **Panel 4 (Live AI/MCP Playground `/api/mcp`)**.
  2. Bấm nhanh nút `2. tools/list (7 tools)` -> hiện 7 tool MCP chuẩn JSON-RPC 2.0 (`2025-03-26`).
  3. Bấm nút `4. create_solana_checkout_order` hoặc `6. clean_csv_owasp` -> hiện JSON trả về trực tiếp từ `/api/mcp`.
  4. Chuyển nhanh 5 giây sang terminal đã chạy `npm run audit:solana` (thấy toàn bộ test security PASS).
- **Lời đọc (VI):**
  > "Mình cũng mở sẵn cổng MCP JSON-RPC 2.0 tại `/api/mcp` để Claude Desktop hay AI Agent tự tạo đơn Devnet, kiểm tra giao dịch và gọi công cụ chấm CV / làm sạch CSV chống OWASP Injection. Bài học kỹ thuật lớn nhất tuần này: khi soi một giao dịch Devnet USDC thật, mình phát hiện 2 bẫy cực nguy hiểm — thứ nhất là số dư vault vượt quá `Number.MAX_SAFE_INTEGER` của JavaScript nên bắt buộc dùng `BigInt` 6 chữ số thập phân; thứ hai là lỗi tự chuyển giữa 2 ATA cùng chủ sở hữu nên phải cộng gộp **net delta theo owner + mint** thay vì chỉ nhìn 1 tài khoản nhận."
- **EN Sub:**
  > "We also exposed a live JSON-RPC 2.0 MCP server at /api/mcp so AI agents can create Devnet orders, verify payments, and invoke our ATS/OWASP-CSV tools. Biggest engineering lesson: inspecting a real Devnet USDC tx revealed vault balances exceeding JS Number.MAX_SAFE_INTEGER (requiring exact BigInt 6-decimal math) and same-owner multi-ATA wash transfers (requiring aggregated owner+mint net deltas)."

### [1:15 – 1:35] Phản tư trung thực & Kết nối Workshop 15/12 với Helius (Honest Reflection 20% + Session Bonus 10%)
- **Thao tác màn hình:** Trỏ lại vào nút toggle `Hash Tag (DFH:...)` và nhãn `Helius Devnet RPC ready`.
- **Lời đọc (VI):**
  > "Điểm yếu mình nhìn nhận thẳng thắn ở bản MVP này: dù mình đã giữ **0 thông tin cá nhân (0 PII)** trên SPL Memo bằng mã đơn ẩn danh và `DFH` hash tag, địa chỉ ví người mua và ví cửa hàng vẫn liên kết công khai trên sổ cái Devnet. Sau buổi workshop tối 15/12 về **Privacy on Solana with Helius** của Superteam Vietnam (`[DIEN_TAKEAWAY_WORKSHOP_15_12]`), mục tiêu Race Update #2 của mình là gắn Helius Devnet RPC + webhook thời gian thực và bổ sung ký giao dịch trực tiếp 1-click bằng Phantom/Solflare."
- **EN Sub:**
  > "Honest reflection: even with zero PII in SPL Memos via ephemeral IDs and DFH hash tags, payer and merchant wallets remain publicly linkable on-chain. Following the Dec 15 'Privacy on Solana with Helius' workshop ([INSERT_DEC_15_WORKSHOP_TAKEAWAY]), Race Update #2 will wire Helius Devnet RPC/webhooks and 1-click Phantom/Solflare devnet signing."

### [1:35 – 1:45] Kết thúc gọn
- **Màn hình hiển thị:** Hiện rõ URL `docforge-auto-revenue.vercel.app/solana` và GitHub repo.
- **Lời đọc (VI):**
  > "Toàn bộ mã nguồn, bộ test bảo mật và bản demo chạy thật đều đã public. Cảm ơn Superteam Vietnam và hẹn gặp mọi người ở Race Update #2!"
- **EN Sub:**
  > "Live demo, full source code, and automated security tests are public. Thanks Superteam Vietnam — see you in Race Update #2!"

---

## 2. Bài đăng công khai (Public Post Drafts — Copy & Post sau khi upload video)

### Bản A1 — X (Twitter) Free Account Thread (4 tweet, mỗi tweet ≤ 280 ký tự — 0 đồng vốn!)
> Dùng cho tài khoản X miễn phí (giới hạn 280 ký tự/tweet). Đính kèm video Race Update #1 ở Tweet 1/4 rồi bấm "+" để nối 3 tweet tiếp theo.

**Tweet 1/4 (Hook + Live Demo + Video):**
```text
Race Update #1 — DocForge Pay-Sol (Solana Devnet USDC + AI/MCP)

Building for @SuperteamVN Winter Challenge with 0 mainnet capital!
Live Devnet RPC verifier + local Solana Pay QR + 7-tool MCP server.

Demo: https://docforge-auto-revenue.vercel.app/solana
@solana #WinterChallenge #RaceUpdates
```

**Tweet 2/4 (Evidence of Progress — 30%):**
```text
2/ What shipped live:
- 6-gate Devnet USDC verifier (finality, BigInt 6-dec net-delta, 0-PII SPL Memo, freshness, SetAuthority & replay guards)
- RFC-8410 Ed25519 Solana Pay reference auto-polling
- Live MCP JSON-RPC 2.0 (/api/mcp + stdio)
- Full security audit passing
```

**Tweet 3/4 (Useful Technical Learning — 30%):**
```text
3/ Lessons from inspecting real Devnet USDC txs:
- Vault balances exceed JS Number.MAX_SAFE_INTEGER -> 100% BigInt math
- Multi-ATA wash & SetAuthority swaps fool naive checks -> owner+mint net deltas + owner-change block
- Cross-currency webhooks need strict rail guards
```

**Tweet 4/4 (Honest Reflection 20% + Dec 15 Helius Workshop Bonus 10%):**
```text
4/ Reflection after Dec 15 "Privacy on Solana with Helius" ([TAKEAWAY]):
0-PII DFH memos hide buyer info, yet wallet graph stays public. Race Update #2: Helius Devnet RPC/webhooks + 1-click Phantom signing.

Repo: https://github.com/mtee3979/docforge-auto-revenue
```

### Bản A2 — X Premium / Long-Form Single Post (Tiếng Anh ngắn gọn)
```text
Race Update #1 — DocForge Pay-Sol (Solana Devnet USDC + AI/MCP MVP)

Building in public for @SuperteamVN Winter Challenge with 0 mainnet capital!

What shipped live today:
- Live Solana Devnet RPC verifier (6 security gates: finality, meta.err, exact BigInt 6-decimal Circle Devnet USDC net-delta, 0-PII SPL Memo, freshness, SetAuthority owner-swap & atomic signature replay guards)
- Local Solana Pay QR (RFC-3986 URI) + deterministic RFC-8410 Ed25519 reference auto-polling (zero DB migration)
- Live MCP JSON-RPC 2.0 server (/api/mcp + stdio bridge) with 7 tools for AI agents
- Automated security audit suite passing 100% (blocking processed finality, fake mints, self-transfer ATA wash, SetAuthority hijacks, malformed balances & memo substring spoofing)

Key lessons learned from inspecting a real Devnet USDC tx:
Vault token amounts exceed JS Number.MAX_SAFE_INTEGER and same-owner multi-ATA / SetAuthority transfers can fool naive single-account checks -> switched 100% to fail-closed BigInt owner+mint aggregated net deltas with atomic settlement locks.

Honest reflection & next step after the Dec 15 "Privacy on Solana with Helius" workshop ([INSERT 1 REAL TAKEAWAY FROM DEC 15 SESSION]):
Payer-to-merchant wallet graph is still public even with 0-PII hash memos. Next up for Race Update #2: Helius Devnet RPC/webhooks + 1-click browser wallet SPL-USDC+Memo signing.

Live Demo: https://docforge-auto-revenue.vercel.app/solana
Repo: https://github.com/mtee3979/docforge-auto-revenue

@SuperteamVN @solana #WinterChallenge #RaceUpdates
```

### Bản B — Facebook / LinkedIn (Tiếng Việt + English summary cho cộng đồng VN)
```text
[Race Update #1] DocForge Pay-Sol — Tích hợp thanh toán Solana Devnet USDC + AI/MCP Server (0 đồng vốn mainnet)

Chào cộng đồng @SuperteamVN! Mình vừa hoàn thành chặng 1 của dự án DocForge Pay-Sol (nâng cấp từ bộ công cụ AI & hóa đơn freelancer cho sinh viên/freelancer):

1) Tiến độ chạy thật (Evidence of Progress):
- Trang điều khiển & kiểm định trực tiếp Solana Devnet RPC: https://docforge-auto-revenue.vercel.app/solana
- Quy trình tạo đơn Solana Devnet USDC + mã Solana Pay QR sinh trực tiếp trên trình duyệt (0 tracking bên thứ 3) + tự động cấp License Key chuẩn HMAC-SHA256 khi vượt qua đủ 6 cổng xác thực on-chain.
- Tích hợp cổng Model Context Protocol (MCP JSON-RPC 2.0) tại /api/mcp và stdio bridge để AI Agent (Claude Desktop / Cursor) tự tạo đơn, kiểm tra giao dịch Devnet và chạy công cụ chấm CV ATS / làm sạch CSV chống OWASP Injection.
- Bộ kiểm thử tự động `npm run audit:solana` phủ các kịch bản tấn công on-chain thật.

2) Bài học kỹ thuật thực tế (Useful Learning):
Khi soi một giao dịch Devnet USDC thật trên Solana RPC, mình phát hiện 2 bẫy thực chiến:
- Số dư tài khoản vault USDC vượt quá `Number.MAX_SAFE_INTEGER` của JavaScript -> bắt buộc xử lý toàn bộ số lượng token bằng `BigInt` 6 chữ số thập phân (micro-USDC).
- Giao dịch tự chuyển giữa 2 Associated Token Account (ATA) cùng 1 owner có thể qua mặt bộ kiểm tra đơn giản -> phải tính tổng net delta gom theo cặp `(owner, mint)`.
- Dẫn xuất khóa `reference` Solana Pay chuẩn Ed25519 (RFC 8410) từ mã đơn giúp auto-polling mà không cần sửa schema DB đang chạy.

3) Phản tư trung thực & Kế hoạch sau Workshop 15/12 (Honest Reflection + Workshop):
Dù đã giữ 0 thông tin cá nhân (0 PII) trên SPL Memo với chế độ hash tag `DFH:...`, đồ thị giao dịch giữa ví người mua và ví cửa hàng vẫn công khai trên chuỗi. Sau buổi workshop tối 15/12 "Privacy on Solana with Helius" ([ĐIỀN 1 BÀI HỌC THẬT TỪ WORKSHOP 15/12]), chặng Race Update #2 mình sẽ nối Helius Devnet RPC/webhook và bổ sung nút ký gửi USDC+Memo 1-click qua Phantom/Solflare Devnet.

Demo chạy thật: https://docforge-auto-revenue.vercel.app/solana
Mã nguồn công khai: https://github.com/mtee3979/docforge-auto-revenue

@SuperteamVN @solana #WinterChallenge #RaceUpdates
```
