# Một file JSON dùng chung trên Google Drive

Backend mặc định mới lưu tất cả ca vào **một file riêng `cleaning-shifts.json`**, không cần Google Sheets. File không chứa khóa đồng bộ. File giữ cùng ID sau mỗi lần cập nhật.

## Thiết lập một lần

1. Tạo dự án Apps Script cá nhân mới. Tạo hai file mã: chép `Code.gs` và `Server.gs` trong thư mục này vào dự án. Có thể nối nội dung hai file thành một file mã duy nhất.
2. Bật hiển thị manifest trong Project Settings và chép `appsscript.json` của thư mục này. Manifest bật Advanced Drive v3, dùng `drive.file` để chỉ truy cập file do ứng dụng tạo/mở và quyền gọi Google Drive API qua `UrlFetchApp`. Không dùng scope toàn bộ Drive.
3. Chọn hàm `setup`, bấm Run và xem kỹ yêu cầu quyền Google. Người dùng phải tự xác nhận cấp quyền. Hàm tạo file JSON nếu chưa có và không thay file cũ khi chạy lại.
4. Trong Project Settings → Script Properties có `DATA_FILE_ID`, `CLOUD_ID`, `SYNC_TOKEN`. Giữ khóa riêng, không đưa vào GitHub hay các file sao lưu chia sẻ.
5. Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone. Endpoint truy cập được từ app trên GitHub Pages, nhưng mọi thao tác đọc/ghi đều phải có khóa đúng. Bản thân file Drive vẫn riêng tư. Ai có endpoint và khóa đều có thể đọc/sửa dữ liệu; chỉ cấu hình trên các thiết bị tin cậy.
6. Chép URL `/exec` và `SYNC_TOKEN` vào Cài đặt ứng dụng trên iPhone. Giữ bật “Tự đồng bộ khi lưu ca và mở ứng dụng”. Lưu cài đặt và chờ trạng thái đồng bộ thành công.
7. Cấu hình cùng URL và khóa trên máy tính. App tải các ca từ cùng file JSON. Không cần nhập/xuất file JSON mỗi lần đổi máy.

## Hành vi

- Lưu/sửa/xóa ca vẫn ghi localStorage trước, sau đó tự đồng bộ sau khoảng một giây nếu có mạng và không có biểu mẫu đang mở.
- Mở lại app, quay lại tab hoặc có mạng trở lại sẽ thử đồng bộ. Khi app đang mở, kiểm tra cập nhật khoảng mỗi phút.
- Đóng app hoàn toàn không có tiến trình nền chạy; ca đang chờ sẽ gửi khi bạn mở app lại có mạng.
- Nếu lỗi mạng, app giữ nguyên ca và danh sách chờ, hiển thị chưa đồng bộ và thử lại với khoảng đợi tăng dần.
- Khi hai thiết bị sửa cùng một ca, bạn chọn phiên bản muốn giữ. Ca khác nhau được gộp theo ID. Dấu xóa ngăn thiết bị cũ khôi phục ca đã xóa.
- Server dùng script lock cho toàn bộ thao tác đọc–kiểm tra–ghi cùng một file; dữ liệu cập nhật chỉ được xác nhận sau khi Google Drive trả thành công.
- Khóa được gửi trong POST body. Frontend mới không đưa khóa vào query string hoặc URL chia sẻ.
- Không sửa file JSON bằng tay hoặc dùng nhiều dự án Apps Script cùng ghi file đó; các thay đổi ngoài endpoint có thể phá vỡ kiểm soát phiên bản. Muốn sửa ca, dùng app.
- JSON là dữ liệu, không có mã thực thi. Có thể tải bản sao để nhập lại qua chức năng Nhập JSON khi cần.

## Giới hạn

Tối đa 10.000 bản ghi gồm dấu xóa, giới hạn JSON 12 MB. Đây là đồng bộ cá nhân theo file, không phải cơ sở dữ liệu đa người dùng khối lượng lớn. Dữ liệu thu nhập thật chỉ được gửi sau khi người dùng đã cấu hình endpoint/khóa trên thiết bị của mình.

Chưa coi là kết nối hoàn tất cho đến khi đã cấp quyền Google, triển khai endpoint, cấu hình thiết bị và kiểm tra một ca thực sự được tải từ thiết bị thứ hai.
