/**
 * MelodEdu — Tầng dữ liệu & API (Người 1: Data, Mock API & Core CRUD)
 * File: js/api.js
 *
 * Nhiệm vụ:
 *  - Chuẩn hóa schema và seed dữ liệu từ db.json.
 *  - Cung cấp CRUD dùng chung: getAll / getById / create / update / remove / replaceCollection /
 *    saveWorkspace / query (lọc, tìm kiếm không dấu, sắp xếp, phân trang) / trạng thái lỗi.
 *  - Hỗ trợ 2 chế độ:
 *      1) Remote REST (JSON Server / MockAPI tương thích REST) — bật bằng cách đặt
 *         window.MELODEDU_API_URL = 'http://localhost:3001' trước khi nạp api.js,
 *         hoặc localStorage.setItem('melodedu-api-url', 'http://localhost:3001'),
 *         hoặc thêm ?api=http://localhost:3001 trên URL.
 *      2) LocalStorage fallback (mặc định) — luôn hoạt động khi mở tĩnh / file://,
 *         có tự động migrate dữ liệu cũ (melodedu-users-v1, melodedu-content-v1,
 *         am-thanh-progress-v1, melodedu-ai-items-v1).
 *  - Hợp đồng API cho các module khác (Người 2):
 *      getQuizQuestions() -> Promise<QuizQuestion[]>
 *      getFlashcards()    -> Promise<Flashcard[]>
 *      getAiItems()       -> Promise<AiItem[]>
 *      saveAiItem(item)   -> Promise<AiItem>
 *      deleteAiItem(id)   -> Promise<void>
 *      saveQuizResult(p)  -> Promise<QuizResult>
 *
 * Không dùng console.error để giữ DevTools Console sạch; mọi lỗi được trả qua
 * ApiError (code + message) và sự kiện 'melodedu:api-error'.
 */
