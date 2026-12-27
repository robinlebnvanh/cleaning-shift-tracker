# Kết quả kiểm tra · phiên bản 1

Ngày kiểm tra: 27/12/2026, giờ Brisbane.

Đã chạy thành công:

- 13 kiểm tra tự động với Node: giờ làm, thời gian nghỉ, ca qua đêm, dữ liệu sai, ngày Brisbane, tuần qua năm mới, tháng nhuận, tổng thu nhập/dự phòng/ước tính năm, CSV, nhập sao lưu, revision, xung đột cả lô và dấu ca bị xóa.
- Kiểm tra cú pháp các script và JSON manifest, sự tồn tại của icon, đồng nhất mã tính toán trình duyệt và Apps Script.
- Kiểm tra trên Chromium headless: tạo/sửa/xóa ca, thống kê cập nhật, tải lại giữ dữ liệu, xuất CSV/JSON, nhập JSON, hiển thị ghi chú dưới dạng text, biểu mẫu cũ khi tab khác sửa dữ liệu.
- Bố cục không tràn ngang ở màn hình 390×844; kiểm tra ảnh chụp giao diện ở kích thước điện thoại và desktop.
- Service worker thực: tải trang, chờ worker hoạt động, ngắt mạng, tải lại và thêm ca thành công.
- Đồng bộ trình duyệt dùng transport giả lập kết hợp logic server thật: GET tải dữ liệu, POST cập nhật, không đưa ca mẫu lên Sheet, phát hiện xung đột, chọn giữ bản local và gửi lại, xác nhận dấu xóa.

Chưa được xác minh đầu cuối:

- Google Apps Script triển khai trong tài khoản Google thật, Google Sheets thật, CORS/quyền/hạn mức theo tài khoản.
- Safari trên iPhone thật và quy trình Add to Home Screen. Không có WebKit được cài trong môi trường kiểm tra này.
- GitHub remote, GitHub Actions và địa chỉ Pages hoạt động: chưa có tài khoản GitHub kết nối ở thời điểm đóng gói.

Ứng dụng đã hoàn thiện để triển khai. Các mục cần tài khoản hoặc thiết bị thật ở trên không được coi là đã kiểm tra thành công.
