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

> Mặc định ứng dụng chạy ở **chế độ cục bộ (LocalStorage)**: toàn bộ dữ liệu
> (tài khoản, bài hát, bài học, tiến độ, bài nộp, góp ý, kết quả kiểm tra…) được
> chuẩn hóa theo `db.json`, nạp sẵn dữ liệu mẫu và lưu trong `localStorage`
> (`melodedu-db-v1`), nên chỉ tồn tại trên máy/trình duyệt đang dùng. Có thể
> chuyển sang Mock API REST (JSON Server / MockAPI) — xem mục
> [Dữ liệu & Mock API](#dữ-liệu--mock-api-người-1). Mật khẩu được băm PBKDF2-SHA256
> qua Web Crypto trước khi lưu.

## Tài khoản demo

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị viên | `admin@melodedu.vn` | `admin123` |
| Giáo viên | `giaovien@melodedu.vn` | `giaovien123` |
| Học sinh (đã có tiến độ mẫu, Lớp A) | `hocsinh@melodedu.vn` | `hocsinh123` |
| Học sinh | Đăng ký mới (vai trò học sinh) | tự đặt |

## Cấu trúc thư mục

```
.
├── index.html              # chuyển hướng tới pages/index.html
├── db.json                 # schema chuẩn hóa + dữ liệu mẫu (JSON Server / MockAPI)
├── pages/                  # 17 màn hình HTML ngữ nghĩa (mỗi màn một tệp)
├── css/
│   ├── style.css           # design system + thành phần + trạng thái UI
│   └── responsive.css      # toàn bộ @media queries + prefers-reduced-motion
├── js/
│   ├── api.js              # lớp Mock API (CRUD, lọc/tìm kiếm, phân trang, lỗi)
│   ├── app.js              # định tuyến theo trang, render, ràng buộc sự kiện
│   └── modules/            # quiz.js, visualization.js, ai.js (dùng chung MelodEduAPI)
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
| `admin-class-management.html` | Quản lý lớp học và Giáo viên | Quản trị viên |

### Khu quản trị (`admin-*`)

Ba màn hình dùng chung khung `#admin-app` (thống kê, 3 tab điều hướng, `#access-denied` khi thiếu quyền `admin`):

- **Người dùng & lớp** (`admin-user-management.html`): tạo tài khoản bằng form có nhãn ẩn, kiểm tra tên/email/mật khẩu (≥6 ký tự)/email trùng, băm PBKDF2-SHA256 với salt, trạng thái "Đang xử lý…"; đổi vai trò, xếp lớp, xóa tài khoản (chặn tự xóa và chặn hạ quyền/xóa admin cuối cùng; dọn bài nộp liên quan).
- **Danh mục thư viện** (`admin-catalog-config.html`): thêm/xóa thể loại nhạc, cấp độ, lớp học; từ chối xóa giá trị đang được tài khoản hoặc bài hát tham chiếu; dùng `<dialog>` xác nhận thay vì `confirm()`.
- **Lớp & phân công** (`admin-class-management.html`): tạo/đổi tên/xóa lớp (đồng bộ `content.catalog.classes`, `user.className` và `content.catalog.classTeachers`), gán giáo viên chủ nhiệm, xem sĩ số và danh sách học sinh theo `<details>`, gán/bỏ lớp cho học sinh chưa xếp lớp.

## Dữ liệu & Mock API (Người 1)

### Schema chuẩn hóa (`db.json`)

`db.json` là nguồn dữ liệu mẫu chuẩn, dùng trực tiếp cho JSON Server / MockAPI. Cấu trúc:

| Khóa | Kiểu | Nội dung |
| --- | --- | --- |
| `meta` | object | `schemaVersion: 1`, danh sách collection/singleton |
| `users` | array | 3 tài khoản mẫu (admin, giáo viên, học sinh `Lớp A`); mật khẩu chỉ lưu `salt` + `hash` PBKDF2-SHA256 (60.000 vòng) |
| `catalog` | object (singleton) | `genres`, `levels`, `classes`, `classTeachers` |
| `songs` | array | 3 bài hát mẫu (nốt, hợp âm, lời, BPM, thể loại, cấp độ, `archived`) |
| `listening` | array | 2 bài luyện nghe mẫu |
| `lessons` | array | Bài giảng do giáo viên soạn (khởi tạo rỗng) |
| `progress` | array | Tiến độ theo `id` = `userId` (có sẵn bản ghi của `usr-student-01`) |
| `submissions` | array | Bài nộp luyện hát (1 bản ghi `pending` mẫu để chấm thử) |
| `suggestions` | array | Góp ý thư viện (1 bản ghi `pending` mẫu) |
| `flashcards` | array | 10 thẻ lật cho module Visualization |
| `quizQuestions` | array | 10 câu hỏi cho module Quiz |
| `quizResults` | array | Lịch sử kết quả kiểm tra (khởi tạo rỗng) |
| `aiItems` | array | Học liệu do trợ lý AI tạo (khởi tạo rỗng) |

Dữ liệu mẫu được nhúng kèm trong `js/api.js` (`EMBEDDED_SEED`, đồng bộ từ `db.json`)
nên site chạy được ngay cả khi mở trực tiếp bằng `file://` hoặc khi chưa có server.
Khi sửa `db.json`, cần cập nhật lại khối `EMBEDDED_SEED` tương ứng trong `js/api.js`.

### Hai chế độ hoạt động

1. **Cục bộ (mặc định, không cần server)** — toàn bộ dữ liệu là một bản sao `db.json`
   lưu trong `localStorage` khóa `melodedu-db-v1`. Lần đầu chạy sẽ tự di trú dữ liệu cũ
   (`melodedu-users-v1`, `melodedu-content-v1`, `am-thanh-progress-v1`,
   `melodedu-ai-items-v1`) sang schema mới, gộp với dữ liệu mẫu. Phiên đăng nhập luôn
   lưu cục bộ ở `melodedu-session-v1`.
2. **Mock API REST (JSON Server / MockAPI)** — bật bằng một trong các cách:

   ```bash
   npx json-server@0.17.4 --watch db.json --port 3001
   # rồi mở:
   # http://localhost:3000/pages/index.html?api=http://localhost:3001
   ```

   - `?api=http://localhost:3001` — lưu vào `localStorage['melodedu-api-url']` để các
     trang sau tự dùng tiếp; `?api=local` hoặc `?api=off` để quay về chế độ cục bộ.
   - Hoặc đặt `window.MELODEDU_API_URL = 'http://localhost:3001'` trước khi nạp `api.js`.
   - Khi khởi động ở chế độ remote, API nạp dữ liệu từ server, đồng thời lưu bản sao cục bộ.
     Nếu server không kết nối được, ứng dụng tự chuyển sang dữ liệu dự phòng trên thiết bị
     và hiển thị banner `.state-error` (`#api-status-banner`), không có lỗi đỏ trong Console.
   - Nếu một lệnh ghi thất bại giữa chừng, thay đổi vẫn được giữ trên thiết bị, phát sự kiện
     `melodedu:api-error` (app hiện toast + banner dự phòng) và tiếp tục hoạt động.

### Hợp đồng API — `window.MelodEduAPI` (bí danh `window.API`)

Mọi trang (`pages/*.html`) nạp `../js/api.js` trước `../js/app.js` và các module.

- **Khởi tạo**: `init()` / `ensureReady()` → `Promise<status>` (idempotent, an toàn khi gọi lặp).
- **Đọc đồng bộ từ cache** (sau khi init):
  - `getAll(name)`, `getById(name, id)`, `getProgress(userId)`, `getSession()`, `status()`,
    `getSingleton('catalog')`, `getContent()` (bài hát, bài nghe, bài giảng, bài nộp, góp ý,
    danh mục, lớp học), `exportData()`, `normalizeText(text)` (bỏ dấu tiếng Việt).
- **Ghi bất đồng bộ** (đều trả `Promise`, ném `ApiError` khi lỗi):
  - `create(name, data)`, `update(name, id, patch)`, `remove(name, id)`, `upsert(name, record)`
  - `replaceCollection(name, items)`, `saveSingleton('catalog', value)`, `saveWorkspace(workspace)`
  - `saveProgress(userId, data)` (tự chuẩn hóa trường, tách biệt tiến độ theo người dùng),
    `setSession(session)`, `clearSession()`, `resetDemoData()`
- **Truy vấn / lọc / tìm kiếm / phân trang**: `query(name, options)` (và `queryAsync`):

  ```js
  await MelodEduAPI.ensureReady();
  const res = MelodEduAPI.query('songs', {
    q: 'anh sao',                          // tìm không dấu, nhiều từ khóa
    searchFields: ['title', 'artist'],
    filters: { archived: false, genre: 'Thiếu nhi', level: 'Cơ bản' },
    sort: 'title', order: 'asc',
    page: 1, pageSize: 5                   // pageSize: 'all' hoặc 0 để lấy tất cả
  });
  // res = { items, total, page, pageSize, totalPages, hasPrev, hasNext, from, to }
  ```

  `filters` hỗ trợ so khớp bằng, mảng giá trị, boolean (ví dụ `archived: false`) hoặc hàm lọc.
- **Tiện ích cho các module** (Người 2): `getQuizQuestions()`, `getFlashcards()`,
  `getAiItems()`, `saveAiItem(item)`, `deleteAiItem(id)`, `saveQuizResult(payload)`
  (`saveQuizResult` tự gắn `userId` theo phiên hiện tại hoặc `guest`).
- **Lỗi & trạng thái**: `ApiError` có `code` (`NETWORK`, `TIMEOUT`, `HTTP`, `NOT_FOUND`,
  `CONFLICT`, `VALIDATION`, `UNKNOWN_COLLECTION`, `STORAGE_UNAVAILABLE`…), kèm sự kiện
  `melodedu:api-error` / `melodedu:api-ready`. Không dùng `console.error`.

### Kiểm thử nhanh trên trình duyệt

Mở DevTools Console, chạy `await MelodEduAPI.resetDemoData()` để đưa dữ liệu về mặc định,
sau đó thử lần lượt: đăng nhập/đăng ký → góp ý ở trang khách →
giáo viên chấm bài / duyệt góp ý / thêm bài hát → học sinh tìm kiếm & lọc thư viện,
làm quiz → quản trị viên tạo/sửa/xóa người dùng, danh mục, lớp học. Mọi thay đổi được
lưu vào `melodedu-db-v1` (chế độ cục bộ) hoặc đồng bộ lên JSON Server (chế độ remote).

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

### Luồng cho nhánh Người 1 (Dữ liệu, Mock API & Core CRUD)

```bash
# 1. Tách nhánh từ dev mới nhất
git checkout dev
git pull origin dev
git checkout -b feature/data-mock-api-core-crud

# 2. Trước khi mở PR: hút dev mới nhất vào nhánh để không xung đột
git fetch origin
git merge origin/dev

# 3. Kiểm tra phạm vi thay đổi
git status
git diff --stat origin/dev...HEAD
# Chỉ gồm: db.json, js/api.js, js/app.js, pages/*.html (thẻ <script src="../js/api.js">), README.md
# Không đụng: index.html (gốc), js/main.js, css/**, js/modules/**

# 4. Commit theo Conventional Commits
git add db.json js/api.js
git commit -m "feat: add normalized db schema and seed data for mock API"
git add js/app.js pages
git commit -m "feat: wire pages to MelodEduAPI for CRUD, search and progress"
git add README.md
git commit -m "docs: document data schema, mock API modes and demo accounts"

# 5. Đẩy nhánh và mở PR về dev
git push -u origin feature/data-mock-api-core-crud
# Mở PR: base = dev, compare = feature/data-mock-api-core-crud
```

Trước khi gửi review: xác nhận PR hiển thị **"No conflicts with base branch"**,
tab **Files changed** chỉ có các tệp trong phạm vi trên, và mở DevTools Console trên
nhánh của PR để thao tác thử các luồng chính mà không có lỗi đỏ.
