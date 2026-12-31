# Quản trị tồn kho xe

Web: https://thacoautobacninh.github.io/tonkho/ (cần tài khoản)

- `index.html`, `core.js`, `app.js`: giao diện.
- `supabase/schema.sql`: bảng `tk_*`, phân quyền và các hàm trình duyệt được gọi.
- `supabase/functions/tk-sync`: đọc Google Sheets theo lịch, chỉ đọc.
- `supabase/functions/tk-users`: đăng ký, tạo và quản lý tài khoản.

Không đưa số liệu, link Google Sheet, khóa bí mật hoặc mã kích hoạt vào kho mã này, vì kho để công khai. Các giá trị đó nằm trong bảng `tk_cfg` trên Supabase.

| Cấp | Xem | Làm |
|---|---|---|
| Admin | Tất cả | Mọi thao tác, quản lý mọi tài khoản |
| TP/PP | Xe tồn mọi showroom theo thương hiệu; tên khách, hợp đồng, đối chiếu trong showroom mình | Giữ xe ở mọi showroom, duyệt nhân sự bán hàng của mình, xuất Excel |
| Nhân sự bán hàng | Xe tồn mọi showroom theo thương hiệu, không có tên khách | Giữ và bỏ giữ xe của mình tại showroom mình |