(function (global) {
  'use strict';

  const API_VERSION = 1;
  const STORE_KEY = 'melodedu-db-v1';
  const CONFIG_KEY = 'melodedu-api-url';
  const REMOTE_TIMEOUT = 4000;
  const LEGACY = {
    users: 'melodedu-users-v1',
    content: 'melodedu-content-v1',
    progress: 'am-thanh-progress-v1',
    session: 'melodedu-session-v1',
    aiItems: 'melodedu-ai-items-v1'
  };
  const COLLECTIONS = ['users', 'songs', 'listening', 'lessons', 'progress', 'quizResults', 'submissions', 'suggestions', 'aiItems', 'flashcards', 'quizQuestions'];
  const WORKSPACE_COLLECTIONS = ['songs', 'listening', 'lessons', 'suggestions', 'submissions'];
  const DEFAULT_CATALOG = {
    genres: ['Thiếu nhi', 'Dân ca', 'Cổ điển', 'Nhạc nhẹ'],
    levels: ['Cơ bản', 'Trung bình', 'Nâng cao'],
    classes: ['Lớp A', 'Lớp B'],
    classTeachers: {}
  };

  // Bản seed nhúng sẵn để file:// hoặc khi không tải được db.json vẫn chạy được.
  // Nội dung được đồng bộ tự động từ db.json (xem ghi chú trong README).
  const EMBEDDED_SEED =   {
    "meta": {
      "app": "MelodEdu",
      "schemaVersion": 1,
      "description": "Cơ sở dữ liệu chuẩn hóa cho MelodEdu. Dùng trực tiếp với JSON Server / MockAPI, hoặc làm dữ liệu seed cho LocalStorage fallback (js/api.js).",
      "updatedAt": "2026-01-01T00:00:00.000Z",
      "collections": [
        "users",
        "songs",
        "listening",
        "lessons",
        "progress",
        "quizResults",
        "submissions",
        "suggestions",
        "aiItems",
        "flashcards",
        "quizQuestions"
      ],
      "singletons": ["catalog"]
    },
    "users": [
      {
        "id": "usr-admin-01",
        "name": "Quản trị viên",
        "email": "admin@melodedu.vn",
        "role": "admin",
        "className": "",
        "salt": "m3l0d3du-adm1n-s4lt-2026-0001",
        "hash": "d86fa239536571684159791af8d7f083848289a2a51d3e54832f856420ad9c3b",
        "createdAt": "2025-09-01T00:00:00.000Z"
      },
      {
        "id": "usr-teacher-01",
        "name": "Giáo viên demo",
        "email": "giaovien@melodedu.vn",
        "role": "teacher",
        "className": "Lớp A",
        "salt": "m3l0d3du-t3ach3r-s4lt-2026-02",
        "hash": "13c812ead1e6bb581c06de5f602446089cbfe7d81986a1493d262c6a309e086e",
        "createdAt": "2025-09-01T00:05:00.000Z"
      },
      {
        "id": "usr-student-01",
        "name": "Học sinh demo",
        "email": "hocsinh@melodedu.vn",
        "role": "student",
        "className": "Lớp A",
        "salt": "m3l0d3du-stud3nt-s4lt-2026-03",
        "hash": "fd7d85f579bbe4f0fa32642bf763f0964f234f8b1ea5db8c51ebe3439495b2af",
        "createdAt": "2025-09-01T00:10:00.000Z"
      }
    ],
    "catalog": {
      "genres": ["Thiếu nhi", "Dân ca", "Cổ điển", "Nhạc nhẹ"],
      "levels": ["Cơ bản", "Trung bình", "Nâng cao"],
      "classes": ["Lớp A", "Lớp B"],
      "classTeachers": {
        "Lớp A": "usr-teacher-01"
      }
    },
    "songs": [
      {
        "id": "song-twinkle",
        "title": "Ánh sao nhỏ",
        "artist": "Dân ca · Twinkle Twinkle",
        "bpm": 92,
        "source": "seed",
        "genre": "Thiếu nhi",
        "level": "Cơ bản",
        "chords": [{ "name": "C", "beats": 4 }, { "name": "G", "beats": 4 }, { "name": "F", "beats": 4 }, { "name": "C", "beats": 4 }, { "name": "C", "beats": 4 }, { "name": "G", "beats": 4 }, { "name": "C", "beats": 4 }, { "name": "G", "beats": 4 }, { "name": "C", "beats": 4 }, { "name": "G", "beats": 4 }, { "name": "F", "beats": 4 }, { "name": "C", "beats": 4 }],
        "notes": [
          { "midi": 60, "beats": 1, "lyric": "Ánh" }, { "midi": 60, "beats": 1, "lyric": "sao" }, { "midi": 67, "beats": 1, "lyric": "nhỏ" }, { "midi": 67, "beats": 1, "lyric": "lấp" }, { "midi": 69, "beats": 1, "lyric": "lánh" }, { "midi": 69, "beats": 1, "lyric": "trời" }, { "midi": 67, "beats": 2, "lyric": "cao" },
          { "midi": 65, "beats": 1, "lyric": "Như" }, { "midi": 65, "beats": 1, "lyric": "viên" }, { "midi": 64, "beats": 1, "lyric": "ngọc" }, { "midi": 64, "beats": 1, "lyric": "sáng" }, { "midi": 62, "beats": 1, "lyric": "giữa" }, { "midi": 62, "beats": 1, "lyric": "mây" }, { "midi": 60, "beats": 2, "lyric": "ngàn" },
          { "midi": 67, "beats": 1, "lyric": "Lấp" }, { "midi": 67, "beats": 1, "lyric": "lánh" }, { "midi": 65, "beats": 1, "lyric": "soi" }, { "midi": 65, "beats": 1, "lyric": "đường" }, { "midi": 64, "beats": 1, "lyric": "em" }, { "midi": 64, "beats": 1, "lyric": "bước" }, { "midi": 62, "beats": 2, "lyric": "đi" },
          { "midi": 67, "beats": 1, "lyric": "Trong" }, { "midi": 67, "beats": 1, "lyric": "đêm" }, { "midi": 65, "beats": 1, "lyric": "tối" }, { "midi": 65, "beats": 1, "lyric": "vẫn" }, { "midi": 64, "beats": 1, "lyric": "luôn" }, { "midi": 64, "beats": 1, "lyric": "rạng" }, { "midi": 62, "beats": 2, "lyric": "ngời" },
          { "midi": 60, "beats": 1, "lyric": "Ánh" }, { "midi": 60, "beats": 1, "lyric": "sao" }, { "midi": 67, "beats": 1, "lyric": "nhỏ" }, { "midi": 67, "beats": 1, "lyric": "lấp" }, { "midi": 69, "beats": 1, "lyric": "lánh" }, { "midi": 69, "beats": 1, "lyric": "trời" }, { "midi": 67, "beats": 2, "lyric": "cao" },
          { "midi": 65, "beats": 1, "lyric": "Như" }, { "midi": 65, "beats": 1, "lyric": "viên" }, { "midi": 64, "beats": 1, "lyric": "ngọc" }, { "midi": 64, "beats": 1, "lyric": "sáng" }, { "midi": 62, "beats": 1, "lyric": "giữa" }, { "midi": 62, "beats": 1, "lyric": "mây" }, { "midi": 60, "beats": 2, "lyric": "ngàn" }
        ]
      },
      {
        "id": "song-birthday",
        "title": "Mừng sinh nhật",
        "artist": "Happy Birthday",
        "bpm": 100,
        "source": "seed",
        "genre": "Nhạc nhẹ",
        "level": "Cơ bản",
        "chords": [{ "name": "C", "beats": 6 }, { "name": "G", "beats": 6 }, { "name": "C", "beats": 7 }, { "name": "F", "beats": 3 }, { "name": "C", "beats": 3 }],
        "notes": [
          { "midi": 67, "beats": 0.5, "lyric": "Mừng" }, { "midi": 67, "beats": 0.5, "lyric": "ngày" }, { "midi": 69, "beats": 1, "lyric": "sinh" }, { "midi": 67, "beats": 1, "lyric": "nhật" }, { "midi": 72, "beats": 1, "lyric": "của" }, { "midi": 71, "beats": 2, "lyric": "người" },
          { "midi": 67, "beats": 0.5, "lyric": "Mừng" }, { "midi": 67, "beats": 0.5, "lyric": "ngày" }, { "midi": 69, "beats": 1, "lyric": "sinh" }, { "midi": 67, "beats": 1, "lyric": "nhật" }, { "midi": 74, "beats": 1, "lyric": "của" }, { "midi": 72, "beats": 2, "lyric": "người" },
          { "midi": 67, "beats": 0.5, "lyric": "Mừng" }, { "midi": 67, "beats": 0.5, "lyric": "ngày" }, { "midi": 79, "beats": 1, "lyric": "sinh" }, { "midi": 76, "beats": 1, "lyric": "nhật" }, { "midi": 72, "beats": 1, "lyric": "của" }, { "midi": 71, "beats": 1, "lyric": "người" }, { "midi": 69, "beats": 2, "lyric": "ơi" },
          { "midi": 77, "beats": 0.5, "lyric": "Mừng" }, { "midi": 77, "beats": 0.5, "lyric": "ngày" }, { "midi": 76, "beats": 1, "lyric": "sinh" }, { "midi": 72, "beats": 1, "lyric": "nhật" }, { "midi": 74, "beats": 1, "lyric": "của" }, { "midi": 72, "beats": 2, "lyric": "người" }
        ]
      },
      {
        "id": "song-joy",
        "title": "Khúc ca vui",
        "artist": "Beethoven · Ode to Joy",
        "bpm": 96,
        "source": "seed",
        "genre": "Cổ điển",
        "level": "Trung bình",
        "chords": [{ "name": "C", "beats": 4 }, { "name": "G", "beats": 4 }, { "name": "C", "beats": 4 }, { "name": "G", "beats": 3 }, { "name": "C", "beats": 1 }],
        "notes": [
          { "midi": 64, "beats": 1, "lyric": "Vui" }, { "midi": 64, "beats": 1, "lyric": "ca" }, { "midi": 65, "beats": 1, "lyric": "hát" }, { "midi": 67, "beats": 1, "lyric": "lên" },
          { "midi": 67, "beats": 1, "lyric": "nào" }, { "midi": 65, "beats": 1, "lyric": "bạn" }, { "midi": 64, "beats": 1, "lyric": "ơi" }, { "midi": 62, "beats": 1, "lyric": "cùng" },
          { "midi": 60, "beats": 1, "lyric": "hát" }, { "midi": 60, "beats": 1, "lyric": "ca" }, { "midi": 62, "beats": 1, "lyric": "vui" }, { "midi": 64, "beats": 1, "lyric": "tươi" },
          { "midi": 64, "beats": 1.5, "lyric": "rạng" }, { "midi": 62, "beats": 0.5, "lyric": "ngời" }, { "midi": 62, "beats": 2, "lyric": "ơi" }
        ]
      }
    ],
    "listening": [
      {
        "id": "listen-interval-01",
        "title": "Nhận biết quãng 5",
        "kind": "interval",
        "root": 60,
        "value": 7,
        "prompt": "Nghe hai nốt liên tiếp và chọn quãng đúng.",
        "options": ["Quãng 2", "Quãng 3", "Quãng 4", "Quãng 5"],
        "answer": 3,
        "explanation": "Hai nốt cách nhau 7 nửa cung (C4 → G4) tạo thành quãng 5 đúng."
      },
      {
        "id": "listen-chord-01",
        "title": "Hợp âm trưởng hay thứ?",
        "kind": "chord",
        "root": 60,
        "value": "major",
        "prompt": "Nghe hợp âm và cho biết nó mang màu sắc trưởng hay thứ.",
        "options": ["Trưởng (vui, sáng)", "Thứ (buồn, sâu)"],
        "answer": 0,
        "explanation": "Hợp âm Đô trưởng (C – E – G) có quãng 3 trưởng nên nghe sáng và vui."
      }
    ],
    "lessons": [],
    "progress": [
      {
        "id": "usr-student-01",
        "completedLessons": [0, 1],
        "practiceCount": 3,
        "quizBest": 8,
        "quizAttempts": [{ "date": "2025-12-20T08:00:00.000Z", "score": 8 }],
        "lastLesson": 2,
        "earBest": 82,
        "earAttempts": 1,
        "karaokeBest": 0,
        "karaokeCount": 0
      }
    ],
    "quizResults": [],
    "submissions": [
      {
        "id": "sub-seed-01",
        "kind": "ear",
        "title": "Luyện tai · interval",
        "score": 82,
        "detail": "6/7 câu đúng",
        "userId": "usr-student-01",
        "userName": "Học sinh demo",
        "className": "Lớp A",
        "status": "pending",
        "feedback": "",
        "gradedBy": "",
        "createdAt": "2025-12-20T08:30:00.000Z",
        "gradedAt": ""
      }
    ],
    "suggestions": [
      {
        "id": "sug-seed-01",
        "kind": "song",
        "title": "Lý cây bông",
        "note": "Bài dân ca miền Nam ngắn, dễ hát cho người mới.",
        "by": "Khách",
        "status": "pending",
        "createdAt": "2025-12-18T09:00:00.000Z"
      }
    ],
    "aiItems": [],
    "flashcards": [
      {
        "id": "fc-01",
        "topic": "Âm thanh",
        "level": "Cơ bản",
        "front": "Cao độ (Pitch) là gì?",
        "hint": "Liên quan đến tần số dao động (Hz)",
        "back": "Cao độ là cảm giác âm trầm hay bổng, do tần số rung động quyết định. Rung càng nhanh (Hz càng cao), âm càng cao.",
        "example": "A4 chuẩn = 440 Hz · C4 = 261.6 Hz · C5 = 523.3 Hz",
        "demo": { "kind": "pair", "midis": [60, 72], "label": "So sánh C4 & C5" }
      },
      {
        "id": "fc-02",
        "topic": "Đọc nhạc",
        "level": "Cơ bản",
        "front": "5 dòng khuông khóa Sol từ dưới lên",
        "hint": "Bắt đầu bằng nốt E4 (Mi)",
        "back": "Thứ tự 5 dòng từ dưới lên là E – G – B – D – F (Mi – Sol – Si – Re – Fa).",
        "example": "4 khe giữa các dòng: F – A – C – E (Fa – La – Do – Mi)",
        "demo": { "kind": "seq", "midis": [64, 67, 71, 74, 77], "label": "Nghe Mi–Sol–Si–Re–Fa" }
      },
      {
        "id": "fc-03",
        "topic": "Quãng",
        "level": "Cơ bản",
        "front": "Cặp nốt tự nhiên nào chỉ cách nhau nửa cung?",
        "hint": "Quan sát các phím đen trên piano",
        "back": "Mi–Fa (E–F) và Si–Do (B–C) chỉ cách nhau nửa cung vì không có phím đen ở giữa.",
        "example": "Các cặp còn lại (Do–Re, Re–Mi, Fa–Sol, Sol–La, La–Si) là 1 cung.",
        "demo": { "kind": "seq", "midis": [64, 65, 71, 72], "label": "Nghe Mi–Fa & Si–Do" }
      },
      {
        "id": "fc-04",
        "topic": "Quãng",
        "level": "Trung bình",
        "front": "Quãng 5 đúng (Perfect 5th) gồm bao nhiêu nửa cung?",
        "hint": "Ví dụ từ Do (C) đến Sol (G)",
        "back": "Quãng 5 đúng cách nhau 7 nửa cung (tỷ lệ tần số ~3:2), cho cảm giác mở rộng, vững chãi.",
        "example": "C4 → G4 · D4 → A4 · G4 → D5",
        "demo": { "kind": "pair", "midis": [60, 67], "label": "Nghe quãng 5 (C–G)" }
      },
      {
        "id": "fc-05",
        "topic": "Hợp âm",
        "level": "Cơ bản",
        "front": "Công thức tạo hợp âm Trưởng (Major Triad)",
        "hint": "Thử đếm nửa cung từ nốt gốc",
        "back": "Hợp âm Trưởng gồm nốt gốc + quãng 3 trưởng (4 nửa cung) + quãng 5 đúng (7 nửa cung). Màu sắc sáng và vui.",
        "example": "Đô trưởng (C) = C – E – G (Do – Mi – Sol)",
        "demo": { "kind": "chord", "midis": [60, 64, 67], "label": "Nghe Đô trưởng (C)" }
      },
      {
        "id": "fc-06",
        "topic": "Hợp âm",
        "level": "Cơ bản",
        "front": "Khác biệt giữa hợp âm Trưởng và Thứ?",
        "hint": "Chỉ khác duy nhất 1 nốt ở giữa",
        "back": "Hợp âm Thứ hạ bậc 3 xuống nửa cung (3 nửa cung thay vì 4), tạo màu sắc buồn, sâu lắng hơn.",
        "example": "La thứ (Am) = A – C – E · Đô thứ (Cm) = C – E♭ – G",
        "demo": { "kind": "chord", "midis": [57, 60, 64], "label": "Nghe La thứ (Am)" }
      },
      {
        "id": "fc-07",
        "topic": "Nhịp điệu",
        "level": "Cơ bản",
        "front": "Chữ số nhịp 4/4 nghĩa là gì?",
        "hint": "Số trên là số phách, số dưới là đơn vị phách",
        "back": "Mỗi ô nhịp có 4 phách, mỗi phách tương ứng 1 nốt đen (1/4). Phách 1 mạnh nhất, phách 3 mạnh vừa.",
        "example": "Nốt tròn = 4 phách · Nốt trắng = 2 · Nốt đen = 1 · Móc đơn = ½",
        "demo": { "kind": "rhythm", "beats": 4, "label": "Nghe 4 phách đều" }
      },
      {
        "id": "fc-08",
        "topic": "Thanh nhạc",
        "level": "Cơ bản",
        "front": "Thở bằng bụng (hoành cách mô) khi hát",
        "hint": "Vai giữ nguyên hay nâng lên?",
        "back": "Hít vào nhẹ để bụng và khung sườn mở ra, vai thả lỏng không nâng cao; thở ra đều để giữ cột hơi ổn định.",
        "example": "Mẹo: tập bài thở 4 giây hít vào – 4 giây thở ra đều.",
        "demo": null
      },
      {
        "id": "fc-09",
        "topic": "Nhạc lý",
        "level": "Nâng cao",
        "front": "Quy luật dấu thăng (♯) trên vòng tròn bậc năm",
        "hint": "Đi theo chiều kim đồng hồ từ Đô trưởng (C)",
        "back": "Mỗi bước tiến lên quãng 5 (C → G → D → A → E...) tăng thêm 1 dấu thăng: F♯, C♯, G♯, D♯, A♯, E♯, B♯.",
        "example": "G trưởng có 1♯ (F♯) · D trưởng có 2♯ (F♯, C♯)",
        "demo": { "kind": "seq", "midis": [60, 67, 74], "label": "Nghe bước bậc 5 (C–G–D)" }
      },
      {
        "id": "fc-10",
        "topic": "Thanh nhạc",
        "level": "Trung bình",
        "front": "Đơn vị \"cent\" khi đo độ lệch cao độ là gì?",
        "hint": "1 nửa cung = bao nhiêu cent?",
        "back": "1 nửa cung chia thành 100 cent. Độ lệch ±15 cent thường rất chuẩn; ±35 cent là mức luyện tập tốt cho người mới.",
        "example": "Âm cent âm (−) là hát thấp (flat), dương (+) là hát cao (sharp).",
        "demo": null
      }
    ],
    "quizQuestions": [
      { "id": "q-01", "topic": "ÂM THANH", "question": "Điều gì tạo nên âm thanh?", "options": ["Sự rung động", "Ánh sáng", "Màu sắc", "Khoảng cách"], "answer": 0, "explanation": "Âm thanh hình thành khi một vật thể rung động và làm môi trường xung quanh dao động." },
      { "id": "q-02", "topic": "ĐỌC NHẠC", "question": "Trong khuôn nhạc Sol, 5 dòng khuông từ dưới lên là gì?", "options": ["Do Re Mi Fa Sol", "Mi Sol Si Re Fa", "Fa La Do Mi Sol", "Sol La Si Do Re"], "answer": 1, "explanation": "Thứ tự nốt trên 5 dòng khuông từ dưới lên là E – G – B – D – F: Mi – Sol – Si – Re – Fa.", "demo": { "kind": "seq", "midis": [64, 67, 71, 74, 77], "label": "Nghe 5 nốt trên dòng" } },
      { "id": "q-03", "topic": "CAO ĐỘ", "question": "C4 và C5 cách nhau bao nhiêu quãng?", "options": ["Quãng 4", "Quãng 5", "Quãng 8", "Quãng 12"], "answer": 2, "explanation": "C4 đến C5 là một quãng tám. Tần số của C5 gấp đôi C4.", "demo": { "kind": "pair", "midis": [60, 72], "label": "Nghe C4 & C5" } },
      { "id": "q-04", "topic": "NHỊP ĐIỆU", "question": "Trong chữ số nhịp 4/4, nốt tròn dài bao nhiêu phách?", "options": ["1 phách", "2 phách", "4 phách", "8 phách"], "answer": 2, "explanation": "Nốt tròn chiếm trọn một ô 4/4, tức 4 phách; nốt trắng dài 2 phách và nốt đen dài 1 phách." },
      { "id": "q-05", "topic": "HỢP ÂM", "question": "Hợp âm Đô trưởng gồm những nốt nào?", "options": ["Do – Mi – Sol", "Do – Fa – La", "Re – Fa – La", "Sol – Si – Re"], "answer": 0, "explanation": "Hợp âm C trưởng gồm C – E – G, tương ứng Do – Mi – Sol.", "demo": { "kind": "chord", "midis": [60, 64, 67], "label": "Nghe hợp âm C" } },
      { "id": "q-06", "topic": "CAO ĐỘ", "question": "Cặp nốt nào chỉ cách nhau nửa cung?", "options": ["Do – Re", "Mi – Fa", "Sol – La", "La – Si"], "answer": 1, "explanation": "Mi (E) sang Fa (F) là nửa cung; trên piano không có phím đen nằm giữa hai nốt này.", "demo": { "kind": "pair", "midis": [64, 65], "label": "Nghe Mi – Fa" } },
      { "id": "q-07", "topic": "KỸ THUẬT HÁT", "question": "Cách thở nào phù hợp khi hát?", "options": ["Nâng vai thật cao", "Thở nông bằng ngực", "Hít bằng bụng, thả lỏng vai", "Giữ hơi thật lâu"], "answer": 2, "explanation": "Hít bằng bụng và thả lỏng vai giúp luồng khí đều, thoải mái và hạn chế căng cổ họng." },
      { "id": "q-08", "topic": "TỰ CHẤM ĐIỂM", "question": "Bạn nhắm nốt A4 nhưng giọng đang cao hơn. Nên làm gì?", "options": ["Hát to hơn", "Hạ cao độ nhẹ nhàng", "Hát nhanh hơn", "Ngừng thở"], "answer": 1, "explanation": "Khi tín hiệu cao hơn nốt mục tiêu, hãy giảm cao độ một chút, giữ âm lượng nhẹ và cổ họng thư giãn." },
      { "id": "q-09", "topic": "ĐỌC NHẠC", "question": "Nốt F4 nằm ở đâu trong khuôn nhạc Sol?", "options": ["Trên dòng thứ nhất", "Trong khe thứ nhất", "Trên dòng thứ năm", "Ngoài dòng khuông"], "answer": 1, "explanation": "Trên dòng E4 là khe F4. Các khe giữa dòng từ dưới lên là F – A – C – E." },
      { "id": "q-10", "topic": "THỰC HÀNH", "question": "Khi bắt đầu luyện hát, điều nào hợp lý nhất?", "options": ["Hát thật to, thật lâu", "Chỉ hát những nốt khó", "Khởi động, nghe mẫu và hát nhẹ", "So sánh với người khác"], "answer": 2, "explanation": "Khởi động nhẹ, nghe nốt mẫu rồi hát với âm lượng vừa phải giúp bạn xây nền tảng an toàn và bền vững." }
    ]
  };

  const DB_URL = (function () {
    try {
      const script = global.document && global.document.currentScript;
      if (script && script.src) return new URL('../db.json', script.src).href;
    } catch { /* ignore */ }
    return '../db.json';
  })();

  class ApiError extends Error {
    constructor(code, message, details = {}) {
      super(message);
      this.name = 'ApiError';
      this.code = code;
      this.status = Number(details.status) || 0;
      this.cause = details.cause || null;
    }
  }

  function createError(code, message, details) {
    return new ApiError(code, message, details);
  }

  function serializeError(error) {
    return {
      code: error && error.code ? error.code : 'UNKNOWN',
      message: error && error.message ? error.message : 'Lỗi không xác định.',
      status: error && error.status ? error.status : 0
    };
  }

  function clone(value) {
    if (value === undefined) return undefined;
    try {
      return structuredClone(value);
    } catch {
      return JSON.parse(JSON.stringify(value));
    }
  }

  function uid(prefix = 'id') {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function clampNumber(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function trimSlash(url) {
    return String(url || '').trim().replace(/\/+$/, '');
  }

  function emit(name, detail) {
    if (!global.dispatchEvent || typeof global.CustomEvent !== 'function') return;
    try { global.dispatchEvent(new CustomEvent(name, { detail })); } catch { /* ignore */ }
  }

  // ===== LocalStorage helpers =====
  function readRaw(key) {
    try { return global.localStorage.getItem(key); } catch { return null; }
  }

  function readJson(key) {
    const raw = readRaw(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }

  function writeRaw(key, value) {
    try { global.localStorage.setItem(key, value); return true; } catch { return false; }
  }

  // ===== Schema normalization =====
  function normalizeProgress(record) {
    const p = record && typeof record === 'object' ? record : {};
    const attempts = Array.isArray(p.quizAttempts)
      ? p.quizAttempts.filter((attempt) => attempt && typeof attempt === 'object' && typeof attempt.date === 'string' && !Number.isNaN(new Date(attempt.date).getTime()) && Number.isInteger(attempt.score) && attempt.score >= 0 && attempt.score <= 10)
      : [];
    return {
      ...p,
      id: typeof p.id === 'string' && p.id ? p.id : 'guest',
      completedLessons: Array.isArray(p.completedLessons) ? [...new Set(p.completedLessons.filter((n) => Number.isInteger(n) && n >= 0 && n < 64))] : [],
      practiceCount: Number(p.practiceCount) || 0,
      quizBest: clampNumber(Number(p.quizBest) || 0, 0, 10),
      quizAttempts: attempts.slice(0, 8).map(({ date, score }) => ({ date, score })),
      lastLesson: Number.isInteger(p.lastLesson) ? clampNumber(p.lastLesson, 0, 63) : 0,
      earBest: clampNumber(Number(p.earBest) || 0, 0, 100),
      earAttempts: Number(p.earAttempts) || 0,
      karaokeBest: clampNumber(Number(p.karaokeBest) || 0, 0, 100),
      karaokeCount: Number(p.karaokeCount) || 0
    };
  }

  function normalizeCollection(name, value) {
    const list = Array.isArray(value) ? value : [];
    const seen = new Set();
    const out = [];
    list.forEach((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
      let item = clone(entry);
      if (name === 'progress') item = normalizeProgress(item);
      if (typeof item.id !== 'string' || !item.id) item.id = uid(name.slice(0, 3));
      if (seen.has(item.id)) return;
      seen.add(item.id);
      out.push(item);
    });
    return out;
  }

  function normalizeCatalog(value) {
    const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const stringList = (input, fallback) => {
      if (!Array.isArray(input)) return [...fallback];
      const cleaned = [...new Set(input.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim()))];
      return cleaned.length ? cleaned : [...fallback];
    };
    const teachers = source.classTeachers && typeof source.classTeachers === 'object' && !Array.isArray(source.classTeachers) ? { ...source.classTeachers } : {};
    return {
      genres: stringList(source.genres, DEFAULT_CATALOG.genres),
      levels: stringList(source.levels, DEFAULT_CATALOG.levels),
      classes: stringList(source.classes, DEFAULT_CATALOG.classes),
      classTeachers: teachers
    };
  }

  function normalizeDatabase(raw) {
    const source = raw && typeof raw === 'object' ? clone(raw) : {};
    const db = {
      meta: {
        app: 'MelodEdu',
        ...(source.meta && typeof source.meta === 'object' && !Array.isArray(source.meta) ? source.meta : {}),
        schemaVersion: API_VERSION
      }
    };
    COLLECTIONS.forEach((name) => { db[name] = normalizeCollection(name, source[name]); });
    db.catalog = normalizeCatalog(source.catalog);
    return db;
  }

  // ===== State =====
  let cache = null;
  let mode = 'local';
  let remoteBase = '';
  let remoteCatalogIsArray = false;
  let usingFallback = false;
  let lastError = null;
  let ready = false;
  let initPromise = null;

  function statusDetail() {
    return {
      ready,
      mode,
      remoteBase,
      usingFallback,
      lastError: lastError ? { ...lastError } : null,
      version: API_VERSION
    };
  }

  function recordError(error) {
    const apiErr = error instanceof ApiError ? error : createError('UNKNOWN', (error && error.message) || 'Lỗi không xác định.', { cause: error });
    lastError = { ...serializeError(apiErr), at: new Date().toISOString() };
    return apiErr;
  }

  function markRemoteFailure(error) {
    const apiErr = recordError(error);
    usingFallback = true;
    emit('melodedu:api-error', { error: serializeError(apiErr), mode, usingFallback, phase: 'write' });
    return apiErr;
  }

  // ===== Config & seed =====
  function resolveRemoteBase() {
    let candidate = '';
    try {
      const params = new URLSearchParams(global.location.search);
      const fromQuery = params.get('api');
      if (fromQuery === 'local' || fromQuery === 'off') {
        try { global.localStorage.removeItem(CONFIG_KEY); } catch { /* ignore */ }
        return '';
      }
      if (fromQuery && /^https?:\/\//i.test(fromQuery)) {
        candidate = trimSlash(fromQuery);
        try { global.localStorage.setItem(CONFIG_KEY, candidate); } catch { /* ignore */ }
        return candidate;
      }
      candidate = readRaw(CONFIG_KEY) || '';
    } catch { /* ignore */ }
    if (!candidate && typeof global.MELODEDU_API_URL === 'string') candidate = global.MELODEDU_API_URL;
    return /^https?:\/\//i.test(candidate) ? trimSlash(candidate) : '';
  }

  async function fetchSeedDb() {
    if (!global.fetch) return null;
    if (global.location && global.location.protocol === 'file:') return null;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), REMOTE_TIMEOUT) : null;
    try {
      const response = await global.fetch(DB_URL, { cache: 'no-store', signal: controller ? controller.signal : undefined });
      if (!response.ok) return null;
      const json = await response.json();
      return json && typeof json === 'object' ? json : null;
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function loadSeed() {
    const fetched = await fetchSeedDb();
    if (fetched) return fetched;
    return clone(EMBEDDED_SEED);
  }

  function readLocalStore() {
    const parsed = readJson(STORE_KEY);
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeDatabase(parsed);
  }

  function persistLocalCache() {
    try {
      global.localStorage.setItem(STORE_KEY, JSON.stringify(cache));
    } catch (cause) {
      throw createError('STORAGE_UNAVAILABLE', 'Không thể lưu dữ liệu vào LocalStorage (bộ nhớ trình duyệt đầy hoặc đang bị chặn).', { cause });
    }
    syncLegacyMirrors();
  }

  // Bản sao tương thích cho main.js / modules/auth.js / modules/loading.js (Người 3):
  // các module này đọc trực tiếp khóa cũ melodedu-users-v1 và melodedu-content-v1.
  function buildLegacyContentMirror() {
    const db = cache || {};
    const submissions = (db.submissions || []).map((item) => ({
      ...clone(item),
      studentId: item.userId || item.studentId || '',
      title: item.title || item.kind || 'Bài tập',
      grade: item.status === 'pending' ? null : (typeof item.score === 'number' ? Math.round(item.score / 10) : null)
    }));
    return {
      songs: clone(db.songs || []),
      listening: clone(db.listening || []),
      lessons: clone(db.lessons || []),
      suggestions: clone(db.suggestions || []),
      submissions,
      catalog: normalizeCatalog(db.catalog)
    };
  }

  function syncLegacyMirrors() {
    if (!cache || !global.localStorage) return;
    try { global.localStorage.setItem(LEGACY.users, JSON.stringify(cache.users || [])); } catch { /* mirror tương thích, không chặn luồng chính */ }
    try { global.localStorage.setItem(LEGACY.content, JSON.stringify(buildLegacyContentMirror())); } catch { /* mirror tương thích, không chặn luồng chính */ }
  }

  function peekCache() {
    if (cache) return cache;
    const stored = readLocalStore();
    cache = stored || normalizeDatabase(EMBEDDED_SEED);
    return cache;
  }

  function migrateLegacy(seed) {
    const db = normalizeDatabase(seed);
    let migrated = false;

    const legacyUsers = readJson(LEGACY.users);
    if (Array.isArray(legacyUsers) && legacyUsers.length) {
      const users = normalizeCollection('users', legacyUsers);
      if (users.length) { db.users = users; migrated = true; }
    }

    const legacyContent = readJson(LEGACY.content);
    if (legacyContent && typeof legacyContent === 'object') {
      migrated = true;
      WORKSPACE_COLLECTIONS.forEach((name) => {
        const legacyItems = normalizeCollection(name, legacyContent[name]);
        if (!legacyItems.length) return;
        const map = new Map(db[name].map((item) => [item.id, item]));
        legacyItems.forEach((item) => map.set(item.id, item));
        db[name] = [...map.values()];
      });
      if (legacyContent.catalog) {
        const legacyCatalog = normalizeCatalog(legacyContent.catalog);
        const classTeachers = { ...db.catalog.classTeachers, ...legacyCatalog.classTeachers };
        db.catalog = { ...legacyCatalog, classTeachers };
      }
    }

    const legacyProgress = readJson(LEGACY.progress);
    if (legacyProgress && typeof legacyProgress === 'object') {
      migrated = true;
      const guest = normalizeProgress({ ...legacyProgress, id: 'guest' });
      const index = db.progress.findIndex((item) => item.id === 'guest');
      if (index >= 0) db.progress[index] = guest;
      else db.progress.push(guest);
    }

    const legacyAi = readJson(LEGACY.aiItems);
    if (Array.isArray(legacyAi) && legacyAi.length) {
      migrated = true;
      const map = new Map(db.aiItems.map((item) => [item.id, item]));
      normalizeCollection('aiItems', legacyAi).forEach((item) => map.set(item.id, item));
      db.aiItems = [...map.values()];
    }

    return { db, migrated };
  }

  // ===== Remote REST adapter (JSON Server / MockAPI) =====
  async function request(method, path, body, options = {}) {
    if (!global.fetch) throw createError('NETWORK', 'Trình duyệt không hỗ trợ fetch để kết nối máy chủ dữ liệu.');
    const timeout = options.timeout || REMOTE_TIMEOUT;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeout) : null;
    let response;
    try {
      response = await global.fetch(`${remoteBase}${path}`, {
        method,
        headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller ? controller.signal : undefined
      });
    } catch (cause) {
      const isTimeout = cause && cause.name === 'AbortError';
      if (isTimeout) throw createError('TIMEOUT', 'Máy chủ dữ liệu phản hồi quá lâu.', { cause });
      throw createError('NETWORK', 'Không kết nối được máy chủ dữ liệu.', { cause });
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (!response.ok) {
      const status = response.status;
      if (status === 404) throw createError('NOT_FOUND', 'Không tìm thấy dữ liệu trên máy chủ.', { status });
      if (status === 409) throw createError('CONFLICT', 'Dữ liệu bị trùng trên máy chủ.', { status });
      if (status >= 500) throw createError('SERVER', `Máy chủ dữ liệu gặp lỗi (${status}).`, { status });
      throw createError('HTTP', `Máy chủ dữ liệu từ chối yêu cầu (${status}).`, { status });
    }
    if (response.status === 204) return null;
    const text = await response.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch { return null; }
  }

  async function hydrateRemote() {
    // Gọi thử /users trước để phát hiện máy chủ không khả dụng mà không cần chờ mọi collection.
    const probe = await request('GET', '/users?_limit=1');
    if (!Array.isArray(probe)) throw createError('INVALID_RESPONSE', 'Máy chủ dữ liệu trả về dữ liệu không đúng định dạng JSON Server.');
    const remote = { meta: { app: 'MelodEdu', schemaVersion: API_VERSION, source: 'remote' } };
    for (const name of COLLECTIONS) {
      let data;
      try {
        data = await request('GET', `/${name}?_limit=1000`);
      } catch (error) {
        if (error.code === 'NOT_FOUND') data = [];
        else throw error;
      }
      remote[name] = normalizeCollection(name, Array.isArray(data) ? data : []);
    }
    try {
      const catalog = await request('GET', '/catalog');
      if (Array.isArray(catalog)) {
        remoteCatalogIsArray = true;
        remote.catalog = normalizeCatalog(catalog[0] || {});
      } else {
        remoteCatalogIsArray = false;
        remote.catalog = normalizeCatalog(catalog || {});
      }
    } catch (error) {
      if (error.code === 'NOT_FOUND') remote.catalog = normalizeCatalog(DEFAULT_CATALOG);
      else throw error;
    }
    return normalizeDatabase(remote);
  }

  function diffCollection(name, previous, next) {
    const prevById = new Map((previous || []).map((item) => [item.id, item]));
    const nextIds = new Set(next.map((item) => item.id));
    const jobs = [];
    (previous || []).forEach((item) => {
      if (!nextIds.has(item.id)) jobs.push(request('DELETE', `/${name}/${encodeURIComponent(item.id)}`).catch((error) => { if (error.code !== 'NOT_FOUND') throw error; }));
    });
    next.forEach((item) => {
      const old = prevById.get(item.id);
      if (!old) jobs.push(request('POST', `/${name}`, item));
      else if (JSON.stringify(old) !== JSON.stringify(item)) jobs.push(request('PUT', `/${name}/${encodeURIComponent(item.id)}`, item));
    });
    return Promise.all(jobs);
  }

  function saveCatalogRemote(catalog) {
    if (remoteCatalogIsArray) {
      const existing = readJson(STORE_KEY);
      const catalogId = (existing && existing.catalog && existing.catalog.id) || 'main';
      return request('PUT', `/catalog/${encodeURIComponent(catalogId)}`, { id: catalogId, ...catalog });
    }
    return request('PUT', '/catalog', catalog);
  }

  async function runRemote(task) {
    if (mode !== 'remote' || !remoteBase) return;
    try {
      await task();
      usingFallback = false;
      lastError = null;
    } catch (error) {
      throw markRemoteFailure(error);
    }
  }

  // ===== Local mutations =====
  function applyLocalCollection(name, items) {
    const snapshot = cache;
    const normalised = normalizeCollection(name, items);
    const next = { ...cache, [name]: normalised, meta: { ...(cache.meta || {}), updatedAt: new Date().toISOString() } };
    const previous = cache;
    cache = next;
    try {
      persistLocalCache();
    } catch (error) {
      cache = previous;
      recordError(error);
      throw error;
    }
    return normalised;
  }

  function applyLocalCatalog(catalog) {
    const previous = cache;
    const next = { ...cache, catalog: normalizeCatalog(catalog), meta: { ...(cache.meta || {}), updatedAt: new Date().toISOString() } };
    cache = next;
    try {
      persistLocalCache();
    } catch (error) {
      cache = previous;
      recordError(error);
      throw error;
    }
    return next.catalog;
  }

  // ===== Init =====
  async function doInit(options = {}) {
    const base = resolveRemoteBase();
    remoteBase = base;
    let remoteOk = false;
    let initError = null;

    if (base) {
      mode = 'remote';
      try {
        const remote = await hydrateRemote();
        cache = remote;
        try { persistLocalCache(); } catch { /* remote là nguồn chính, lỗi mirror không chặn */ }
        remoteOk = true;
        usingFallback = false;
        lastError = null;
        remoteCatalogIsArray = Array.isArray(await request('GET', '/catalog').catch(() => null));
      } catch (error) {
        initError = error instanceof ApiError ? error : createError('REMOTE_INIT_FAILED', 'Không thể tải dữ liệu từ máy chủ.', { cause: error });
        recordError(initError);
        usingFallback = true;
        mode = 'local';
        emit('melodedu:api-error', { error: serializeError(initError), mode: 'local', usingFallback: true, phase: 'init' });
      }
    } else {
      mode = 'local';
      usingFallback = false;
      lastError = null;
    }

    if (!remoteOk) {
      const stored = options.reset ? null : readLocalStore();
      if (stored) {
        cache = stored;
      } else {
        const seed = options.seed ? clone(options.seed) : await loadSeed();
        const migrated = options.reset ? { db: normalizeDatabase(seed), migrated: false } : migrateLegacy(seed);
        cache = migrated.db;
        try {
          persistLocalCache();
        } catch (error) {
          recordError(error);
          initError = initError || error;
        }
      }
    }

    syncLegacyMirrors();
    ready = true;
    emit('melodedu:api-ready', statusDetail());
    return statusDetail();
  }

  function init(options) {
    if (options && options.force) initPromise = null;
    if (!initPromise) {
      initPromise = doInit(options || {}).catch((error) => {
        // Không để trạng thái treo nếu có lỗi ngoài dự kiến: vẫn dùng cache hiện có.
        recordError(error);
        ready = true;
        return statusDetail();
      });
    }
    return initPromise;
  }

  function ensureReady() {
    return initPromise || init();
  }

  // ===== Query: lọc / tìm kiếm / sắp xếp / phân trang =====
  function normalizeText(value) {
    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  function getField(item, path) {
    return String(path).split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), item);
  }

  function runQuery(items, options = {}) {
    const opts = options && typeof options === 'object' ? options : {};
    const q = opts.q == null ? '' : String(opts.q);
    const filters = opts.filters && typeof opts.filters === 'object' ? opts.filters : {};
    let result = Array.isArray(items) ? items.slice() : [];

    const tokens = normalizeText(q).split(/\s+/).filter(Boolean);
    if (tokens.length) {
      const fields = opts.searchFields || (typeof opts.search === 'string' ? [opts.search] : Array.isArray(opts.search) ? opts.search : null);
      result = result.filter((item) => {
        const keys = fields || Object.keys(item || {});
        const haystack = normalizeText(keys.map((field) => getField(item, field)).join(' '));
        return tokens.every((token) => haystack.includes(token));
      });
    }

    Object.keys(filters).forEach((field) => {
      const expected = filters[field];
      if (expected === undefined || expected === null || expected === '') return;
      if (Array.isArray(expected) && expected.length === 0) return;
      result = result.filter((item) => {
        const actual = getField(item, field);
        if (typeof expected === 'function') return !!expected(actual, item);
        if (Array.isArray(expected)) return expected.includes(actual);
        if (typeof expected === 'boolean') return !!actual === expected;
        return actual === expected;
      });
    });

    if (opts.sort) {
      const direction = String(opts.order || 'asc').toLowerCase() === 'desc' ? -1 : 1;
      const collator = typeof Intl !== 'undefined' && Intl.Collator ? new Intl.Collator('vi', { numeric: true, sensitivity: 'base' }) : null;
      result.sort((a, b) => {
        const va = getField(a, opts.sort);
        const vb = getField(b, opts.sort);
        if (va === vb) return 0;
        if (va === undefined || va === null) return 1;
        if (vb === undefined || vb === null) return -1;
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * direction;
        const compared = collator ? collator.compare(String(va), String(vb)) : String(va).localeCompare(String(vb));
        return compared * direction;
      });
    }

    const total = result.length;
    const pageSizeOpt = opts.pageSize === undefined ? 10 : opts.pageSize;
    const showAll = pageSizeOpt === 'all' || pageSizeOpt === 0 || pageSizeOpt === Infinity;
    const size = showAll ? total : Math.min(200, Math.max(1, parseInt(pageSizeOpt, 10) || 10));
    const totalPages = showAll ? 1 : Math.max(1, Math.ceil(total / size));
    const requestedPage = parseInt(opts.page, 10) || 1;
    const page = Math.min(Math.max(1, requestedPage), totalPages);
    const start = showAll ? 0 : (page - 1) * size;
    const paged = showAll ? result : result.slice(start, start + size);

    return {
      items: clone(paged),
      total,
      page,
      pageSize: showAll ? total : size,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages,
      from: total ? start + 1 : 0,
      to: showAll ? total : Math.min(start + size, total)
    };
  }

  // ===== Collection helpers =====
  function assertCollection(name) {
    if (!COLLECTIONS.includes(name)) throw createError('UNKNOWN_COLLECTION', `Không hỗ trợ bộ dữ liệu "${name}".`);
  }

  function collectionData(name) {
    assertCollection(name);
    const db = peekCache();
    return db[name] || [];
  }

  function getAll(name) {
    return clone(collectionData(name));
  }

  function getById(name, id) {
    const item = collectionData(name).find((entry) => entry.id === id);
    return item ? clone(item) : null;
  }

  function query(name, options) {
    return runQuery(collectionData(name), options);
  }

  async function queryAsync(name, options) {
    await ensureReady();
    return query(name, options);
  }

  function getSingleton(name) {
    const db = peekCache();
    if (name === 'catalog') return normalizeCatalog(db.catalog);
    throw createError('UNKNOWN_COLLECTION', `Không hỗ trợ bảng đơn "${name}".`);
  }

  function getContent() {
    const db = peekCache();
    return {
      songs: clone(db.songs || []),
      listening: clone(db.listening || []),
      lessons: clone(db.lessons || []),
      suggestions: clone(db.suggestions || []),
      submissions: clone(db.submissions || []),
      catalog: normalizeCatalog(db.catalog)
    };
  }

  // ===== CRUD =====
  async function create(name, item) {
    if (!ready) await ensureReady();
    assertCollection(name);
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw createError('VALIDATION', 'Dữ liệu gửi lên không hợp lệ.');
    const record = clone(item);
    if (typeof record.id !== 'string' || !record.id) record.id = uid(name.slice(0, 3));
    const previous = cache[name] || [];
    if (previous.some((entry) => entry.id === record.id)) throw createError('CONFLICT', 'Mã bản ghi đã tồn tại.', { status: 409 });
    applyLocalCollection(name, [...previous, record]);
    try {
      await runRemote(() => request('POST', `/${name}`, record));
    } catch (error) {
      // Giữ bản ghi cục bộ để không mất dữ liệu người dùng vừa tạo.
      throw error;
    }
    return clone(record);
  }

  async function update(name, id, patch) {
    if (!ready) await ensureReady();
    assertCollection(name);
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw createError('VALIDATION', 'Dữ liệu cập nhật không hợp lệ.');
    const previous = cache[name] || [];
    const index = previous.findIndex((entry) => entry.id === id);
    if (index < 0) throw createError('NOT_FOUND', 'Không tìm thấy bản ghi cần cập nhật.', { status: 404 });
    const record = { ...previous[index], ...clone(patch), id };
    applyLocalCollection(name, previous.map((entry, i) => (i === index ? record : entry)));
    await runRemote(() => request('PUT', `/${name}/${encodeURIComponent(id)}`, record));
    return clone(record);
  }

  async function remove(name, id) {
    if (!ready) await ensureReady();
    assertCollection(name);
    const previous = cache[name] || [];
    const target = previous.find((entry) => entry.id === id);
    if (!target) throw createError('NOT_FOUND', 'Không tìm thấy bản ghi cần xoá.', { status: 404 });
    applyLocalCollection(name, previous.filter((entry) => entry.id !== id));
    await runRemote(() => request('DELETE', `/${name}/${encodeURIComponent(id)}`).catch((error) => { if (error.code !== 'NOT_FOUND') throw error; }));
    return clone(target);
  }

  async function upsert(name, item) {
    if (!ready) await ensureReady();
    assertCollection(name);
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw createError('VALIDATION', 'Dữ liệu gửi lên không hợp lệ.');
    const record = clone(item);
    if (typeof record.id !== 'string' || !record.id) return create(name, record);
    if ((cache[name] || []).some((entry) => entry.id === record.id)) return update(name, record.id, record);
    return create(name, record);
  }

  async function replaceCollection(name, items) {
    if (!ready) await ensureReady();
    assertCollection(name);
    const previous = cache[name] || [];
    const next = applyLocalCollection(name, items);
    await runRemote(() => diffCollection(name, previous, next));
    return clone(next);
  }

  async function saveSingleton(name, data) {
    if (!ready) await ensureReady();
    if (name !== 'catalog') throw createError('UNKNOWN_COLLECTION', `Không hỗ trợ bảng đơn "${name}".`);
    const previous = cache.catalog;
    const next = applyLocalCatalog(data);
    await runRemote(() => {
      if (JSON.stringify(normalizeCatalog(previous)) !== JSON.stringify(next)) return saveCatalogRemote(next);
      return undefined;
    });
    return normalizeCatalog(next);
  }

  async function saveWorkspace(workspace) {
    if (!ready) await ensureReady();
    const source = workspace && typeof workspace === 'object' ? workspace : {};
    const snapshot = cache;
    const previousCollections = {};
    const nextCollections = {};
    WORKSPACE_COLLECTIONS.forEach((name) => {
      previousCollections[name] = cache[name] || [];
      nextCollections[name] = normalizeCollection(name, source[name] || []);
    });
    const previousCatalog = normalizeCatalog(cache.catalog);
    const nextCatalog = normalizeCatalog(source.catalog || cache.catalog);
    const next = { ...cache, meta: { ...(cache.meta || {}), updatedAt: new Date().toISOString() } };
    WORKSPACE_COLLECTIONS.forEach((name) => { next[name] = nextCollections[name]; });
    next.catalog = nextCatalog;
    cache = next;
    try {
      persistLocalCache();
    } catch (error) {
      cache = snapshot;
      recordError(error);
      throw error;
    }
    await runRemote(async () => {
      for (const name of WORKSPACE_COLLECTIONS) {
        if (JSON.stringify(previousCollections[name]) !== JSON.stringify(nextCollections[name])) {
          await diffCollection(name, previousCollections[name], nextCollections[name]);
        }
      }
      if (JSON.stringify(previousCatalog) !== JSON.stringify(nextCatalog)) await saveCatalogRemote(nextCatalog);
    });
    return { ok: true };
  }

  // ===== Progress & session =====
  function getProgress(userId) {
    const scope = String(userId || 'guest');
    const record = (peekCache().progress || []).find((item) => item.id === scope);
    return record ? normalizeProgress(record) : null;
  }

  async function saveProgress(userId, data) {
    if (!ready) await ensureReady();
    const record = normalizeProgress({ ...(data || {}), id: String(userId || 'guest') });
    const previous = cache.progress || [];
    const exists = previous.some((item) => item.id === record.id);
    const next = exists ? previous.map((item) => (item.id === record.id ? record : item)) : [...previous, record];
    applyLocalCollection('progress', next);
    await runRemote(() => (exists
      ? request('PUT', `/progress/${encodeURIComponent(record.id)}`, record)
      : request('POST', '/progress', record)));
    return clone(record);
  }

  function getSession() {
    const session = readJson(LEGACY.session);
    return session && typeof session === 'object' ? session : null;
  }

  function setSession(session) {
    if (!session) {
      try { global.localStorage.removeItem(LEGACY.session); return true; } catch { return false; }
    }
    return writeRaw(LEGACY.session, JSON.stringify(session));
  }

  function clearSession() {
    return setSession(null);
  }

  // ===== Domain helpers (API contract with modules của Người 2) =====
  async function getQuizQuestions() {
    if (!ready) await ensureReady();
    return clone(cache.quizQuestions || []);
  }

  async function getFlashcards() {
    if (!ready) await ensureReady();
    return clone(cache.flashcards || []);
  }

  async function getAiItems() {
    if (!ready) await ensureReady();
    return clone(cache.aiItems || []);
  }

  async function saveAiItem(item) {
    if (!ready) await ensureReady();
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw createError('VALIDATION', 'Mục AI không hợp lệ.');
    const record = clone(item);
    if (typeof record.id !== 'string' || !record.id) record.id = uid('ai');
    return upsert('aiItems', record);
  }

  async function deleteAiItem(id) {
    if (!ready) await ensureReady();
    const previous = cache.aiItems || [];
    const target = previous.find((item) => item.id === id);
    if (!target) return;
    applyLocalCollection('aiItems', previous.filter((item) => item.id !== id));
    await runRemote(() => request('DELETE', `/aiItems/${encodeURIComponent(id)}`).catch((error) => { if (error.code !== 'NOT_FOUND') throw error; }));
  }

  async function saveQuizResult(payload) {
    if (!ready) await ensureReady();
    const data = payload && typeof payload === 'object' ? clone(payload) : {};
    const session = getSession();
    const record = {
      ...data,
      id: typeof data.id === 'string' && data.id ? data.id : uid('qr'),
      userId: data.userId || (session && session.userId) || 'guest',
      createdAt: data.createdAt || new Date().toISOString()
    };
    return upsert('quizResults', record);
  }

  async function resetDemoData() {
    await ensureReady();
    const seed = normalizeDatabase(await loadSeed());
    if (mode === 'remote' && remoteBase) {
      await runRemote(async () => {
        for (const name of COLLECTIONS) {
          await diffCollection(name, cache[name] || [], seed[name] || []);
        }
        await saveCatalogRemote(seed.catalog);
      });
    }
    cache = seed;
    persistLocalCache();
    ready = true;
    emit('melodedu:api-ready', statusDetail());
    return statusDetail();
  }

  const MelodEduApiError = ApiError;

  const api = {
    version: API_VERSION,
    ApiError: MelodEduApiError,
    isApiError: (error) => error instanceof ApiError || !!(error && error.name === 'ApiError'),

    // vòng đời
    init,
    ensureReady,
    status: () => statusDetail(),

    // đọc (đồng bộ, dùng cache sau khi init)
    getAll,
    getById,
    getSingleton,
    getContent,
    getProgress,
    query,
    queryAsync,

    // ghi (Promise; local mode cập nhật cache + LocalStorage trước khi resolve)
    create,
    update,
    remove,
    upsert,
    replaceCollection,
    saveSingleton,
    saveWorkspace,
    saveProgress,

    // phiên đăng nhập (lưu theo thiết bị)
    getSession,
    setSession,
    clearSession,

    // hợp đồng với module Trực quan hóa / Mini-quiz / Trợ lý AI
    getQuizQuestions,
    getFlashcards,
    getAiItems,
    saveAiItem,
    deleteAiItem,
    saveQuizResult,

    // tiện ích
    resetDemoData,
    exportData: () => clone(peekCache()),
    normalizeText
  };

  global.MelodEduAPI = api;
  if (!global.API) global.API = api; // bí danh tương thích với các module gọi window.API
})(window);
