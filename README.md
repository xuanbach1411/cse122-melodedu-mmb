# MelodEdu — Học, luyện hát và cảm nhận âm nhạc

Ứng dụng web hỗ trợ học thanh nhạc và âm nhạc: từ kiến thức nền tảng, luyện hát
chấm điểm bằng micro, bài kiểm tra kiến thức, luyện tai nghe, đến làm quen nhạc cụ
(piano, trống). Có vai trò **khách / học sinh / giáo viên / quản trị viên** với các
khu vực quản lý riêng.

- Demo trực tuyến: https://am-thanh-qlioj2djknv.qoder.website
- Mã nguồn: https://github.com/xuanbach1411/cse122-melodedu

## Chạy cục bộ

Đây là site tĩnh, không cần bước build. Mở trực tiếp `pages/index.html` trong trình
duyệt, hoặc phục vụ thư mục gốc bằng một static server bất kỳ, ví dụ:

```bash
npx serve .
# rồi mở http://localhost:3000/pages/index.html
```

`index.html` ở gốc tự chuyển hướng tới `pages/index.html`.

> Dữ liệu (tài khoản, tiến độ, bài nộp…) lưu trong `localStorage` của trình duyệt,
> nên chỉ tồn tại trên máy/trình duyệt đang dùng. Mật khẩu được băm PBKDF2-SHA256
> qua Web Crypto trước khi lưu.

## Tài khoản demo

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị viên | `admin@melodedu.vn` | `admin123` |
| Giáo viên | `giaovien@melodedu.vn` | `giaovien123` |
| Học sinh | Đăng ký mới (vai trò học sinh) | tự đặt |

## Cấu trúc thư mục

```
.
├── index.html              # chuyển hướng tới pages/index.html
├── pages/                  # 16 màn hình HTML ngữ nghĩa (mỗi màn một tệp)
├── css/
│   ├── style.css           # design system + thành phần + trạng thái UI
│   └── responsive.css      # toàn bộ @media queries + prefers-reduced-motion
├── js/
│   └── app.js              # định tuyến theo trang, render, ràng buộc sự kiện
└── dist/                   # bản đóng gói để publish (gitignore)
```

Mỗi trang dùng chung một khung (sidebar, topbar, footer, mobile-nav, dialog, toast)
và đánh dấu trang hiện tại bằng `<body data-page="...">`. `app.js` đọc khóa này để
render đúng nội dung; điều hướng giữa các màn là liên kết `<a>` thật, tham số xuyên
trang truyền qua query string (ví dụ `?lesson=2`).

### Danh sách màn hình (`pages/`)

| Tệp | Màn hình | Quyền tối thiểu |
| --- | --- | --- |
| `index.html` | Trang chủ / lộ trình học | Khách |
| `visitor-music-feedback.html` | Góp ý bài hát (khách) | Khách |
| `student-learning.html` | Bài học nhạc lý | Học sinh |
| `student-practice.html` | Luyện hát chấm điểm micro | Học sinh |
| `student-instruments.html` | Piano / trống / nhịp | Học sinh |
| `student-quiz.html` | Kiểm tra kiến thức | Học sinh |
| `student-song-library.html` | Thư viện bài hát karaoke | Học sinh |
| `student-ear-training.html` | Luyện tai nghe | Học sinh |
| `teacher-dashboard.html` | Bảng điều khiển giáo viên | Giáo viên |
| `teacher-song-library.html` | Quản lý thư viện bài hát | Giáo viên |
| `teacher-listening.html` | Quản lý bài tập nghe | Giáo viên |
| `teacher-listening-grading.html` | Chấm bài nộp | Giáo viên |
| `teacher-lessons.html` | Soạn bài giảng | Giáo viên |
| `teacher-class-analysis.html` | Phân tích lớp học | Giáo viên |
| `admin-user-management.html` | Quản lý người dùng / lớp | Quản trị viên |
| `admin-catalog-config.html` | Cấu hình danh mục | Quản trị viên |

## Design system & responsive

- Token màu/khoảng cách khai báo bằng CSS custom properties (`--studio-*`, `--site-*`)
  trong `css/style.css`; hình học động (thanh tiến độ, kim tuner, vòng điểm…) đặt qua
  biến CSS (`--w`, `--x`, `--o`, `--deg`) thay vì CSS inline.
- **Không dùng CSS inline** (`style=`) trong HTML/JS; mọi tạo kiểu nằm trong hai tệp CSS.
- `css/responsive.css` gom toàn bộ breakpoint (sidebar, lưới, bảng, dialog…) và tôn
  trọng `prefers-reduced-motion`.

## Các trạng thái UI

| Trạng thái | Thể hiện |
| --- | --- |
| **Đang tải** | `.state-loading` (spinner) giữ chỗ trong vùng render động; nhãn nút "Đang xử lý…" + vô hiệu hóa khi đăng nhập/đăng ký |
| **Rỗng** | `.teacher-empty` / thông báo "Chưa có…" khi danh sách trống hoặc lọc không khớp |
| **Thành công** | Toast xác nhận; `.status-badge` (`pending`/`approved`/`rejected`/`cancelled`/`archived`) |
| **Lỗi** | `.state-error` (banner chặn localStorage, bảng "Bị từ chối" khi thiếu quyền); báo lỗi xác thực ngay trong dialog |

Trang yêu cầu quyền có sẵn khối `#access-denied` ẩn, hiện khi vai trò không đủ và
kèm nút đăng nhập.

## Quy trình Git

- Nhánh chính: `main` (ổn định) và `dev` (tích hợp).
- Mỗi tính năng/sửa lỗi làm trên nhánh `feature/...` (hoặc `fix/...`) tách từ `dev`,
  rồi mở Pull Request về `dev`.
- Commit theo **Conventional Commits**: `feat:`, `fix:`, `style:`, `refactor:`,
  `docs:`… — mô tả rõ thay đổi, không đặt tên chung chung.

Ví dụ luồng cho Mốc 2:

```bash
git checkout dev
git checkout -b feature/milestone2-pages-design-system
# ... thay đổi ...
git commit -m "style: split stylesheet into style.css and responsive.css"
git commit -m "refactor: convert SPA to semantic multi-page screens"
git push -u origin feature/milestone2-pages-design-system
# mở PR về dev, review rồi merge
```