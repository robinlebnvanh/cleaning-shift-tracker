# Ca làm · Cleaning Shift & Income Tracker

Ứng dụng PWA tiếng Việt cho cá nhân làm cleaning tại Brisbane: quản lý ca, giờ thực làm và thu nhập AUD. Không cần build, không dùng thư viện giao diện hoặc tài nguyên bên ngoài.

Đồng bộ đề xuất: **một file JSON riêng trên Google Drive**, tự cập nhật sau khi lưu ca và tự tải khi mở app. Xem [hướng dẫn Google Drive JSON](google-drive-json/README.md). Cần kết nối một lần trên mỗi thiết bị; mã website không chứa dữ liệu ca hay khóa riêng.

## Chức năng

- Thêm, sửa, xóa ca; ngày, giờ, phút nghỉ, địa chỉ, đơn giá và ghi chú.
- Ca qua đêm có lựa chọn rõ ràng “Kết thúc vào ngày hôm sau”; ca tối đa 24 giờ và được tính vào ngày bắt đầu.
- Tính giờ chính xác theo phút; thành tiền làm tròn hai chữ số thập phân ở từng ca.
- Lọc tuần bắt đầu thứ Hai, tháng hiện tại hoặc tất cả; thống kê theo Australia/Brisbane, độc lập múi giờ của máy.
- Thu nhập dự kiến, tổng giờ, dự phòng thuế tùy chỉnh (25% mặc định), quy đổi thu nhập năm.
- CSV UTF-8 có BOM cho Excel; xuất theo bộ lọc hiện tại, có bảo vệ ô dữ liệu khỏi công thức bảng tính.
- Sao lưu/nhập JSON, không xuất khóa đồng bộ. Nhập bản sao lưu gộp theo ID, không tự xóa các ca khác đang có.
- Ba ca mẫu tại Kelvin Grove, Paddington và Newstead; nhãn mẫu rõ ràng, xóa nhanh; tự bỏ mẫu khi bắt đầu đồng bộ.
- Lưu cục bộ ngay, mở lại và nhập khi ngoại tuyến sau lần tải thành công đầu tiên.
- Đồng bộ Google Drive JSON tùy chọn, tự động khi lưu/mở app, kiểm tra revision từng ca và giữ dấu xóa. Endpoint Google Sheets cũ vẫn tương thích.
- Chặn ghi đè từ biểu mẫu cũ khi một tab khác vừa sửa dữ liệu.

## Chạy trên máy tính

```bash
python3 -m http.server 8765
```

Mở `http://localhost:8765`. Chỉ cần Python để phục vụ file khi phát triển; ứng dụng được host tĩnh, không chạy Python trên server. Mở trực tiếp `index.html` có thể dùng phần lớn giao diện nhưng không thay thế việc phục vụ PWA qua HTTPS/localhost.

## Đưa lên GitHub Pages

1. Tạo repository `cleaning-shift-tracker` trong tài khoản GitHub của bạn và đẩy toàn bộ mã nguồn lên nhánh `main`. Không đưa dữ liệu thật, bản sao lưu hoặc khóa riêng vào Git.
2. Trong repository, mở **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. Workflow `.github/workflows/pages.yml` kiểm tra logic, chỉ đưa HTML, service worker, manifest và icon vào bản web, rồi triển khai.
4. Chạy workflow **Deploy GitHub Pages** bằng **Run workflow**, hoặc đẩy commit mới sau khi cấu hình Pages.
5. Mở URL Pages được hiển thị trong lần triển khai thành công. Các đường dẫn tài nguyên đều tương đối, dùng được dưới `/cleaning-shift-tracker/`.

Nếu đã đăng nhập GitHub CLI và muốn tạo repository public:

```bash
gh repo create cleaning-shift-tracker --public --source=. --remote=origin --push
```

Repository public chỉ chứa mã ứng dụng; dữ liệu ca lưu trong trình duyệt hoặc Sheet cá nhân, không nằm trong repository. Mã website trên GitHub Pages được tải công khai; đây không phải hệ thống đăng nhập nhiều người. Nếu muốn mã private, kiểm tra gói GitHub có hỗ trợ Pages cho private repository trước.

## Cài trên iPhone

Mở URL HTTPS bằng **Safari → Share → Add to Home Screen → Add**. Vào Cài đặt ứng dụng và chờ dòng **Sẵn sàng ngoại tuyến** sau lần tải đầu tiên. Có thể thử bật chế độ máy bay, đóng/mở ứng dụng và thêm một ca thử.

