# Quản lý công việc giáo viên bộ môn

Web app tất cả trong một cho giáo viên bộ môn, viết bằng **Vite + React + TypeScript**.
App chạy hoàn toàn ở phía client, **không cần backend, không cần biến môi trường**, dữ liệu lưu
bằng `localStorage` trên trình duyệt của người dùng.

## Tính năng

1. **Tổng quan**: lịch dạy hôm nay dạng timeline, số liệu lớp / học sinh / tiết, việc sắp đến hạn và quá hạn.
2. **Lịch dạy**: bảng theo Thứ 2 – Thứ 7, buổi sáng / chiều, tiết, lớp; thêm / xóa tiết dạy.
3. **Lớp học**: tạo lớp, thêm học sinh từng em hoặc dán cả danh sách, điểm danh theo ngày với
   4 trạng thái (Có mặt, Vắng có phép, Vắng không phép, Đi muộn) và tổng kết số buổi vắng.
4. **Sổ điểm**: theo lớp và học kỳ, điểm thường xuyên hệ số 1, giữa kỳ hệ số 2, cuối kỳ hệ số 3;
   tự tính điểm trung bình và xếp loại tham khảo (Giỏi / Khá / Trung bình / Yếu).
   - **Nhập điểm hàng loạt**: nhập cả một cột điểm cho cả lớp trong một bảng rồi lưu một lần;
     dán một cột điểm từ Excel / Sheets để tự điền xuống; gõ đúng tên cột cũ để nạp điểm lên sửa.
   - **Dán nguyên bảng điểm** copy từ Excel / Google Sheets: tự khớp học sinh theo họ tên
     (kể cả không dấu) hoặc mã, tự nhận cột GK / CK qua hàng tiêu đề, hiểu điểm viết dấu phẩy
     (6,5 → 6.5), báo rõ tên nào không khớp, bỏ qua điểm trống; xem trước rồi mới áp dụng.
   - **Xuất bảng điểm**: bảng tổng hợp theo lớp cho Học kỳ 1, Học kỳ 2 hoặc Cả năm
     (ĐTB năm = (HK1 + 2×HK2) / 3) với các cột TX động, GK, CK, ĐTB và xếp loại, kèm thống kê
     học lực cả lớp; xuất file CSV (định dạng Excel tiếng Việt), file Excel .xls, hoặc sao chép
     để dán thẳng vào Google Sheets.
5. **Kiểm tra**: tạo bài kiểm tra theo lớp với học kỳ, loại điểm TX / GK / CK, ngày, thời lượng,
   thang điểm và trạng thái (Sắp diễn ra / Đã kiểm tra / Đã chấm). Bài kiểm tra tự nối với cột
   điểm cùng tên trong Sổ điểm để hiện số điểm đã nhập và điểm trung bình của cột. Giao bài tập
   về nhà với nội dung, hạn nộp, gắn với bài học trong Giáo án, và bảng theo dõi nộp bài theo
   từng học sinh (Đã nộp / Nộp muộn / Chưa đạt / Chưa nộp, điểm, ngày nộp, ghi chú) kèm thanh
   tiến độ nộp bài của cả lớp.
6. **Thống kê**: thống kê theo lớp cho HK1, HK2 hoặc cả năm — ĐTB lớp, cao nhất / thấp nhất,
   tỉ lệ đạt, biểu đồ cột xếp loại học lực và phổ điểm, chuyên cần, số bài kiểm tra, tỉ lệ nộp
   bài tập, học sinh dẫn đầu và học sinh cần quan tâm. Báo cáo tổng kết cuối kỳ theo từng học
   sinh (ĐTB HK1 / HK2 / cả năm, xếp loại, số buổi vắng, bài tập đã nộp) với nhận xét tổng hợp
   tự sinh từ số liệu thật; xuất được CSV, Excel .xls hoặc sao chép để dán vào Google Sheets.
   Tổng quan cũng hiện thêm bài kiểm tra sắp tới và bài tập đang giao.
7. **Giáo án**: trạng thái Chưa soạn → Đang soạn → Đã soạn → Đã dạy. Mỗi bài dạy đính
   kèm được nhiều tệp (PDF, Word, PowerPoint, Excel, ảnh… tối đa 15 MB/tệp) qua nút
   “Tải tệp lên” trên thẻ bài dạy; tệp lưu trong trình duyệt cùng dữ liệu app (localStorage,
   thường tối đa khoảng 5 MB cho cả app) nên hãy ưu tiên tệp nhỏ. PDF và ảnh xem trực tiếp
   trong app, các định dạng khác tải xuống để mở. Xóa bài dạy cũng xóa luôn các tệp đính kèm.