Safari và ứng dụng Home Screen có thể có vùng lưu trữ riêng. Hãy sao lưu JSON trước khi đổi nơi sử dụng, hoặc cấu hình cùng một Sheet ở cả hai nơi. Trình duyệt có thể xóa dữ liệu khi người dùng xóa website data, dùng chế độ riêng tư hoặc hệ thống thu hồi dung lượng; nên sao lưu định kỳ.

## Tùy chọn cũ: kết nối Google Sheets cá nhân

Ứng dụng chạy hoàn toàn cục bộ nếu chưa kết nối. Để đồng bộ hai thiết bị, cần làm một lần trong tài khoản Google của bạn:

1. Tạo Google Sheet mới. Mở **Extensions → Apps Script**.
2. Chép nội dung `google-apps-script/Code.gs` vào file **Code.gs**. Tạo file **Server.gs** và chép nội dung tương ứng.
3. Bật hiển thị manifest trong **Project Settings**; chép `google-apps-script/appsscript.json` vào manifest. Runtime V8 được yêu cầu.
4. Chọn hàm **setup**, bấm **Run**, kiểm tra và cho phép quyền truy cập Google Sheets. Hàm tạo tab `Shifts` và cấu hình Script Properties.
5. Trong **Project Settings → Script Properties**, sao chép giá trị **SYNC_TOKEN**. Khóa này được tạo tự động, không đặt khóa thật trong mã nguồn.
6. **Deploy → New deployment → Web app**: chạy dưới tài khoản của bạn (**Execute as: Me**), cho phép gọi endpoint (**Who has access: Anyone**). Việc truy cập dữ liệu vẫn được kiểm tra bằng khóa ở mỗi GET/POST. Không dùng endpoint không có kiểm tra khóa. Nếu tài khoản Workspace không cho phép Anyone, cần giải pháp xác thực khác; bản này không vượt qua hạn chế của tổ chức.
7. Chép URL kết thúc bằng **/exec** và khóa vào **Cài đặt → Đồng bộ Google Sheets** trong ứng dụng, bấm **Lưu cài đặt** rồi **Đồng bộ**.
8. Trên thiết bị thứ hai, mở cùng URL ứng dụng, cấu hình cùng endpoint/khóa, bấm **Đồng bộ** để tải dữ liệu.

Endpoint dùng GET để tải bản hiện tại và POST `syncAll` với Content-Type `text/plain` để gửi thay đổi. Content Service chuyển hướng sang `script.googleusercontent.com`; trình duyệt cần truy cập được cả hai domain. Cấu hình quyền, CORS, hạn mức Apps Script hoặc chính sách của tài khoản có thể ảnh hưởng kết nối. Bản này có timeout và chỉ báo thành công khi đọc được phản hồi hợp lệ; lỗi mạng không xóa dữ liệu hay đánh dấu đã đồng bộ.

Khóa GET nằm trong query string của yêu cầu Google (không phải URL trang ứng dụng), có thể xuất hiện trong log mạng của Google/thiết bị. Không chia sẻ log có khóa. Khóa này không thay thế đăng nhập OAuth; ai có endpoint và khóa đều có thể đọc/sửa dữ liệu trong Sheet đó. Hãy dùng Sheet riêng cho ứng dụng, giữ khóa trên thiết bị cá nhân và thay `SYNC_TOKEN` trong Script Properties nếu cần thu hồi truy cập.

**Không chỉnh trực tiếp ô trong tab Shifts.** Các cột dễ đọc dùng để đối soát; cột `recordJson` là bản chuẩn được hệ thống dùng để đồng bộ. Không đổi tiêu đề, sửa revision hoặc xóa hàng bằng tay. Dùng ứng dụng để sửa/xóa. Có thể tạo tab khác và tham chiếu dữ liệu Shifts để báo cáo. Không xóa hoặc tái tạo Sheet phía sau cùng endpoint đang dùng nếu chưa sao lưu và cấu hình lại thiết bị.

## Cách đồng bộ và xử lý xung đột