8. **Công việc**: loại việc, hạn, mức ưu tiên, đánh dấu hoàn thành, lọc quá hạn.
9. **Phòng máy** (phụ trách phòng Tin học): tổng quan phòng, sơ đồ máy tính (thêm lẻ hoặc hàng loạt
   Máy 01–40, đổi tình trạng nhanh, báo hỏng), phiếu sửa chữa (tự đồng bộ tình trạng máy),
   lịch đặt phòng (tự chặn trùng lịch cùng phòng/ngày/buổi/tiết), thiết bị & phần mềm
   (kèm ghi chú bản quyền), kiểm kê cuối kỳ theo phòng. Dữ liệu phòng máy bắt đầu trống.
10. **Mã QR cho từng máy**: mỗi máy có một mã QR duy nhất, tự gán khi tạo máy mới; nút gán hàng
   loạt cho các máy chưa có mã (không ghi đè mã đã có). Mục “Mã QR & Lịch sử” cho phép xem mã QR
   lớn của từng máy, tải ảnh PNG, in lưới nhãn dán cho cả phòng, quét QR bằng camera hoặc nhập
   mã / tên máy để tra cứu. Mở một máy sẽ thấy hồ sơ máy kèm dòng thời gian hoạt động (tạo máy,
   gán QR, đổi trạng thái, báo hỏng / sửa xong, lần quét) và lịch sử sửa chữa + chi phí. Nhật ký
   tự ghi khi đổi trạng thái, báo hỏng, sửa xong, quét QR; giáo viên ghi thêm được hoạt động
   kiểm tra, vệ sinh, cài đặt, sử dụng. Tổng quan và Dashboard hiện số máy đã / chưa có mã QR.
   Mã QR render hoàn toàn offline bằng thư viện `qrcode` (đã có trong `package.json`), không gọi
   API ngoài; quét camera dùng `BarcodeDetector` của trình duyệt (Chrome / Edge trên điện thoại
   và máy tính) và có ô nhập mã thủ công khi không dùng được camera.

## Dữ liệu mẫu có sẵn

Đúng thời khóa biểu đã nhập trong app gốc: **9 lớp môn TIN** (11X7, 11T6, 11X3, 12T7, 12T9,
12T10, 11T8, 12T8, 11X5) và **18 tiết buổi sáng**:

- Thứ 2: Tiết 1 11X7, Tiết 2 12T10, Tiết 3 12T8
- Thứ 3: Tiết 1 11T6, Tiết 2 11X7, Tiết 3 12T7
- Thứ 4: Tiết 1 11X3, Tiết 2 11T8, Tiết 3 11T8, Tiết 4 11X5, Tiết 5 11T6
- Thứ 5: Tiết 1 12T7, Tiết 3 12T8, Tiết 4 11X3, Tiết 5 11X5
- Thứ 6: Tiết 1 12T9, Tiết 2 12T9, Tiết 3 12T10
- Thứ 7: trống

Học sinh, điểm, giáo án và công việc bắt đầu trống, người dùng tự nhập trong app.
Nút **“Đặt lại dữ liệu mẫu”** ở đầu trang sẽ đưa dữ liệu về đúng trạng thái mẫu ban đầu này.

## Chạy ở máy của bạn

Yêu cầu: Node.js 18 trở lên.

```bash
npm install
npm run dev
```

Mở địa chỉ mà terminal in ra (thường là http://localhost:5173).

Build để kiểm tra / deploy:

```bash
npm run build
npm run preview
```

## Đưa code lên GitHub

Chạy trong thư mục dự án (thay `<ten-tai-khoan>` và `<ten-repo>` bằng của bạn;
tạo repo trống trên GitHub trước, không tick thêm README / .gitignore / license):

```bash
git init
git add .
git commit -m "Web app quan ly cong viec giao vien bo mon"
git branch -M main
git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
git push -u origin main
```

Lần sau khi sửa code, chỉ cần:

```bash
git add .
git commit -m "Mo ta thay doi"
git push
```

## Deploy lên Vercel

1. Vào [vercel.com](https://vercel.com), đăng nhập bằng tài khoản GitHub.
2. Nhấn **Add New → Project → Import Git Repository**, chọn repo vừa push.
3. Cài đặt (Vercel thường tự nhận đúng, kiểm tra lại cho chắc):
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm install` (mặc định)
4. Nhấn **Deploy**. Không cần thêm biến môi trường nào.
5. Sau này mỗi lần push code mới lên GitHub, Vercel tự deploy lại.

## Deploy lên Netlify

1. Vào [netlify.com](https://www.netlify.com), đăng nhập bằng tài khoản GitHub.
2. Nhấn **Add new site → Import an existing project**, chọn GitHub rồi chọn repo vừa push.
3. Cài đặt:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Nhấn **Deploy**. Không cần thêm biến môi trường nào.
5. Sau này mỗi lần push code mới lên GitHub, Netlify tự deploy lại.

## Lưu ý

- Dữ liệu nhập trong app chỉ lưu trên trình duyệt / thiết bị đang dùng (`localStorage`).
  Đổi trình duyệt, đổi máy, hoặc xóa dữ liệu web sẽ mất dữ liệu đã nhập.
  Muốn dùng chung nhiều máy thì cần thêm backend / tài khoản — bản này chưa có.