- Dữ liệu được lưu ngay trên máy. Sau khi cấu hình, tự đồng bộ khi lưu/sửa/xóa ca, mở/quay lại app, có mạng trở lại và khoảng mỗi phút khi app đang mở. Có thể tắt tự động trong Cài đặt. App đã đóng hoàn toàn không chạy nền; lần mở sau sẽ gửi các ca còn chờ.
- Mỗi thay đổi giữ revision từ lần đồng bộ trước. Server dùng script lock và kiểm tra cả lô trước khi ghi.
- Nếu cùng ca đã được sửa ở nơi khác, toàn bộ lô chưa ghi. Bạn chọn **Giữ phiên bản trên Sheets** hoặc **Giữ phiên bản trên máy** từng ca, rồi đồng bộ lại.
- Xóa ca đã đồng bộ giữ `deleted: true` và revision. Ca chưa từng lên đám mây có thể xóa hẳn ở local.
- Timeout sau khi server đã nhận có thể tạo xung đột khi thử lại. Chọn phiên bản phù hợp; dữ liệu không bị tự ghi đè.
- Trong lúc đồng bộ, biểu mẫu không ghi thay đổi. Hai tab đồng thời vẫn nên tránh thao tác lưu đúng cùng thời điểm: localStorage không có transaction liên tab tuyệt đối.
- Cấu hình thuế và đơn giá mặc định là theo thiết bị. JSON sao lưu chứa preferences tham khảo; nhập JSON chỉ nhập các ca, giữ cài đặt hiện tại.
- Giới hạn hiện tại: 10.000 bản ghi, bao gồm dấu xóa. Đồng bộ toàn bộ bảng; phù hợp sử dụng cá nhân, không tối ưu cho khối lượng lớn.

## Công thức thống kê

`hours = ((end − start + 1440 nếu qua đêm) − breakMin) / 60`

`amount = round(hours × rate, 2)`; tổng thu nhập là tổng tiền từng ca.

`taxReserve = round(gross × taxRate / 100, 2)`

Thuế là tỷ lệ bạn tự chọn để để riêng, **không phải phép tính thuế thực tế**, không tính GST, deductions, tax residency, Medicare hoặc khoản phải đóng khác.

Ước tính năm = thu nhập các ca trong kỳ đã chọn có ngày không sau hôm nay / số ngày lịch từ đầu kỳ đến hôm nay × 365. Với “Tất cả”, dùng ngày ca đầu tiên đến hôm nay. Ca tương lai vẫn nằm trong tổng thu nhập dự kiến nhưng không đưa vào quy đổi năm. Số ngày ít sẽ cho ước tính dao động lớn. Đây chỉ là phép quy đổi, không phải cam kết thu nhập.

## Cấu trúc mã

```text
index.html                 Giao diện, CSS và logic ứng dụng
sw.js                      Cache ứng dụng để mở ngoại tuyến
manifest.webmanifest       Metadata PWA
icons/                     Icon PNG và Apple touch icon
google-drive-json/        Server đề xuất: một file JSON riêng trên Drive
google-apps-script/        Server Google Sheets cũ, vẫn tương thích
tests/                     Kiểm tra logic và trình duyệt
.github/workflows/pages.yml  Kiểm tra và triển khai Pages
```

Yêu cầu một HTML được giữ cho giao diện/CSS/JavaScript. Các file service worker, manifest và icon được tách riêng để hỗ trợ PWA/ngoại tuyến đúng cách; không có build step.

Schema ca gồm các trường đặc tả `id`, `date`, `start`, `end`, `breakMin`, `address`, `rate`, `hours`, `amount`, `note`, bổ sung `overnight`, `sample`, `rev`, `deleted`. Sheet có cột `recordJson` để giữ đúng kiểu dữ liệu. Dữ liệu local thêm `pending`, settings và generation để theo dõi thay đổi.

## Kiểm tra

```bash
node --test tests/*.test.cjs
# Sau khi đã có Playwright và trình duyệt test (bộ test tự mở server):
node tests/browser.cjs
# Hoặc chỉ định Chromium có sẵn:
# CHROMIUM_PATH=/path/to/chromium node tests/browser.cjs
```

Không cần Node hoặc Playwright để dùng ứng dụng. Kiểm thử đồng bộ trình duyệt dùng transport giả lập và logic server thật. Cần kiểm tra đầu cuối thêm với bản triển khai Apps Script và iPhone thật sau khi bạn kết nối tài khoản; chưa mặc định coi bước đó đã hoàn tất.

## Tham khảo kỹ thuật

- [MDN: Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
- [MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
- [Google Apps Script: Web apps](https://developers.google.com/apps-script/guides/web)
- [Google Apps Script: Content Service](https://developers.google.com/apps-script/guides/content)
- [GitHub Pages: Configure publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Phase 2

Biểu đồ tuần/tháng, chi phí từng ca và lợi nhuận ròng, ca báo giá trọn gói, xác thực Google OAuth và cơ chế lưu trữ lớn hơn nếu cần.
