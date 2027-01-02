'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = (name) => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const putText = (selector, text) => { const el = $(selector); if (el) el.textContent = text; };
const putHtml = (selector, html) => { const el = $(selector); if (el) el.innerHTML = html; };
function applyProgressVars(root = document) { $$('[data-w]', root).forEach((el) => el.style.setProperty('--w', `${el.dataset.w}%`)); }
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const STORAGE_KEY = 'am-thanh-progress-v1';
const USERS_KEY = 'melodedu-users-v1';
const SESSION_KEY = 'melodedu-session-v1';
const CONTENT_KEY = 'melodedu-content-v1';
const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const SOLFEGE = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const PAGES = {
  home: { file: 'index.html', name: 'Tổng quan', kicker: 'PHÒNG TẬP CỦA BẠN' },
  feedback: { file: 'visitor-music-feedback.html', name: 'Góp ý thư viện', kicker: 'GÓP Ý THƯ VIỆN' },
  learn: { file: 'student-learning.html', name: 'Học nhạc', kicker: 'KIẾN THỨC ÂM NHẠC' },
  practice: { file: 'student-practice.html', name: 'Luyện giọng', kicker: 'THỰC HÀNH THANH NHẠC' },
  instruments: { file: 'student-instruments.html', name: 'Nhạc cụ ảo', kicker: 'KHÁM PHÁ ÂM NHẠC' },
  quiz: { file: 'student-quiz.html', name: 'Kiểm tra', kicker: 'GHI NHẬN KẾT QUẢ' },
  karaoke: { file: 'student-song-library.html', name: 'Karaoke', kicker: 'HÁT THEO NHẠC' },
  ear: { file: 'student-ear-training.html', name: 'Luyện tai & nhịp', kicker: 'NGHE & CẢM NHẬN' },
  'teacher-dashboard': { file: 'teacher-dashboard.html', name: 'Studio giáo viên', kicker: 'CÔNG CỤ GIẢNG DẠY', minRole: 'teacher' },
  'teacher-songs': { file: 'teacher-song-library.html', name: 'Thư viện bài hát', kicker: 'CÔNG CỤ GIẢNG DẠY', minRole: 'teacher' },
  'teacher-listening': { file: 'teacher-listening.html', name: 'Bài tập nghe', kicker: 'CÔNG CỤ GIẢNG DẠY', minRole: 'teacher' },
  'teacher-grading': { file: 'teacher-listening-grading.html', name: 'Chấm bài nộp', kicker: 'CÔNG CỤ GIẢNG DẠY', minRole: 'teacher' },
  'teacher-lessons': { file: 'teacher-lessons.html', name: 'Bài giảng nhạc lý', kicker: 'CÔNG CỤ GIẢNG DẠY', minRole: 'teacher' },
  'teacher-analysis': { file: 'teacher-class-analysis.html', name: 'Phân tích lớp', kicker: 'CÔNG CỤ GIẢNG DẠY', minRole: 'teacher' },
  'admin-users': { file: 'admin-user-management.html', name: 'Người dùng & lớp', kicker: 'QUẢN LÝ HỆ THỐNG', minRole: 'admin' },
  'admin-catalog': { file: 'admin-catalog-config.html', name: 'Danh mục thư viện', kicker: 'QUẢN LÝ HỆ THỐNG', minRole: 'admin' },
  'admin-classes': { file: 'admin-class-management.html', name: 'Lớp & phân công', kicker: 'QUẢN LÝ HỆ THỐNG', minRole: 'admin' }
};
const PAGE = PAGES[document.body.dataset.page] ? document.body.dataset.page : 'home';
window.PAGES = PAGES;
const ROLE_LABELS = { student: 'Học sinh', teacher: 'Giáo viên', admin: 'Quản trị viên' };
const TRACK_LABELS = { vocal: 'Thanh nhạc', piano: 'Piano', drums: 'Trống' };

let currentUser = null;
let progress = loadProgress();
Object.defineProperty(window, 'progress', { get: () => progress });
let currentLesson = Number.isInteger(progress.lastLesson) ? clamp(progress.lastLesson, 0, 5) : 0;
let learnTrack = 'vocal';
let practiceMode = 'single';
let currentInstrument = 'piano';
let toastTimer;
let quizState = { started: false, index: 0, selected: null, answers: [], finished: false };

function progressScope() { return currentUser && currentUser.id ? currentUser.id : 'guest'; }

function loadProgress() {
  const fallback = { completedLessons: [], practiceCount: 0, quizBest: 0, quizAttempts: [], lastLesson: 0, earBest: 0, earAttempts: 0, karaokeBest: 0, karaokeCount: 0 };
  try {
    const api = window.MelodEduAPI;
    const saved = api && typeof api.getProgress === 'function'
      ? api.getProgress(progressScope())
      : JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return fallback;
    const quizAttempts = Array.isArray(saved.quizAttempts)
      ? saved.quizAttempts.filter((attempt) => attempt && typeof attempt === 'object' && typeof attempt.date === 'string' && !Number.isNaN(new Date(attempt.date).getTime()) && Number.isInteger(attempt.score) && attempt.score >= 0 && attempt.score <= 10)
      : [];
    return {
      completedLessons: Array.isArray(saved.completedLessons) ? [...new Set(saved.completedLessons.filter((n) => Number.isInteger(n) && n >= 0 && n < 64))] : [],
      practiceCount: Number(saved.practiceCount) || 0,
      quizBest: clamp(Number(saved.quizBest) || 0, 0, 10),
      quizAttempts: quizAttempts.slice(0, 8).map(({ date, score }) => ({ date, score })),
      lastLesson: Number.isInteger(saved.lastLesson) ? clamp(saved.lastLesson, 0, 63) : 0,
      earBest: clamp(Number(saved.earBest) || 0, 0, 100),
      earAttempts: Number(saved.earAttempts) || 0,
      karaokeBest: clamp(Number(saved.karaokeBest) || 0, 0, 100),
      karaokeCount: Number(saved.karaokeCount) || 0
    };
  } catch {
    return fallback;
  }
}

function saveProgress() {
  const api = window.MelodEduAPI;
  if (api && typeof api.saveProgress === 'function') {
    const pending = api.saveProgress(progressScope(), progress);
    if (pending && typeof pending.catch === 'function') pending.catch(handleDataError);
    return pending;
  }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch { }
}

function reloadProgressForUser() {
  progress = loadProgress();
  currentLesson = Number.isInteger(progress.lastLesson) ? clamp(progress.lastLesson, 0, lessons.length - 1) : 0;
}

function handleDataError(error) {
  if (!error) return;
  const message = typeof error === 'string' ? error : (error.message || 'Không thể lưu dữ liệu.');
  showToast(`Chưa đồng bộ được dữ liệu: ${message} Dữ liệu vẫn được giữ trên thiết bị.`);
  renderApiStatusBanner(error);
}

function renderApiStatusBanner(error) {
  const main = $('#main-content');
  if (!main) return;
  const existing = $('#api-status-banner');
  const status = window.MelodEduAPI && typeof window.MelodEduAPI.status === 'function' ? window.MelodEduAPI.status() : null;
  const detail = error || (status && status.usingFallback ? status.lastError : null);
  if (!status || !status.usingFallback || !detail) { if (existing) existing.remove(); return; }
  const message = typeof detail === 'string' ? detail : (detail.message || 'Không kết nối được máy chủ dữ liệu.');
  const copy = `Không đồng bộ được với máy chủ dữ liệu (${message}) Đang dùng dữ liệu lưu trên thiết bị.`;
  if (existing) {
    const target = existing.querySelector('[data-api-banner-text]');
    if (target) target.textContent = copy;
    return;
  }
  const banner = document.createElement('p');
  banner.id = 'api-status-banner';
  banner.className = 'state-error';
  banner.setAttribute('role', 'alert');
  banner.innerHTML = `${icon('info')}<span><strong>Chế độ dự phòng.</strong> <span data-api-banner-text></span></span>`;
  banner.querySelector('[data-api-banner-text]').textContent = copy;
  main.prepend(banner);
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

function midiToFrequency(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function frequencyToNote(frequency) {
  const exact = 69 + 12 * Math.log2(frequency / 440);
  const midi = Math.round(exact);
  const cents = Math.round(1200 * Math.log2(frequency / midiToFrequency(midi)));
  return {
    midi,
    cents,
    name: `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`,
    solfege: SOLFEGE[((midi % 12) + 12) % 12]
  };
}

function noteLabel(midi) {
  const note = frequencyToNote(midiToFrequency(midi));
  return `${note.name} · ${note.solfege}`;
}

const lessons = [
  {
    title: 'Thanh nhạc là gì?',
    shortTitle: 'Thanh nhạc là gì?',
    category: 'CĂN BẢN',
    minutes: 6,
    description: 'Khám phá cách âm thanh được tạo ra và cảm nhận sự khác biệt giữa cao độ, âm lượng.',
    content: `
      <h3>Âm thanh bắt đầu từ rung động</h3>
      <p>Khi bạn hát, các dây thanh ở trong họng rung và làm không khí dao động. Dao động này truyền đến tai người nghe và được não cảm nhận thành <strong>âm thanh</strong>. Càng rung nhanh, âm thanh càng có vẻ cao.</p>
      <h3>Ba điều ta có thể nghe</h3>
      <div class="demo-grid">
        <div class="demo-tile"><strong>Cao độ</strong><small>Trầm ↔ cao</small></div>
        <div class="demo-tile"><strong>Âm lượng</strong><small>Nhỏ ↔ to</small></div>
        <div class="demo-tile"><strong>Màu sắc</strong><small>Giọng và nhạc cụ</small></div>
        <div class="demo-tile"><strong>Thời gian</strong><small>Dài ↔ ngắn</small></div>
      </div>
      <p class="lesson-followup">Piano và giọng hát có thể hát cùng một nốt, nhưng vẫn nghe khác nhau vì <strong>màu sắc âm thanh</strong>. Đó là lý do mỗi nhạc cụ có một cá tính riêng.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Nghe sự thay đổi của cao độ</strong><small>Bấm từng bậc để so sánh</small></div>
        <div class="pitch-ladder"><button class="pitch-step" data-midi="48"><i></i>C3</button><button class="pitch-step" data-midi="55"><i></i>G3</button><button class="pitch-step" data-midi="60"><i></i>C4</button><button class="pitch-step" data-midi="67"><i></i>G4</button><button class="pitch-step" data-midi="72"><i></i>C5</button></div>
      </div>
      <div class="lesson-callout">${icon('info')}<p><strong>Thử ngay:</strong> Hát “Ô” thật nhẹ, rồi hét “A” thật to. Bạn sẽ thấy âm lượng thay đổi nhiều hơn cao độ.</p></div>
    `
  },
  {
    title: 'Nốt nhạc & dòng khuông',
    shortTitle: 'Nốt và dòng khuông',
    category: 'ĐỌC NHẠC',
    minutes: 8,
    description: 'Làm quen với 5 đường kẻ, khuôn nhạc Sol và vị trí của những nốt đầu tiên.',
    content: `
      <h3>Nốt sống trên dòng khuông</h3>
      <p><strong>Dòng khuông</strong> gồm 5 đường kẻ song song. Vị trí của nốt trên các đường và các khoảng giữa đường quyết định nốt đó là gì. Khuôn nhạc đứng đầu giúp ta biết cách đọc hệ thống.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Khuôn nhạc Sol — các nốt trên đường</strong><small>Từ dưới lên: Mi Sol Si Re Fa</small></div>
        <svg class="lesson-staff" viewBox="0 0 600 165" role="img" aria-label="Các nốt E G B D F trên dòng khuông">
          <g class="staff-line"><line x1="30" y1="35" x2="570" y2="35"/><line x1="30" y1="50" x2="570" y2="50"/><line x1="30" y1="65" x2="570" y2="65"/><line x1="30" y1="80" x2="570" y2="80"/><line x1="30" y1="95" x2="570" y2="95"/></g>
          <text x="40" y="153">♪</text><text x="117" y="104">E4</text><text x="207" y="89">G4</text><text x="297" y="74">B4</text><text x="387" y="59">D5</text><text x="477" y="44">F5</text>
          <text class="music-note" x="115" y="101">♪</text><text class="music-note" x="205" y="86">♪</text><text class="music-note" x="295" y="71">♪</text><text class="music-note" x="385" y="56">♪</text><text class="music-note" x="475" y="41">♪</text>
        </svg>
      </div>
      <p>Các nốt nằm trong khoảng giữa hai đường là <strong>Fa, La, Do</strong>. Mẹo nhớ: dòng khuông từ dưới lên là <strong>E – G – B – D – F</strong> (Mi – Sol – Si – Re – Fa); khoảng giữa là <strong>F – A – C – E</strong>.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Kết nối vị trí với âm thanh</strong><small>Bấm nốt để nghe</small></div>
        <div class="demo-grid"><button data-midi="64">E4 · Mi</button><button data-midi="67">G4 · Sol</button><button data-midi="71">B4 · Si</button><button data-midi="74">D5 · Re</button></div>
      </div>
      <div class="lesson-callout">${icon('info')}<p><strong>Không cần học thuộc ngay.</strong> Hãy nhìn năm dòng, đếm từ dưới lên và nghe nốt. Kỹ năng đọc nhạc sẽ đến qua thời gian.</p></div>
    `
  },
  {
    title: 'Cao độ, nửa cung & quãng',
    shortTitle: 'Cao độ và quãng',
    category: 'CAO ĐỘ',
    minutes: 8,
    description: 'Hiểu khoảng cách giữa các nốt, quãng tám và cách nhận biết mình đang hát cao hay thấp.',
    content: `
      <h3>Mỗi bậc thang là một nốt</h3>
      <p>Trong âm nhạc phương Tây, khoảng cách nhỏ nhất giữa hai nốt cạnh nhau gọi là <strong>nửa cung</strong>. Từ Do sang Re là một cung; từ Mi sang Fa cũng chỉ là nửa cung vì không có phím đen ở giữa trên piano.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Một quãng tám</strong><small>C4 đến C5 — tần số gấp đôi</small></div>
        <div class="demo-grid"><button data-midi="60">C4</button><button data-midi="62">D4</button><button data-midi="64">E4</button><button data-midi="65">F4</button><button data-midi="67">G4</button><button data-midi="69">A4</button><button data-midi="71">B4</button><button data-midi="72">C5</button></div>
      </div>
      <h3>Quãng là khoảng cách giữa hai nốt</h3>
      <p>Đếm cả nốt đầu và nốt cuối: Do – Re là <strong>quãng 2</strong>, Do – Mi là <strong>quãng 3</strong>, Do – Sol là <strong>quãng 5</strong>. Do – Do cao hơn là <strong>quãng 8</strong>.</p>
      <div class="demo-grid two"><div class="demo-tile"><strong>Do → Sol</strong><small>Quãng 5 · hợp âm rộng</small></div><div class="demo-tile"><strong>Do → Do cao</strong><small>Quãng 8 · gấp đôi tần số</small></div></div>
      <div class="lesson-callout">${icon('mic')}<p><strong>Khi luyện hát:</strong> nốt thấp hơn mục tiêu sẽ hiện “Lệch thấp”, nốt cao hơn sẽ hiện “Lệch cao”. Hãy chỉnh âm lượng và độ căng cổ họng thật nhẹ.</p></div>
    `
  },
  {
    title: 'Nhịp & độ dài nốt',
    shortTitle: 'Nhịp và độ dài nốt',
    category: 'NHỊP ĐIỆU',
    minutes: 7,
    description: 'Cảm nhận nhịp 4/4, đếm phách và phân biệt nốt tròn, nửa, đứng, tám và mười sáu.',
    content: `
      <h3>Nhịp là nhịp tim của bài hát</h3>
      <p>Bạn có thể vỗ tay đều như tiếng đồng hồ để tạo ra <strong>nhịp</strong>. Trong chữ số nhịp <strong>4/4</strong>, số trên cho biết có 4 phách trong mỗi ô, số dưới cho biết một phách bằng nốt đứng.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Đếm thử 4 phách</strong><small>Hát “1 – 2 – 3 – 4” rồi lặp lại</small></div>
        <div class="demo-grid"><div class="demo-tile"><strong>1</strong><small>Phách mạnh</small></div><div class="demo-tile"><strong>2</strong><small>Phách nhẹ</small></div><div class="demo-tile"><strong>3</strong><small>Phách nhẹ</small></div><div class="demo-tile"><strong>4</strong><small>Phách nhẹ</small></div></div>
      </div>
      <h3>Nốt dài hay ngắn?</h3>
      <div class="demo-grid"><button data-beats="4">♩ 4 phách</button><button data-beats="2">♪ 2 phách</button><button data-beats="1">♫ 1 phách</button><button data-beats="0.5">♬ ½ phách</button></div>
      <p class="lesson-followup">Trong 4/4: <strong>nốt tròn</strong> kéo dài 4 phách, <strong>nốt đen</strong> 2 phách, <strong>nốt đứng</strong> 1 phách, <strong>nốt móc đơn</strong> nửa phách và <strong>nốt móc đôi</strong> một phần tư phách. Nốt ngắt giúp ta biết khi nào nên nghỉ.</p>
      <div class="lesson-callout">${icon('wave')}<p><strong>Thử với metronome:</strong> Mở mục Nhạc cụ ảo, đặt 60 BPM rồi vỗ tay theo từng phích. Tăng dần lên 80 BPM khi đã thấy dễ.</p></div>
    `
  },
  {
    title: 'Solfege & hợp âm đầu tiên',
    shortTitle: 'Solfege và hợp âm',
    category: 'HÁT GIAI ĐIỆU',
    minutes: 8,
    description: 'Hát Do Re Mi, hiểu cách gọi tên nốt và khám phá ba nốt tạo nên hợp âm Đô trưởng.',
    content: `
      <h3>Gọi tên nốt bằng giọng hát</h3>
      <p><strong>Solfege</strong> là cách gọi tên cao độ bằng các âm như Do, Re, Mi, Fa, Sol, La, Si. Cách này giúp ta nghe và nhớ giai điệu mà không phải nghĩ đến ký hiệu phức tạp.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Hát bậc thang âm nhạc</strong><small>Do · Re · Mi · Fa · Sol · La · Si · Do</small></div>
        <div class="demo-grid"><button data-midi="60">Do</button><button data-midi="62">Re</button><button data-midi="64">Mi</button><button data-midi="65">Fa</button><button data-midi="67">Sol</button><button data-midi="69">La</button><button data-midi="71">Si</button><button data-midi="72">Do</button></div>
      </div>
      <h3>Ba nốt tạo nên một hợp âm</h3>
      <p>Hợp âm Đô trưởng gồm <strong>Do – Mi – Sol</strong>, tương ứng C4 – E4 – G4. Khi ba nốt cùng vang lên, ta nghe thấy một âm thanh hòa quyện, có cảm giác ổn định.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Nghe các hợp âm quen thuộc</strong><small>Bấm để nghe cùng lúc</small></div>
        <div class="demo-grid"><button data-chord="C">C · Đô trưởng</button><button data-chord="G">G · Sol trưởng</button><button data-chord="Am">Am · La thứ</button><button data-chord="F">F · Fa trưởng</button></div>
      </div>
      <div class="lesson-callout">${icon('music')}<p><strong>Bài tập nhỏ:</strong> Hát “Do Mi Sol” bằng âm “Lu”. Nếu giọng bị đứt, hãi hãy hát chậm hơn và nghỉ giữa các nốt.</p></div>
    `
  },
  {
    title: 'Kỹ thuật hát cho người mới',
    shortTitle: 'Kỹ thuật hát cơ bản',
    category: 'THỰC HÀNH',
    minutes: 7,
    description: 'Thở bằng bụng, giữ tư thế thoải mái và luyện nốt mà không làm căng cổ họng.',
    content: `
      <h3>Thoải mái là nền tảng</h3>
      <ul><li>Đứng hoặc ngồi thẳng nhưng không cứng. Hai vai thả lỏng.</li><li>Hít vào bằng bụng: bụng nhẹ nở ra, vai không nâng lên.</li><li>Thở ra đều để giữ âm thanh, không thổi hết không khí ngay.</li><li>Hát với âm lượng vừa phải; đau hoặc khô họng là dấu hiệu cần nghỉ.</li></ul>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Bài tập thở 4 – 4</strong><small>Hít vào 4 giây, thở ra 4 giây</small></div>
        <button id="breathing-demo" data-demo-breathe>Bắt đầu bài tập thở</button>
        <p id="breathing-copy" class="breathing-copy">Thực hiện 3 vòng. Không cố gắng hít thật sâu.</p>
      </div>
      <h3>Nghe trước khi hát</h3>
      <p>Nghe nốt mẫu, hình dung âm thanh trong đầu rồi mới hát. Sau đó dùng phòng luyện giọng để xem mình đang lệch cao hay thấp. Chỉ cần sửa từng chút một; đừng cố nhảy qua nhiều nốt.</p>
      <div class="lesson-callout">${icon('headphones')}<p><strong>Một lịch luyện nhẹ:</strong> 5 phút khởi động, 10 phút luyện nốt, 5 phút hát giai điệu yêu thích và nghỉ ngơi khi cần.</p></div>
    `
  }
];

lessons.forEach((lesson) => { if (!lesson.track) lesson.track = 'vocal'; });

lessons.push(
  {
    track: 'piano', title: 'Làm quen với piano', shortTitle: 'Làm quen piano', category: 'PIANO', minutes: 6,
    description: 'Tư thế ngồi, số ngón tay và cách phân biệt phím trắng, phím đen.',
    content: `
      <h3>Ngồi đúng để chơi thoải mái</h3>
      <p>Ngồi thẳng lưng, vai thả lỏng, khuỷu tay ngang hoặc cao hơn phím một chút. Bàn tay khum nhẹ như đang cầm một quả bóng nhỏ — cổ tay không gồng, không sập xuống.</p>
      <h3>Số ngón tay</h3>
      <p>Mỗi ngón được đánh số từ 1 đến 5: <strong>1 = ngón cái</strong>, 2 = trỏ, 3 = giữa, 4 = áp út, 5 = út. Bản nhạc piano dùng các số này để chỉ ngón nào bấm phím nào.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Hai bàn tay — năm ngón</strong><small>Ngón cái là số 1</small></div>
        <div class="demo-grid"><div class="demo-tile"><strong>1</strong><small>Cái</small></div><div class="demo-tile"><strong>2</strong><small>Trỏ</small></div><div class="demo-tile"><strong>3</strong><small>Giữa</small></div><div class="demo-tile"><strong>4</strong><small>Áp út</small></div><div class="demo-tile"><strong>5</strong><small>Út</small></div></div>
      </div>
      <h3>Phím trắng và phím đen</h3>
      <p>Phím trắng là các nốt tự nhiên (Do Re Mi Fa Sol La Si). Phím đen nằm giữa, tạo các nốt thăng/giáng. Nhóm phím đen xếp theo cặp <strong>2 – 3</strong> lặp lại, giúp bạn định vị nốt nhanh.</p>
      <div class="lesson-callout">${icon('piano')}<p><strong>Thử ngay:</strong> Mở mục Nhạc cụ ảo, bấm các phím trắng và nghe cao độ tăng dần từ trái sang phải.</p></div>
    `
  },
  {
    track: 'piano', title: 'Tìm nốt & quãng tám', shortTitle: 'Tìm nốt trên phím', category: 'PIANO', minutes: 7,
    description: 'Định vị nốt Đô, quy luật nhóm phím đen và khái niệm quãng tám.',
    content: `
      <h3>Nốt Đô ở đâu?</h3>
      <p>Tìm nhóm <strong>2 phím đen</strong>. Phím trắng ngay bên trái nhóm 2 phím đen chính là <strong>Đô (C)</strong>. Từ đó, các phím trắng kế tiếp là Re, Mi, Fa, Sol, La, Si rồi lại Đô.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Bảy nốt tự nhiên</strong><small>Bấm để nghe</small></div>
        <div class="demo-grid"><button data-midi="60">C · Do</button><button data-midi="62">D · Re</button><button data-midi="64">E · Mi</button><button data-midi="65">F · Fa</button><button data-midi="67">G · Sol</button><button data-midi="69">A · La</button><button data-midi="71">B · Si</button><button data-midi="72">C · Do</button></div>
      </div>
      <h3>Quãng tám</h3>
      <p>Hai nốt Đô cách nhau 8 bậc (C4 → C5) gọi là <strong>quãng tám</strong>. Nốt cao hơn có tần số gấp đôi, nghe như "cùng một nốt" nhưng sáng hơn.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>So sánh hai Đô</strong><small>C4 và C5</small></div>
        <div class="demo-grid two"><button data-midi="60">C4 · 261 Hz</button><button data-midi="72">C5 · 523 Hz</button></div>
      </div>
      <div class="lesson-callout">${icon('info')}<p><strong>Mẹo:</strong> Đếm nhóm phím đen 2–3 để luôn tìm được Đô, dù bạn đang ở quãng nào trên đàn.</p></div>
    `
  },
  {
    track: 'piano', title: 'Hợp âm đầu tiên', shortTitle: 'Hợp âm piano', category: 'PIANO', minutes: 8,
    description: 'Bấm hợp âm Đô trưởng, Sol trưởng, La thứ và Fa trưởng bằng tay phải.',
    content: `
      <h3>Hợp âm là gì?</h3>
      <p>Hợp âm là <strong>ba nốt trở lên</strong> vang lên cùng lúc. Hợp âm trưởng nghe sáng, vui; hợp âm thứ nghe buồn, sâu lắng. Ba nốt cách nhau theo công thức tạo nên màu sắc đó.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Bốn hợp âm quen thuộc</strong><small>Bấm để nghe cùng lúc</small></div>
        <div class="demo-grid"><button data-chord="C">C · Đô trưởng</button><button data-chord="G">G · Sol trưởng</button><button data-chord="Am">Am · La thứ</button><button data-chord="F">F · Fa trưởng</button></div>
      </div>
      <h3>Thế tay cơ bản</h3>
      <p>Với hợp âm Đô trưởng (C–E–G), dùng ngón <strong>1 – 3 – 5</strong> của tay phải. Giữ các ngón khum đều, bấm dứt khoát rồi thả lỏng. Luyện chuyển giữa C và G thật chậm.</p>
      <div class="demo-grid two"><div class="demo-tile"><strong>C = Do Mi Sol</strong><small>Ngón 1 · 3 · 5</small></div><div class="demo-tile"><strong>G = Sol Si Re</strong><small>Ngón 1 · 3 · 5</small></div></div>
      <div class="lesson-callout">${icon('music')}<p><strong>Bài tập:</strong> Bấm C rồi G, mỗi hợp âm giữ 4 phách. Khi quen, thử đệm hát một bài đơn giản.</p></div>
    `
  },
  {
    track: 'piano', title: 'Đọc bản nhạc đơn giản', shortTitle: 'Đọc bản nhạc', category: 'PIANO', minutes: 8,
    description: 'Khóa Sol, vị trí nốt trên khuông và cách đọc nhịp để chơi một giai điệu nhỏ.',
    content: `
      <h3>Khuông nhạc và khóa Sol</h3>
      <p>Bản nhạc piano dùng <strong>khuông 5 dòng</strong>. Khóa Sol (𝄞) đứng đầu cho biết nốt Sol nằm trên dòng thứ 2. Từ đó suy ra các nốt khác bằng cách đếm lên/xuống.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Các nốt trên dòng</strong><small>Từ dưới lên: Mi Sol Si Re Fa</small></div>
        <svg class="lesson-staff" viewBox="0 0 600 165" role="img" aria-label="Các nốt E G B D F trên dòng khuông">
          <g class="staff-line"><line x1="30" y1="35" x2="570" y2="35"/><line x1="30" y1="50" x2="570" y2="50"/><line x1="30" y1="65" x2="570" y2="65"/><line x1="30" y1="80" x2="570" y2="80"/><line x1="30" y1="95" x2="570" y2="95"/></g>
          <text x="117" y="104">E4</text><text x="207" y="89">G4</text><text x="297" y="74">B4</text><text x="387" y="59">D5</text><text x="477" y="44">F5</text>
          <text class="music-note" x="115" y="101">♪</text><text class="music-note" x="205" y="86">♪</text><text class="music-note" x="295" y="71">♪</text><text class="music-note" x="385" y="56">♪</text><text class="music-note" x="475" y="41">♪</text>
        </svg>
      </div>
      <h3>Độ dài nốt</h3>
      <p>Nốt tròn = 4 phách, nốt trắng = 2, nốt đen = 1, nốt móc đơn = ½. Đọc từ trái sang phải, giữ đúng độ dài để giai điệu có nhịp điệu.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Nghe độ dài nốt</strong><small>Bấm để so sánh</small></div>
        <div class="demo-grid"><button data-beats="4">Tròn · 4</button><button data-beats="2">Trắng · 2</button><button data-beats="1">Đen · 1</button><button data-beats="0.5">Móc đơn · ½</button></div>
      </div>
      <div class="lesson-callout">${icon('book')}<p><strong>Luyện chậm:</strong> Đọc tên nốt trước, sau đó mới đặt tay lên phím. Tốc độ sẽ đến khi bạn đọc trôi chảy.</p></div>
    `
  },
  {
    track: 'drums', title: 'Bộ trống & cách cầm dùi', shortTitle: 'Bộ trống', category: 'TRỐNG', minutes: 6,
    description: 'Nhận biết trống lớn, snare, hi-hat, tom và cách cầm dùi thoải mái.',
    content: `
      <h3>Các bộ phận chính</h3>
      <ul><li><strong>Kick (trống lớn):</strong> âm trầm, đạp bằng chân, giữ phách mạnh.</li><li><strong>Snare:</strong> âm giòn, nằm giữa, tạo điểm nhấn phách 2 và 4.</li><li><strong>Hi-hat:</strong> hai lá chập vào nhau, giữ nhịp đều bằng tay.</li><li><strong>Tom:</strong> trống giai điệu, dùng cho fill và chuyển đoạn.</li></ul>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Nghe từng bộ phận</strong><small>Bấm để nghe</small></div>
        <div class="demo-grid"><button data-drum-demo="kick">Kick</button><button data-drum-demo="snare">Snare</button><button data-drum-demo="hihat">Hi-hat</button><button data-drum-demo="tom">Tom</button></div>
      </div>
      <h3>Cầm dùi</h3>
      <p>Cầm dùi bằng ngón cái và trỏ, các ngón còn lại đỡ nhẹ. Cổ tay thả lỏng, để dùi nảy tự nhiên sau mỗi cú đánh — không siết chặt.</p>
      <div class="lesson-callout">${icon('drum')}<p><strong>Thử ngay:</strong> Mở mục Nhạc cụ ảo → Trống, gõ các pad để cảm nhận âm sắc khác nhau.</p></div>
    `
  },
  {
    track: 'drums', title: 'Nhịp 4/4 cơ bản', shortTitle: 'Nhịp 4/4', category: 'TRỐNG', minutes: 7,
    description: 'Đếm 1–2–3–4, đặt kick và snare đúng phách để tạo nền nhịp vững.',
    content: `
      <h3>Bốn phách một ô</h3>
      <p>Nhịp 4/4 có 4 phách đều nhau. Phách 1 là mạnh nhất. Đếm to "1 – 2 – 3 – 4" và vỗ tay đều để cảm nhận.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Đếm phách</strong><small>Phách 1 mạnh hơn</small></div>
        <div class="demo-grid"><div class="demo-tile"><strong>1</strong><small>Mạnh</small></div><div class="demo-tile"><strong>2</strong><small>Nhẹ</small></div><div class="demo-tile"><strong>3</strong><small>Vừa</small></div><div class="demo-tile"><strong>4</strong><small>Nhẹ</small></div></div>
      </div>
      <h3>Kick và snare ở đâu?</h3>
      <p>Khởi đầu đơn giản: <strong>kick ở phách 1 và 3</strong>, <strong>snare ở phách 2 và 4</strong>. Đây là "xương sống" của rất nhiều bài hát.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Nghe nền nhịp cơ bản</strong><small>Kick 1·3 — Snare 2·4</small></div>
        <button data-drum-pattern="basic">Phát nhịp cơ bản</button>
      </div>
      <div class="lesson-callout">${icon('wave')}<p><strong>Luyện với metronome:</strong> Đặt 70 BPM, gõ kick/snare theo. Tăng dần tốc độ khi đã đều.</p></div>
    `
  },
  {
    track: 'drums', title: 'Pattern rock đầu tiên', shortTitle: 'Pattern rock', category: 'TRỐNG', minutes: 8,
    description: 'Kết hợp hi-hat đánh móc đơn, kick và snare thành một vòng lặp rock.',
    content: `
      <h3>Hi-hat giữ nhịp</h3>
      <p>Trong pattern rock, hi-hat đánh <strong>8 tiếng đều</strong> mỗi ô (đếm "1 và 2 và 3 và 4 và"). Tay phải giữ hi-hat, tay trái snare, chân phải kick.</p>
      <h3>Vòng lặp hoàn chỉnh</h3>
      <ul><li>Hi-hat: mọi tiếng "và" và phách chính.</li><li>Kick: phách 1 và 3 (thêm tiếng "và" của 3 để tạo hứng).</li><li>Snare: phách 2 và 4.</li></ul>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Nghe pattern rock</strong><small>Lặp 2 ô nhịp</small></div>
        <button data-drum-pattern="rock">Phát pattern rock</button>
      </div>
      <div class="lesson-callout">${icon('drum')}<p><strong>Tách từng tay:</strong> Luyện hi-hat riêng, rồi thêm kick, cuối cùng thêm snare. Ghép chậm trước khi tăng tốc.</p></div>
    `
  },
  {
    track: 'drums', title: 'Fill & chuyển đoạn', shortTitle: 'Fill trống', category: 'TRỐNG', minutes: 7,
    description: 'Dùng tom để tạo câu fill ngắn, báo hiệu chuyển sang đoạn mới.',
    content: `
      <h3>Fill là gì?</h3>
      <p><strong>Fill</strong> là câu trống ngắn chen vào cuối đoạn, giúp chuyển mượt sang phần tiếp theo. Fill thường chạy trên các tom từ cao xuống trầm.</p>
      <div class="lesson-demo">
        <div class="demo-heading"><strong>Nghe một câu fill</strong><small>Tom chạy xuống</small></div>
        <button data-drum-pattern="fill">Phát câu fill</button>
      </div>
      <h3>Giữ nhịp khi fill</h3>
      <p>Fill phải nằm đúng ô nhịp. Đếm thầm để biết khi nào kết thúc và quay lại pattern chính. Bắt đầu bằng fill 1 ô, 4 tiếng tom đều nhau.</p>
      <div class="lesson-callout">${icon('music')}<p><strong>Thử:</strong> Chơi pattern rock 3 ô, ô thứ 4 thay bằng fill rồi quay lại. Đó là cách chuyển đoạn tự nhiên.</p></div>
    `
  }
);

const chords = { C: [60, 64, 67], G: [55, 59, 62], Am: [57, 60, 64], F: [53, 57, 60] };

function trackLessons(track) { return lessons.map((lesson, index) => ({ lesson, index })).filter((entry) => entry.lesson.track === track); }

function renderProgress() {
  const completed = progress.completedLessons.length;
  const percent = Math.round(completed / lessons.length * 100);
  const setText = (selector, text) => { const el = $(selector); if (el) el.textContent = text; };
  const setHtml = (selector, html) => { const el = $(selector); if (el) el.innerHTML = html; };
  setHtml('#stat-lessons', `${completed} <em>/ ${lessons.length}</em>`);
  setText('#stat-practice', progress.practiceCount);
  setHtml('#stat-quiz', `${progress.quizAttempts.length ? progress.quizBest : '—'} <em>/ 10</em>`);
  const trackEntries = trackLessons(learnTrack);
  const trackDone = trackEntries.filter((entry) => progress.completedLessons.includes(entry.index)).length;
  setText('#learn-progress-label', `${trackDone} / ${trackEntries.length} bài ${TRACK_LABELS[learnTrack].toLowerCase()}`);
  setText('#journey-percent', `${percent}%`);
  const journeyBar = $('#journey-bar');
  if (journeyBar) journeyBar.style.setProperty('--w', `${percent}%`);
  setText('#journey-copy', completed === 0 ? 'Hoàn thành bài đầu tiên để bắt đầu.' : completed === lessons.length ? 'Bạn đã hoàn thành toàn bộ nền tảng!' : `Còn ${lessons.length - completed} bài để hoàn thiện kiến thức.`);
  const nextLesson = lessons.findIndex((_, index) => !progress.completedLessons.includes(index));
  const displayIndex = nextLesson === -1 ? 0 : nextLesson;
  setText('#continue-lesson-title', nextLesson === -1 ? 'Ôn lại từ đầu' : lessons[displayIndex].title);
  setText('#continue-lesson-category', `${TRACK_LABELS[lessons[displayIndex].track].toUpperCase()} · ${lessons[displayIndex].minutes} PHÚT`);
  setText('#continue-lesson-desc', lessons[displayIndex].description);
  setText('#continue-lesson-number', `${String(displayIndex + 1).padStart(2, '0')} / ${String(lessons.length).padStart(2, '0')}`);
  setText('#best-score', progress.quizAttempts.length ? progress.quizBest : '—');
  setHtml('#stat-karaoke', `${progress.karaokeCount ? progress.karaokeBest : '—'} <em>/ 100</em>`);
  setHtml('#stat-ear', `${progress.earAttempts ? progress.earBest : '—'} <em>/ 100</em>`);
}

function renderRoadmap() {
  const entries = trackLessons('vocal');
  $('#lesson-roadmap').innerHTML = entries.map(({ lesson, index }) => `
    <button class="roadmap-card ${progress.completedLessons.includes(index) ? 'completed' : ''}" data-lesson="${index}">
      <span class="roadmap-index">${progress.completedLessons.includes(index) ? icon('check') : String(index + 1).padStart(2, '0')}</span>
      <span class="roadmap-copy"><strong>${lesson.title}</strong><small>${lesson.category} · ${lesson.minutes} phút</small></span>${icon('chevron')}
    </button>
  `).join('');
}

function renderLessonList() {
  const entries = trackLessons(learnTrack);
  $('#lesson-list').innerHTML = `<div class="lesson-list">${entries.map(({ lesson, index }) => `
    <button class="lesson-list-item ${index === currentLesson ? 'active' : ''} ${progress.completedLessons.includes(index) ? 'completed' : ''}" data-lesson="${index}">
      <span class="lesson-number">${progress.completedLessons.includes(index) ? icon('check') : String(index + 1).padStart(2, '0')}</span>
      <span class="lesson-title"><strong>${lesson.title}</strong><small>${lesson.minutes} phút · ${lesson.category}</small></span>${icon('chevron')}
    </button>
  `).join('')}</div>`;
}

function renderLesson(index) {
  currentLesson = clamp(index, 0, lessons.length - 1);
  progress.lastLesson = currentLesson;
  saveProgress();
  const lesson = lessons[currentLesson];
  learnTrack = lesson.track;
  const completed = progress.completedLessons.includes(currentLesson);
  const entries = trackLessons(learnTrack);
  const position = entries.findIndex((entry) => entry.index === currentLesson);
  const prevIndex = position > 0 ? entries[position - 1].index : -1;
  const nextIndex = position < entries.length - 1 ? entries[position + 1].index : -1;
  $('#lesson-content').innerHTML = `
    <div class="lesson-hero"><span class="mini-label">${TRACK_LABELS[learnTrack].toUpperCase()} · BÀI ${String(position + 1).padStart(2, '0')} · ${lesson.category}</span><h2>${lesson.title}</h2><p>${lesson.description}</p><div class="lesson-meta"><span>${icon('clock')} ${lesson.minutes} phút đọc</span><span>${icon('wave')} Có ví dụ âm thanh</span></div></div>
    <div class="lesson-body">${lesson.content}</div>
    <div class="lesson-footer"><button class="button button-outline" data-lesson-nav="${prevIndex}" ${prevIndex === -1 ? 'disabled' : ''}>← Bài trước</button><button class="button lesson-complete-btn ${completed ? 'completed' : ''}" id="complete-lesson">${completed ? icon('check') + ' Đã hoàn thành' : icon('check') + 'Đánh dấu đã học'}</button><button class="button button-dark" data-lesson-nav="${nextIndex}" ${nextIndex === -1 ? 'disabled' : ''}>Bài tiếp ${icon('arrow')}</button></div>
  `;
  renderLessonList();
  renderTrackTabs();
}

function renderTrackTabs() {
  $$('[data-learn-track]').forEach((button) => {
    const active = button.dataset.learnTrack === learnTrack;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
}

function setLearnTrack(track) {
  if (!TRACK_LABELS[track]) return;
  learnTrack = track;
  const entries = trackLessons(track);
  const firstUncompleted = entries.find((entry) => !progress.completedLessons.includes(entry.index));
  renderLesson((firstUncompleted || entries[0]).index);
  renderProgress();
}

function canAccess(view) {
  if (view.startsWith('teacher')) return currentUser && (currentUser.role === 'teacher' || currentUser.role === 'admin');
  if (view.startsWith('admin')) return currentUser && currentUser.role === 'admin';
  return true;
}

function switchView(view, options = {}) {
  const meta = PAGES[view];
  if (!meta) return;
  if (!canAccess(view)) {
    showToast(view.startsWith('admin') ? 'Khu quản trị dành cho quản trị viên.' : 'Đăng nhập bằng tài khoản giáo viên để mở studio.');
    openAuthDialog();
    return;
  }
  const query = Number.isInteger(options.lesson) ? `?lesson=${options.lesson}` : '';
  const target = meta.file + query;
  if (target === PAGES[PAGE].file + location.search) {
    if (PAGE === 'learn' && Number.isInteger(options.lesson)) renderLesson(options.lesson);
    return;
  }
  location.href = target;
}

function currentView() { return PAGE; }

function refreshPage() {
  const meta = PAGES[PAGE];
  $('#page-name').textContent = meta.name;
  $('#page-kicker').textContent = meta.kicker;
  renderNav();
  applyAuthState();
  renderPageContent();
}

function renderAccessDenied() {
  const content = $('#page-content');
  const denied = $('#access-denied');
  if (content) content.hidden = true;
  if (denied) denied.hidden = false;
}

function renderPageContent() {
  const denied = $('#access-denied');
  const content = $('#page-content');
  if (PAGES[PAGE].minRole && !canAccess(PAGE)) { renderAccessDenied(); return; }
  if (content) content.hidden = false;
  if (denied) denied.hidden = true;
  if (PAGE === 'home') { renderProgress(); renderRoadmap(); }
  else if (PAGE === 'feedback') renderHomeFeedback();
  else if (PAGE === 'learn') {
    const requested = Number(new URLSearchParams(location.search).get('lesson'));
    renderLesson(Number.isInteger(requested) && requested >= 0 ? requested : currentLesson);
    renderProgress();
  } else if (PAGE === 'practice') {
    $('#note-selector').innerHTML = [60, 62, 64, 65, 67, 69, 71, 72].map((midi, index) => {
      const note = frequencyToNote(midiToFrequency(midi));
      return `<button class="note-chip ${index === 0 ? 'active' : ''}" data-midi="${midi}">${note.name}<small>${note.solfege}</small></button>`;
    }).join('');
    updateStageTarget();
    renderMelodyPreview();
  } else if (PAGE === 'instruments') { renderPiano(); renderDrums(); renderBeats(); }
  else if (PAGE === 'quiz') { renderProgress(); if (window.MelodEduQuiz) window.MelodEduQuiz.render(); else renderQuiz(); }
  else if (PAGE === 'karaoke') renderKaraoke();
  else if (PAGE === 'ear') renderEar();
  else if (PAGE.startsWith('teacher')) renderTeacher();
  else if (PAGE.startsWith('admin')) renderAdmin();
}

let audioContext = null;
let noiseBuffer = null;
let instrumentBus = null;
let instrumentVolume = 0.65;

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      showToast('Trình duyệt này chưa hỗ trợ âm thanh Web Audio.');
      return null;
    }
    audioContext = new AudioContextClass();
    instrumentBus = audioContext.createGain();
    instrumentBus.gain.value = instrumentVolume;
    instrumentBus.connect(audioContext.destination);
  }
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  return audioContext;
}

function playTone(midi, duration = 0.7, delay = 0, type = 'piano', volume = 0.16, output = null) {
  const context = ensureAudio();
  if (!context) return;
  const start = context.currentTime + delay;
  const gain = context.createGain();
  const oscillator = context.createOscillator();
  oscillator.type = type === 'piano' ? 'triangle' : type;
  oscillator.frequency.setValueAtTime(midiToFrequency(midi), start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), start + 0.012);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * 0.48), start + Math.min(duration * 0.5, 0.28));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(output || (type === 'piano' ? instrumentBus : context.destination));
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
  if (type === 'piano') {
    const harmonic = context.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(midiToFrequency(midi) * 2, start);
    harmonic.connect(gain);
    harmonic.start(start);
    harmonic.stop(start + duration + 0.03);
  }
}

function getNoiseBuffer(context) {
  if (!noiseBuffer) {
    noiseBuffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.6), context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

function playDrumSound(type) {
  const context = ensureAudio();
  if (!context) return;
  const start = context.currentTime;
  const gain = context.createGain();
  gain.connect(instrumentBus);
  if (type === 'kick' || type === 'tom') {
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(type === 'kick' ? 145 : 220, start);
    oscillator.frequency.exponentialRampToValueAtTime(type === 'kick' ? 48 : 95, start + 0.24);
    gain.gain.setValueAtTime(0.45, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
    oscillator.connect(gain);
    oscillator.start(start);
    oscillator.stop(start + 0.42);
  } else {
    const source = context.createBufferSource();
    source.buffer = getNoiseBuffer(context);
    const filter = context.createBiquadFilter();
    filter.type = type === 'snare' || type === 'clap' ? 'bandpass' : 'highpass';
    filter.frequency.value = type === 'snare' ? 1500 : type === 'clap' ? 1100 : type === 'openhat' ? 6200 : 7600;
    filter.Q.value = type === 'snare' || type === 'clap' ? 0.7 : 0.3;
    const duration = type === 'openhat' ? 0.34 : type === 'clap' ? 0.2 : 0.12;
    gain.gain.setValueAtTime(type === 'hihat' ? 0.14 : 0.24, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    source.start(start);
    source.stop(start + duration + 0.02);
    if (type === 'snare') {
      const body = context.createOscillator();
      const bodyGain = context.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(180, start);
      bodyGain.gain.setValueAtTime(0.08, start);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
      body.connect(bodyGain);
      bodyGain.connect(instrumentBus);
      body.start(start);
      body.stop(start + 0.12);
    }
  }
}

function playChord(name) {
  const notes = chords[name] || chords.C;
  notes.forEach((midi, index) => playTone(midi, 0.9, index * 0.018, 'piano', 0.12, instrumentBus));
  $$('#chord-buttons button').forEach((button) => button.classList.toggle('active', button.dataset.chord === name));
  setTimeout(() => $$('#chord-buttons button').forEach((button) => button.classList.remove('active')), 600);
}

let pianoOctave = 4;
let pianoBase = 60;
const pianoKeyMap = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12 };
const keyTimers = new Map();

function renderPiano() {
  pianoBase = (pianoOctave + 1) * 12;
  const whites = [0, 2, 4, 5, 7, 9, 11, 12];
  const blacks = [1, 3, 6, 8, 10];
  $('#piano-octave-label').textContent = `Quãng ${NOTE_NAMES[0]}${pianoOctave} – ${NOTE_NAMES[0]}${pianoOctave + 1}`;
  $('#piano-keyboard').innerHTML = whites.map((offset) => {
    const midi = pianoBase + offset;
    const shortcut = Object.keys(pianoKeyMap).find((key) => pianoKeyMap[key] === offset);
    return `<button class="piano-key white" data-midi="${midi}" aria-label="Nốt ${noteLabel(midi)}"><span class="key-note">${frequencyToNote(midiToFrequency(midi)).name}</span><kbd class="key-label">${shortcut.toUpperCase()}</kbd></button>`;
  }).join('') + blacks.map((offset) => {
    const midi = pianoBase + offset;
    const shortcut = Object.keys(pianoKeyMap).find((key) => pianoKeyMap[key] === offset);
    const whiteIndex = whites.filter((white) => white < offset).length;
    return `<button class="piano-key black pos-${whiteIndex}" data-midi="${midi}" aria-label="Nốt ${noteLabel(midi)}"><span class="key-note">${frequencyToNote(midiToFrequency(midi)).name}</span><kbd class="key-label">${shortcut.toUpperCase()}</kbd></button>`;
  }).join('');
  $('#octave-down').disabled = pianoOctave <= 3;
  $('#octave-up').disabled = pianoOctave >= 5;
}

function flashPianoKey(midi) {
  const key = $(`.piano-key[data-midi="${midi}"]`);
  if (!key) return;
  key.classList.add('active');
  clearTimeout(keyTimers.get(midi));
  keyTimers.set(midi, setTimeout(() => key.classList.remove('active'), 230));
}

function playPianoNote(midi, delay = 0) {
  playTone(midi, 0.9, delay, 'piano', 0.22, instrumentBus);
  if (!delay) flashPianoKey(midi); else setTimeout(() => flashPianoKey(midi), delay * 1000);
}

const drums = [
  { type: 'kick', name: 'Trống lớn', key: '1', icon: 'drum' },
  { type: 'snare', name: 'Trống snare', key: '2', icon: 'wave' },
  { type: 'clap', name: 'Vỗ tay', key: '3', icon: 'star' },
  { type: 'hihat', name: 'Hi-hat đóng', key: '4', icon: 'music' },
  { type: 'openhat', name: 'Hi-hat mở', key: '5', icon: 'wave' },
  { type: 'tom', name: 'Trống tom', key: '6', icon: 'drum' }
];

function renderDrums() {
  $('#drum-grid').innerHTML = drums.map((drum) => `<button class="drum-pad" data-drum="${drum.type}" aria-label="${drum.name}">${icon(drum.icon)}<strong>${drum.name}</strong><small>Phím ${drum.key}</small></button>`).join('');
}

function flashDrum(type) {
  const pad = $(`[data-drum="${type}"]`);
  if (!pad) return;
  pad.classList.add('active');
  setTimeout(() => pad.classList.remove('active'), 150);
}

function playDrum(type) {
  playDrumSound(type);
  flashDrum(type);
}

function setInstrument(instrument) {
  currentInstrument = instrument;
  $('#piano-panel').hidden = instrument !== 'piano';
  $('#drums-panel').hidden = instrument !== 'drums';
  $$('[data-instrument]').forEach((button) => {
    const active = button.dataset.instrument === instrument;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
}

const metronome = { running: false, bpm: 80, beats: 4, beat: 0, timer: null, taps: [] };

function setBpm(value) {
  const number = Number(value);
  metronome.bpm = clamp(Number.isFinite(number) ? Math.round(number) : 80, 40, 200);
  $('#bpm-number').value = metronome.bpm;
  $('#bpm-slider').value = metronome.bpm;
  if (metronome.running) {
    clearInterval(metronome.timer);
    metronome.timer = setInterval(() => metronomeTick(), 60000 / metronome.bpm);
  }
}

function renderBeats() {
  const wrap = $('#beat-indicators');
  if (!wrap) return;
  wrap.innerHTML = Array.from({ length: metronome.beats }, (_, index) => `<i class="${index === metronome.beat ? 'active' : ''}"></i>`).join('');
}

function metronomeTick() {
  const context = ensureAudio();
  if (!context) return;
  const accent = metronome.beat === 0 || (metronome.beats === 6 && metronome.beat === 3);
  playTone(accent ? 84 : 79, 0.07, 0, 'sine', accent ? 0.15 : 0.09, instrumentBus);
  renderBeats();
  metronome.beat = (metronome.beat + 1) % metronome.beats;
}

function startMetronome() {
  const context = ensureAudio();
  if (!context) return;
  metronome.running = true;
  metronome.beat = 0;
  metronomeTick();
  metronome.timer = setInterval(() => metronomeTick(), 60000 / metronome.bpm);
  $('#metronome-toggle').innerHTML = `${icon('stop')}<span>Dừng lại</span>`;
}

function stopMetronome() {
  metronome.running = false;
  clearInterval(metronome.timer);
  metronome.timer = null;
  metronome.beat = 0;
  renderBeats();
  putHtml('#metronome-toggle', `${icon('play')}<span>Bắt đầu</span>`);
}

function detectPitch(buffer, sampleRate = 44100) {
  const size = buffer.length;
  let energy = 0;
  for (let i = 0; i < size; i++) energy += buffer[i] * buffer[i];
  const rms = Math.sqrt(energy / size);
  if (rms < 0.008) return null;
  const half = Math.floor(size / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / 1200));
  const maxTau = Math.min(half - 1, Math.ceil(sampleRate / 65));
  if (maxTau <= minTau) return null;
  const yin = new Float32Array(maxTau + 2);
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    let difference = 0;
    for (let i = 0; i < size - tau; i++) {
      const delta = buffer[i] - buffer[i + tau];
      difference += delta * delta;
    }
    runningSum += difference;
    yin[tau] = runningSum === 0 ? 1 : difference * tau / runningSum;
  }
  let tau = -1;
  const threshold = 0.14;
  for (let i = minTau; i < maxTau; i++) {
    if (yin[i] < threshold) {
      while (i + 1 < maxTau && yin[i + 1] < yin[i]) i++;
      tau = i;
      break;
    }
  }
  if (tau === -1) {
    let minimum = 1;
    for (let i = minTau; i < maxTau; i++) {
      if (yin[i] < minimum) { minimum = yin[i]; tau = i; }
    }
  }
  if (tau < minTau || yin[tau] > 0.28) return null;
  const left = yin[tau - 1] || yin[tau];
  const center = yin[tau];
  const right = yin[tau + 1] || yin[tau];
  const denominator = 2 * (2 * center - left - right);
  const adjustment = denominator === 0 ? 0 : (right - left) / denominator;
  const betterTau = tau + clamp(adjustment, -0.5, 0.5);
  const frequency = sampleRate / betterTau;
  if (!Number.isFinite(frequency) || frequency < 65 || frequency > 1200) return null;
  return { frequency, clarity: clamp(1 - center, 0, 1), rms };
}

const mic = { active: false, requesting: false, stream: null, source: null, filter: null, analyser: null, context: null, buffer: null, raf: null, lastFrame: 0, lastSignal: 0, history: [] };
let livePitch = null;
let previousMidi = null;
let stableFrames = 0;
let exercise = null;
let countdownToken = 0;
let micRequestToken = 0;
let practicePreparing = false;
let practiceSession = 0;

function setTopbarMicStatus(state, text) {
  const indicator = $('#topbar-mic-status');
  if (!indicator) return;
  indicator.className = `topbar-mic-status${state ? ` ${state}` : ''}`;
  $('#topbar-mic-text').textContent = text;
}

async function startMic() {
  if (mic.active) return true;
  if (mic.requesting) return false;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    setMicError('Trình duyệt cần HTTPS và quyền truy cập micro để phân tích giọng.');
    return false;
  }
  const token = ++micRequestToken;
  let stream = null;
  mic.requesting = true;
  setTopbarMicStatus('', 'Đang kết nối…');
  const quickMicBtn = $('#quick-mic');
  if (quickMicBtn) quickMicBtn.disabled = true;
  try {
    const context = ensureAudio();
    if (!context) {
      setTopbarMicStatus('', 'Micro đang tắt');
      return false;
    }
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
    if (token !== micRequestToken) {
      stream.getTracks().forEach((track) => track.stop());
      return false;
    }
    mic.stream = stream;
    mic.context = context;
    mic.source = context.createMediaStreamSource(stream);
    mic.filter = context.createBiquadFilter();
    mic.filter.type = 'highpass';
    mic.filter.frequency.value = 65;
    mic.filter.Q.value = 0.7;
    mic.analyser = context.createAnalyser();
    mic.analyser.fftSize = 4096;
    mic.analyser.smoothingTimeConstant = 0;
    mic.source.connect(mic.filter);
    mic.filter.connect(mic.analyser);
    mic.buffer = new Float32Array(mic.analyser.fftSize);
    mic.active = true;
    mic.lastSignal = performance.now();
    mic.history = [];
    document.body.classList.add('listening');
    setTopbarMicStatus('connected', 'Micro đang hoạt động');
    const micStatusEl = $('#mic-status');
    if (micStatusEl) { micStatusEl.className = 'mic-status connected'; micStatusEl.innerHTML = '<span></span> Micro đang hoạt động'; }
    putText('#quick-mic-copy', 'Micro đã sẵn sàng. Hát “Oo” nhẹ và xem nốt hiển thị phía trên.');
    putHtml('#quick-mic', `${icon('stop')}<span>Tắt micro</span>`);
    $('#quick-mic')?.classList.add('listening');
    putHtml('#stage-feedback', `${icon('mic')}<span>Hát “Oo” nhẹ nhàng. Màn hình đang chờ tín hiệu.</span>`);
    mic.raf = requestAnimationFrame(pitchLoop);
    return true;
  } catch (error) {
    stream?.getTracks().forEach((track) => track.stop());
    if (token !== micRequestToken) return false;
    if (mic.stream && mic.stream !== stream) mic.stream.getTracks().forEach((track) => track.stop());
    [mic.source, mic.filter, mic.analyser].forEach((node) => { try { node?.disconnect(); } catch { } });
    cancelAnimationFrame(mic.raf);
    document.body.classList.remove('listening');
    Object.assign(mic, { active: false, requesting: false, stream: null, source: null, filter: null, analyser: null, buffer: null, raf: null });
    const denied = error?.name === 'NotAllowedError' || error?.name === 'SecurityError';
    setMicError(denied ? 'Bạn chưa cấp quyền micro. Mở cài đặt trang và cho phép micro rồi thử lại.' : 'Không thể mở micro. Hãy kiểm tra thiết bị và đóng ứng dụng khác đang dùng micro.');
    return false;
  } finally {
    if (token === micRequestToken) {
      mic.requesting = false;
      const quickMicFinally = $('#quick-mic');
      if (quickMicFinally) quickMicFinally.disabled = false;
    }
  }
}

function setMicError(message) {
  setTopbarMicStatus('error', 'Micro chưa sẵn sàng');
  const micStatusEl = $('#mic-status');
  if (micStatusEl) { micStatusEl.className = 'mic-status error'; micStatusEl.innerHTML = '<span></span> Micro chưa sẵn sàng'; }
  putText('#quick-mic-copy', message);
  putHtml('#stage-feedback', `${icon('info')}<span>${message}</span>`);
  showToast(message);
}

function stopMic() {
  micRequestToken++;
  mic.requesting = false;
  const quickMicBtn = $('#quick-mic');
  if (quickMicBtn) quickMicBtn.disabled = false;
  if (mic.stream) mic.stream.getTracks().forEach((track) => track.stop());
  if (mic.source) { try { mic.source.disconnect(); } catch { } }
  if (mic.filter) { try { mic.filter.disconnect(); } catch { } }
  if (mic.analyser) { try { mic.analyser.disconnect(); } catch { } }
  cancelAnimationFrame(mic.raf);
  Object.assign(mic, { active: false, stream: null, source: null, filter: null, analyser: null, buffer: null, raf: null });
  livePitch = null;
  previousMidi = null;
  stableFrames = 0;
  document.body.classList.remove('listening');
  setTopbarMicStatus('', 'Micro đang tắt');
  const micStatusEl = $('#mic-status');
  if (micStatusEl) { micStatusEl.className = 'mic-status'; micStatusEl.innerHTML = '<span></span> Micro chưa kết nối'; }
  putText('#quick-mic-copy', 'Hát “Oo” nhẹ nhàng. Chúng tôi sẽ giúp bạn nhận ra nốt đang hát.');
  putHtml('#quick-mic', `${icon('mic')}<span>Bật micro & thử</span>`);
  $('#quick-mic')?.classList.remove('listening');
  resetPitchDisplay();
}

function resetPitchDisplay() {
  putText('#live-note', '—');
  putText('#live-cents', '0 cent');
  putText('#live-frequency', '— Hz');
  putText('#nearest-note', '—');
  putText('#stability-label', 'Chờ hát');
  putText('#quick-note', '—');
  putText('#quick-frequency', 'Hz');
  const marker = $('#tuner-marker');
  if (marker) { marker.style.setProperty('--x', '50%'); marker.style.setProperty('--o', '.4'); }
  $('.pitch-stage')?.classList.remove('in-tune');
  drawWaveform(mic.buffer, false);
}

function drawWaveform(buffer, voiced) {
  const canvas = $('#waveform');
  if (!canvas) return;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(215,244,123,.07)';
  context.lineWidth = 1;
  for (let y = 15; y < canvas.height; y += 20) {
    context.beginPath(); context.moveTo(0, y); context.lineTo(canvas.width, y); context.stroke();
  }
  context.beginPath();
  context.moveTo(0, canvas.height / 2);
  context.lineTo(canvas.width, canvas.height / 2);
  context.stroke();
  if (!buffer) return;
  context.beginPath();
  context.strokeStyle = voiced ? '#d7f47b' : '#66796a';
  context.lineWidth = voiced ? 2 : 1.2;
  const step = buffer.length / canvas.width;
  for (let x = 0; x < canvas.width; x++) {
    const value = buffer[Math.floor(x * step)] || 0;
    const y = canvas.height / 2 + clamp(value * 2.7, -1, 1) * (canvas.height / 2 - 7);
    if (x === 0) context.moveTo(x, y); else context.lineTo(x, y);
  }
  context.stroke();
}

function updateLivePitch(result) {
  if (!result) {
    if (performance.now() - mic.lastSignal > 180) {
      livePitch = null;
      stableFrames = 0;
      resetPitchDisplay();
    }
    return;
  }
  mic.lastSignal = performance.now();
  mic.history.push(result.frequency);
  if (mic.history.length > 5) mic.history.shift();
  const sorted = [...mic.history].sort((a, b) => a - b);
  const frequency = sorted[Math.floor(sorted.length / 2)];
  const note = frequencyToNote(frequency);
  livePitch = { ...note, frequency, clarity: result.clarity };
  stableFrames = previousMidi === note.midi && Math.abs(note.cents) < 20 ? stableFrames + 1 : 1;
  previousMidi = note.midi;
  putText('#live-note', note.name);
  putText('#live-cents', `${note.cents > 0 ? '+' : ''}${note.cents} cent`);
  putText('#live-frequency', `${frequency.toFixed(1)} Hz`);
  putText('#nearest-note', note.name);
  putText('#stability-label', stableFrames >= 6 ? 'Rất tốt' : stableFrames >= 3 ? 'Đang ổn định' : 'Chưa ổn định');
  putText('#quick-note', note.name);
  putText('#quick-frequency', `${frequency.toFixed(0)} Hz`);
  const marker = $('#tuner-marker');
  if (marker) { marker.style.setProperty('--x', `${clamp(50 + note.cents / 2, 0, 100)}%`); marker.style.setProperty('--o', '1'); }
  $('.pitch-stage')?.classList.toggle('in-tune', Math.abs(note.cents) <= 35);
  if (!exercise) {
    const inTune = Math.abs(note.cents) <= 35;
    putHtml('#stage-feedback', `${icon(inTune ? 'check' : 'wave')}<span>${inTune ? `Rất gần ${note.name}. Hãy giữ âm thanh đều.` : `Bạn đang ${note.cents < 0 ? 'lệch thấp' : 'lệch cao'} ${Math.abs(note.cents)} cent so với ${note.name}.`}</span>`);
  }
}

function pitchLoop(timestamp) {
  if (!mic.active) return;
  if (timestamp - mic.lastFrame >= 40) {
    mic.lastFrame = timestamp;
    mic.analyser.getFloatTimeDomainData(mic.buffer);
    const result = detectPitch(mic.buffer, mic.context.sampleRate);
    updateLivePitch(result);
    drawWaveform(mic.buffer, Boolean(result));
    if (exercise) processExercise(performance.now());
  }
  mic.raf = requestAnimationFrame(pitchLoop);
}

function setPracticeRunning(running) {
  practicePreparing = running;
  const startBtn = $('#start-practice');
  const stopBtn = $('#stop-practice');
  if (startBtn) { startBtn.hidden = running; startBtn.disabled = false; }
  if (stopBtn) stopBtn.hidden = !running;
  const progressWrap = $('#practice-progress');
  if (progressWrap) progressWrap.hidden = !running;
  const resultWrap = $('#practice-result');
  if (resultWrap) resultWrap.hidden = true;
  ['#tolerance', '#hear-target', '#melody-select', '#hear-melody'].forEach((selector) => { const el = $(selector); if (el) el.disabled = running; });
  $$('#note-selector .note-chip').forEach((button) => { button.disabled = running; });
}

async function startPractice() {
  if (exercise || practicePreparing) { stopPractice(); return; }
  const session = ++practiceSession;
  const mode = practiceMode;
  setPracticeRunning(true);
  const ready = await startMic();
  if (session !== practiceSession) return;
  if (!ready) { setPracticeRunning(false); return; }
  if (mode === 'single') {
    const targetMidi = Number($('.note-chip.active')?.dataset.midi || 60);
    const tolerance = Number($('#tolerance').value);
    exercise = { mode, targetMidi, tolerance, start: performance.now(), samples: [] };
    $('#practice-progress-text').textContent = `Giữ nốt ${noteLabel(targetMidi)}`;
    $('#stage-mode').textContent = 'GIỮ NỐT · 3 GIÂY';
    $('#stage-feedback').innerHTML = `${icon('mic')}<span>Bắt đầu hát “Lu” và giữ nốt trong 3 giây.</span>`;
  } else {
    const token = ++countdownToken;
    $('#practice-progress-text').textContent = 'Chuẩn bị...';
    $('#practice-progress-bar').style.setProperty('--w', '0%');
    $('#practice-percent').textContent = '0%';
    for (let count = 3; count > 0; count--) {
      if (token !== countdownToken || session !== practiceSession) return;
      $('#stage-feedback').innerHTML = `${icon('music')}<span>Bắt đầu sau ${count}...</span>`;
      await new Promise((resolve) => setTimeout(resolve, 650));
    }
    if (token !== countdownToken || session !== practiceSession) return;
    const melody = melodies[$('#melody-select').value];
    const beatDuration = 60 / 80;
    let cursor = 0;
    const notes = melody.notes.map((entry) => {
      const note = { midi: entry.midi, start: cursor * beatDuration, duration: entry.beats * beatDuration, errors: 0, count: 0, score: null };
      cursor += entry.beats;
      return note;
    });
    exercise = { mode, notes, start: performance.now(), duration: cursor * beatDuration, current: -1 };
    $('#stage-mode').textContent = `${notes.length} NỐT · 80 BPM`;
    $('#stage-feedback').innerHTML = `${icon('music')}<span>Hát theo giai điệu. Bắt đầu bằng “Lu”.</span>`;
    $('#melody-preview').innerHTML = notes.map((note, index) => `<span data-step="${index}">${frequencyToNote(midiToFrequency(note.midi)).name}</span>`).join('');
  }
  $('#practice-progress-bar').style.setProperty('--w', '0%');
  $('#practice-percent').textContent = '0%';
}

function processExercise(now) {
  if (!exercise) return;
  const percent = clamp((now - exercise.start) / (exercise.mode === 'single' ? 3000 : exercise.duration) * 100, 0, 100);
  $('#practice-progress-bar').style.setProperty('--w', `${percent}%`);
  $('#practice-percent').textContent = `${Math.round(percent)}%`;
  if (exercise.mode === 'single') {
    if (livePitch) exercise.samples.push({ cents: livePitch.cents, target: livePitch.midi });
    if (now - exercise.start >= 3000) finishPractice();
    return;
  }
  const elapsed = (now - exercise.start) / 1000;
  let current = exercise.notes.findIndex((note) => elapsed >= note.start && elapsed < note.start + note.duration);
  if (elapsed >= exercise.duration) { finishPractice(); return; }
  if (current !== exercise.current && current >= 0) {
    exercise.current = current;
    const note = exercise.notes[current];
    $$('#melody-preview span').forEach((element, index) => element.classList.toggle('current', index === current));
    $('#stage-feedback').innerHTML = `${icon('music')}<span>Nốt ${current + 1}/${exercise.notes.length} · Hát ${noteLabel(note.midi)}</span>`;
  }
  if (current >= 0 && livePitch) {
    const note = exercise.notes[current];
    const targetFrequency = midiToFrequency(note.midi);
    note.errors += Math.abs(1200 * Math.log2(livePitch.frequency / targetFrequency));
    note.count++;
  }
}

function practiceResultMarkup(score, detail, good) {
  return `<div class="result-score"><strong>${Math.round(score)}<small class="score-unit">/100</small></strong><span>${good}</span></div><p>${detail}</p>`;
}

function finishPractice() {
  if (!exercise) return;
  const finished = exercise;
  exercise = null;
  setPracticeRunning(false);
  $('#practice-progress-bar').style.setProperty('--w', '100%');
  $('#practice-percent').textContent = '100%';
  progress.practiceCount++;
  saveProgress();
  renderProgress();
  let score = 0;
  let detail = '';
  let good = 'Cứ tiếp tục luyện tập';
  if (finished.mode === 'single') {
    const samples = finished.samples.filter((sample) => sample.target === finished.targetMidi);
    const expected = 3000 / 40;
    const coverage = clamp(samples.length / (expected * 0.65), 0, 1);
    const raw = samples.length ? samples.reduce((sum, sample) => sum + clamp(100 - Math.abs(sample.cents) / finished.tolerance * 100, 0, 100), 0) / samples.length : 0;
    const average = samples.length ? samples.reduce((sum, sample) => sum + Math.abs(sample.cents), 0) / samples.length : 0;
    score = Math.round(raw * coverage);
    good = score >= 85 ? 'Giọng rất ổn định' : score >= 70 ? 'Một lần luyện tốt' : score >= 50 ? 'Bạn đang tiến bộ' : 'Thử lại thật chậm';
    detail = samples.length ? `Sai lệch trung bình ${average.toFixed(0)} cent so với nốt mục tiêu. ${score >= 70 ? 'Giữ được nhịp thở và âm lượng đều là điểm mạnh.' : 'Hãy hát nhẹ hơn và giữ nốt lâu hơn.'}` : finished.samples.length ? 'Có tín hiệu giọng nhưng bạn chưa giữ đúng nốt mục tiêu. Nghe nốt mẫu rồi thử hát lại thật chậm.' : 'Chưa nhận được đủ tín hiệu giọng. Kiểm tra micro, giảm tiếng ồn và thử hát gần hơn một chút.';
  } else {
    const noteScores = finished.notes.map((note) => {
      const average = note.count ? note.errors / note.count : 999;
      note.score = note.count ? Math.round(clamp(100 - average / 35 * 100, 0, 100)) : 0;
      return note.score;
    });
    score = Math.round(noteScores.reduce((sum, value) => sum + value, 0) / noteScores.length);
    const hit = noteScores.filter((value) => value >= 60).length;
    good = score >= 85 ? 'Giai điệu rất trọn vẹn' : score >= 70 ? 'Bạn đã hát đúng nhịp' : score >= 50 ? 'Tiến bộ rõ rệt' : 'Luyện từng nốt trước';
    detail = `${hit}/${finished.notes.length} nốt đạt độ chính xác tốt. ${score >= 70 ? 'Hãy thử chọn một giai điệu mới.' : 'Nghe mẫu rồi hát chậm từng cụm 2–3 nốt trước khi ghép lại.'}`;
    $$('#melody-preview span').forEach((element, index) => {
      element.classList.remove('current');
      element.classList.add('done', noteScores[index] >= 60 ? 'good' : 'miss');
    });
  }
  $('#practice-result').innerHTML = practiceResultMarkup(score, detail, good);
  $('#practice-result').hidden = false;
  $('#stage-feedback').innerHTML = `${icon(score >= 70 ? 'check' : 'refresh')}<span>Bài luyện hoàn tất · ${Math.round(score)}/100 điểm</span>`;
}

function stopPractice() {
  practiceSession++;
  countdownToken++;
  if (exercise) finishPractice(); else setPracticeRunning(false);
  stopMic();
  $('#stage-feedback').innerHTML = `${icon('mic')}<span>Bật micro và hát “Oo” để xem giọng của bạn.</span>`;
}

const melodies = {
  scale: { notes: [60, 62, 64, 65, 67, 69, 71, 72].map((midi) => ({ midi, beats: 1 })) },
  frere: { notes: [
    { midi: 60, beats: 1 }, { midi: 62, beats: 1 }, { midi: 64, beats: 1 }, { midi: 60, beats: 1 },
    { midi: 60, beats: 1 }, { midi: 62, beats: 1 }, { midi: 64, beats: 1 }, { midi: 60, beats: 1 },
    { midi: 64, beats: 1 }, { midi: 65, beats: 1 }, { midi: 67, beats: 2 },
    { midi: 64, beats: 1 }, { midi: 65, beats: 1 }, { midi: 67, beats: 2 },
    { midi: 67, beats: .5 }, { midi: 69, beats: .5 }, { midi: 67, beats: .5 }, { midi: 65, beats: .5 },
    { midi: 64, beats: 1 }, { midi: 60, beats: 1 },
    { midi: 67, beats: .5 }, { midi: 69, beats: .5 }, { midi: 67, beats: .5 }, { midi: 65, beats: .5 },
    { midi: 64, beats: 1 }, { midi: 60, beats: 1 }, { midi: 60, beats: 1 }, { midi: 55, beats: 1 }, { midi: 60, beats: 2 }
  ] },
  rhythm: { notes: [
    { midi: 60, beats: 1 }, { midi: 60, beats: .5 }, { midi: 62, beats: .5 }, { midi: 64, beats: 1 },
    { midi: 64, beats: .5 }, { midi: 62, beats: .5 }, { midi: 65, beats: 1 }, { midi: 67, beats: 1 },
    { midi: 67, beats: .5 }, { midi: 69, beats: .5 }, { midi: 67, beats: .5 }, { midi: 65, beats: .5 },
    { midi: 64, beats: 1 }, { midi: 62, beats: 1 }, { midi: 60, beats: 2 }
  ] }
};

function renderMelodyPreview() {
  const melody = melodies[$('#melody-select').value];
  $('#melody-note-count').textContent = `${melody.notes.length} nốt`;
  $('#melody-preview').innerHTML = melody.notes.map((note, index) => `<span title="${noteLabel(note.midi)}">${frequencyToNote(midiToFrequency(note.midi)).name}</span>`).join('');
}

function playMelodyReference() {
  const melody = melodies[$('#melody-select').value];
  const beat = 60 / 80;
  let delay = 0.2;
  melody.notes.forEach((note) => {
    playTone(note.midi, note.beats * beat * 0.88, delay, 'sine', 0.1);
    delay += note.beats * beat;
  });
  $('#hear-melody').disabled = true;
  setTimeout(() => { $('#hear-melody').disabled = false; }, (delay + 0.2) * 1000);
}

function updateStageTarget() {
  const midi = Number($('.note-chip.active')?.dataset.midi || 60);
  $('#stage-target-name').textContent = practiceMode === 'single'
    ? frequencyToNote(midiToFrequency(midi)).name
    : 'Giai điệu';
}

function setPracticeMode(mode) {
  if (exercise || practicePreparing) stopPractice();
  practiceMode = mode;
  $$('[data-practice-mode]').forEach((button) => {
    const active = button.dataset.practiceMode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
  $('#single-controls').hidden = mode !== 'single';
  $('#melody-controls').hidden = mode !== 'melody';
  updateStageTarget();
  $('#stage-mode').textContent = mode === 'single' ? 'GIỮ NỐT · 3 GIÂY' : 'HÁT GIAI ĐIỆU · 80 BPM';
  $('#start-practice').innerHTML = `${icon('mic')}<span>Bật micro & bắt đầu</span>`;
  setPracticeRunning(false);
}

function playRhythm(beats) {
  const interval = 60000 / 80;
  for (let index = 0; index < beats * 2; index++) playTone(index % 2 === 0 ? 79 : 84, 0.06, index * interval / 2000, 'sine', 0.07);
}

function startBreathingDemo(button) {
  if (button.disabled) return;
  button.disabled = true;
  let round = 0;
  const copy = $('#breathing-copy');
  const step = () => {
    const phase = Math.floor(round / 4) % 2 === 0 ? 'Hít vào chậm...' : 'Thở ra đều...';
    const remaining = 4 - (round % 4);
    copy.textContent = `${phase} ${remaining} giây`;
    button.textContent = phase;
    round++;
    if (round <= 24) setTimeout(step, 1000);
    else {
      button.disabled = false;
      button.textContent = 'Bắt đầu bài tập thở';
      copy.textContent = 'Hoàn thành 3 vòng. Bạn có thể thấy cơ thể thư giãn hơn.';
    }
  };
  step();
}

const quizQuestions = [
  { topic: 'ÂM THANH', question: 'Điều gì tạo nên âm thanh?', options: ['Sự rung động', 'Ánh sáng', 'Màu sắc', 'Khoảng cách'], answer: 0, explanation: 'Âm thanh hình thành khi một vật thể rung động và làm môi trường xung quanh dao động.' },
  { topic: 'ĐỌC NHẠC', question: 'Trong khuôn nhạc Sol, 5 dòng khuông từ dưới lên là gì?', options: ['Do Re Mi Fa Sol', 'Mi Sol Si Re Fa', 'Fa La Do Mi Sol', 'Sol La Si Do Re'], answer: 1, explanation: 'Thứ tự nốt trên 5 dòng khuông từ dưới lên là E – G – B – D – F: Mi – Sol – Si – Re – Fa.' },
  { topic: 'CAO ĐỘ', question: 'C4 và C5 cách nhau bao nhiêu quãng?', options: ['Quãng 4', 'Quãng 5', 'Quãng 8', 'Quãng 12'], answer: 2, explanation: 'C4 đến C5 là một quãng tám. Tần số của C5 gấp đôi C4.' },
  { topic: 'NHỊP ĐIỆU', question: 'Trong chữ số nhịp 4/4, nốt tròn dài bao nhiêu phách?', options: ['1 phách', '2 phách', '4 phách', '8 phách'], answer: 2, explanation: 'Nốt tròn chiếm trọn một ô 4/4, tức 4 phách; nốt đen dài 2 phách và nốt đứng dài 1 phách.' },
  { topic: 'HỢP ÂM', question: 'Hợp âm Đô trưởng gồm những nốt nào?', options: ['Do – Mi – Sol', 'Do – Fa – La', 'Re – Fa – La', 'Sol – Si – Re'], answer: 0, explanation: 'Hợp âm C trưởng gồm C – E – G, tương ứng Do – Mi – Sol.' },
  { topic: 'NỬA CUNG', question: 'Cặp nốt nào chỉ cách nhau nửa cung?', options: ['Do – Re', 'Mi – Fa', 'Sol – La', 'La – Si'], answer: 1, explanation: 'Mi (E) sang Fa (F) là nửa cung; trên piano không có phím đen nằm giữa hai nốt này.' },
  { topic: 'KỸ THUẬT HÁT', question: 'Cách thở nào phù hợp khi hát?', options: ['Nâng vai thật cao', 'Thở nông bằng ngực', 'Hít bằng bụng, thả lỏng vai', 'Giữ hơi thật lâu'], answer: 2, explanation: 'Hít bằng bụng và thả lỏng vai giúp luồng khí đều, thoải mái và hạn chế căng cổ họng.' },
  { topic: 'TỰ CHẤM ĐIỂM', question: 'Bạn nhắm nốt A4 nhưng giọng đang cao hơn. Nên làm gì?', options: ['Hát to hơn', 'Hạ cao độ nhẹ nhàng', 'Hát nhanh hơn', 'Ngừng thở'], answer: 1, explanation: 'Khi tín hiệu cao hơn nốt mục tiêu, hãy giảm cao độ một chút, giữ âm lượng nhẹ và cổ họng thư giãn.' },
  { topic: 'ĐỌC NHẠC', question: 'Nốt F4 nằm ở đâu trong khuôn nhạc Sol?', options: ['Trên dòng thứ nhất', 'Trong khoảng dưới cùng', 'Trên dòng thứ năm', 'Ngoài dòng khuông'], answer: 1, explanation: 'Dưới dòng E4 là khoảng F4. Các khoảng giữa dòng từ dưới lên là F – A – C – E.' },
  { topic: 'THỰC HÀNH', question: 'Khi bắt đầu luyện hát, điều nào hợp lý nhất?', options: ['Hát thật to, thật lâu', 'Chỉ hát những nốt khó', 'Khởi động, nghe mẫu và hát nhẹ', 'So sánh với người khác'], answer: 2, explanation: 'Khởi động nhẹ, nghe nốt mẫu rồi hát với âm lượng vừa phải giúp bạn xây nền tảng an toàn và bền vững.' }
];

function renderQuizIntro() {
  const attempts = progress.quizAttempts.slice(0, 3);
  $('#quiz-app').innerHTML = `
    <div class="quiz-shell">
      <div class="quiz-intro">
        <div class="quiz-intro-main"><div><span class="mini-label">10 CÂU HỎI · KHOẢNG 5 PHÚT</span><h2>Một bài kiểm tra nhẹ,<br>không áp lực.</h2><p>Bạn sẽ trả lời các câu hỏi về âm thanh, nốt, nhịp và kỹ thuật hát. Mỗi câu đều có giải thích để bạn hiểu rõ hơn.</p><div class="quiz-intro-meta"><span>${icon('clipboard')} 10 câu hỏi</span><span>${icon('clock')} Không giới hạn thời gian</span></div><button class="button button-dark" id="quiz-start">Bắt đầu bài kiểm tra ${icon('arrow')}</button></div><div class="quiz-illustration">${icon('trophy')}</div></div>
        <div class="quiz-intro-footer"><span>Bạn có thể làm lại bất kỳ lúc nào.</span><span>Kết quả được chấm tự động.</span></div>
      </div>
      ${attempts.length ? `<div class="quiz-history"><h3>Những lần gần đây</h3><div class="history-row">${attempts.map((attempt) => `<div class="history-card"><small>${formatAttemptDate(attempt.date)}</small><strong>${attempt.score}/10</strong></div>`).join('')}</div></div>` : ''}
    </div>`;
}

function formatAttemptDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Lần trước';
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}

function startQuiz() {
  quizState = { started: true, index: 0, selected: null, answers: [], finished: false };
  renderQuiz();
}

function renderQuizQuestion() {
  const question = quizQuestions[quizState.index];
  $('#quiz-app').innerHTML = `
    <div class="quiz-shell"><div class="quiz-question-card">
      <div class="quiz-topline"><span>CÂU HỎI ${quizState.index + 1} / ${quizQuestions.length}</span><strong>${Math.round(quizState.index / quizQuestions.length * 100)}% hoàn thành</strong></div>
      <div class="progress-track"><span data-w="${quizState.index / quizQuestions.length * 100}"></span></div>
      <span class="quiz-question-topic">${question.topic}</span><h2>${question.question}</h2>
      <div class="quiz-options" role="group" aria-label="Chọn một đáp án">${question.options.map((option, index) => `<button class="quiz-option ${quizState.selected === index ? 'selected' : ''}" data-quiz-option="${index}" aria-pressed="${quizState.selected === index}"><span class="quiz-option-letter">${String.fromCharCode(65 + index)}</span><span>${option}</span></button>`).join('')}</div>
      <div class="quiz-question-footer"><span>${quizState.selected === null ? 'Chọn một đáp án để tiếp tục' : 'Bạn có thể đổi đáp án trước khi sang câu mới'}</span><button class="button button-dark" id="quiz-next">${quizState.index === quizQuestions.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'} ${icon('arrow')}</button></div>
    </div></div>`;
  applyProgressVars($('#quiz-app'));
}

function selectQuizOption(index) {
  quizState.selected = index;
  $$('.quiz-option').forEach((button) => {
    const selected = Number(button.dataset.quizOption) === index;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  $('.quiz-question-footer > span').textContent = 'Bạn có thể đổi đáp án trước khi sang câu mới';
}

function nextQuizQuestion() {
  if (quizState.selected === null) { showToast('Hãy chọn một đáp án trước khi tiếp tục.'); return; }
  const question = quizQuestions[quizState.index];
  quizState.answers.push({ selected: quizState.selected, correct: quizState.selected === question.answer });
  if (quizState.index === quizQuestions.length - 1) finishQuiz(); else {
    quizState.index++;
    quizState.selected = null;
    renderQuizQuestion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function finishQuiz() {
  const score = quizState.answers.filter((answer) => answer.correct).length;
  progress.quizBest = Math.max(progress.quizBest, score);
  progress.quizAttempts.unshift({ date: new Date().toISOString(), score });
  progress.quizAttempts = progress.quizAttempts.slice(0, 8);
  saveProgress();
  quizState.finished = true;
  renderProgress();
  const title = score >= 9 ? 'Bạn có một nền tảng rất vững!' : score >= 7 ? 'Bạn đã hiểu khá nhiều rồi.' : score >= 5 ? 'Một khởi đầu thật tốt.' : 'Hãy cùng ôn lại từng bước nhé.';
  const message = score >= 8 ? 'Những kiến thức cốt lõi đã rõ ràng. Tiếp tục luyện giọng để biến lý thuyết thành kỹ năng.' : 'Xem lại các câu chưa đúng và quay lại bài học tương ứng. Không cần vội — mỗi lần ôn lại là một bước tiến.';
  $('#quiz-app').innerHTML = `
    <div class="quiz-shell"><div class="quiz-results">
      <div class="quiz-result-hero"><div class="score-ring" id="score-ring"><span>${score}<small>/10</small></span></div><div><span class="mini-label">KẾT QUẢ CỦA BẠN</span><h2>${title}</h2><p>${message}</p></div></div>
      <h3 class="answer-review-title">Đáp án và giải thích</h3>
      ${quizQuestions.map((question, index) => {
        const answer = quizState.answers[index];
        const correct = answer?.correct;
        return `<div class="answer-review"><span class="answer-status ${correct ? 'correct' : 'wrong'}">${icon(correct ? 'check' : 'refresh')}</span><div><h4>${index + 1}. ${question.question}</h4><p>${correct ? '' : `Đáp án của bạn: <strong>${question.options[answer?.selected] || '—'}</strong>. `}Đáp án đúng: <strong>${question.options[question.answer]}</strong>. ${question.explanation}</p></div></div>`;
      }).join('')}
      <div class="quiz-result-actions"><button class="button button-dark" id="quiz-retry">${icon('refresh')} Làm lại bài kiểm tra</button><a class="button button-outline" href="student-practice.html">Luyện giọng ngay ${icon('arrow')}</a></div>
    </div></div>`;
  $('#score-ring').style.setProperty('--deg', `${score * 36}deg`);
}

function renderQuiz() {
  if (!quizState.started) renderQuizIntro();
  else if (quizState.finished) { }
  else renderQuizQuestion();
}

function openHelp() {
  const dialog = $('#help-dialog');
  if (!dialog.open) dialog.showModal();
}

// ===== Helpers =====
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(array) { return array[Math.floor(Math.random() * array.length)]; }
function shuffle(array) { const copy = [...array]; for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy; }
function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'M';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

// ===== Accounts & roles (local, per-device) =====
async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  if (window.crypto?.subtle) {
    try {
      const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 60000, hash: 'SHA-256' }, key, 256);
      return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch { }
  }
  let h = 0x811c9dc5; const s = `${salt}|${password}`;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `fnv-${(h >>> 0).toString(16)}`;
}
function randomSalt() {
  const a = new Uint8Array(16);
  if (window.crypto?.getRandomValues) crypto.getRandomValues(a);
  else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function uid(prefix = 'u') { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }
function loadUsers() {
  const api = window.MelodEduAPI;
  if (api && typeof api.getAll === 'function') return api.getAll('users');
  try { const u = JSON.parse(localStorage.getItem(USERS_KEY) || 'null'); return Array.isArray(u) ? u : []; } catch { return []; }
}
function saveUsers(users) {
  const api = window.MelodEduAPI;
  if (api && typeof api.replaceCollection === 'function') {
    const pending = api.replaceCollection('users', users);
    if (pending && typeof pending.catch === 'function') pending.catch(handleDataError);
    return pending;
  }
  try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch { }
}
function loadSession() {
  const api = window.MelodEduAPI;
  if (api && typeof api.getSession === 'function') return api.getSession();
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
}
function saveSession(session) {
  const api = window.MelodEduAPI;
  if (api && typeof api.setSession === 'function') return api.setSession(session);
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { }
}
function restoreSession() { const s = loadSession(); if (!s?.userId) return null; return loadUsers().find((u) => u.id === s.userId) || null; }

async function ensureSeedUsers() {
  let users = loadUsers();
  if (users.length) return users;
  const seed = [
    { name: 'Quản trị viên', email: 'admin@melodedu.vn', role: 'admin', password: 'admin123', className: '' },
    { name: 'Giáo viên demo', email: 'giaovien@melodedu.vn', role: 'teacher', password: 'giaovien123', className: 'Lớp A' }
  ];
  for (const s of seed) {
    const salt = randomSalt();
    users.push({ id: uid(), name: s.name, email: s.email, role: s.role, className: s.className || '', salt, hash: await hashPassword(s.password, salt), createdAt: new Date().toISOString() });
  }
  await saveUsers(users);
  return users;
}

async function registerUser({ name, email, password, role, className }) {
  const users = loadUsers();
  const cleanEmail = email.trim().toLowerCase();
  if (!name.trim()) throw new Error('Hãy nhập tên hiển thị.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Email chưa hợp lệ.');
  if (password.length < 6) throw new Error('Mật khẩu cần ít nhất 6 ký tự.');
  if (users.some((u) => u.email === cleanEmail)) throw new Error('Email này đã được đăng ký.');
  const salt = randomSalt();
  const user = { id: uid(), name: name.trim(), email: cleanEmail, role: role === 'teacher' ? 'teacher' : 'student', className: className || '', salt, hash: await hashPassword(password, salt), createdAt: new Date().toISOString() };
  users.push(user);
  await saveUsers(users);
  saveSession({ userId: user.id, at: Date.now() });
  return user;
}

async function loginUser(email, password) {
  const users = loadUsers();
  const cleanEmail = email.trim().toLowerCase();
  const user = users.find((u) => u.email === cleanEmail);
  if (!user) throw new Error('Không tìm thấy tài khoản với email này.');
  const hash = await hashPassword(password, user.salt);
  if (hash !== user.hash) throw new Error('Mật khẩu chưa đúng.');
  saveSession({ userId: user.id, at: Date.now() });
  return user;
}

function logoutUser() {
  if (window.MelodEduAPI && typeof window.MelodEduAPI.clearSession === 'function') window.MelodEduAPI.clearSession();
  else { try { localStorage.removeItem(SESSION_KEY); } catch { } }
  currentUser = null;
  reloadProgressForUser();
  closeDialogs();
  document.dispatchEvent(new CustomEvent('melodedu:authchange'));
  showToast('Đã đăng xuất.');
  if (PAGES[PAGE].minRole) { location.href = PAGES.home.file; return; }
  refreshPage();
}

function applyAuthState() {
  const btn = $('#account-button');
  if (btn) {
    if (currentUser) { btn.innerHTML = `<span class="avatar-initials">${escapeHtml(initials(currentUser.name))}</span>`; btn.setAttribute('aria-label', `Tài khoản: ${currentUser.name}`); btn.classList.add('signed-in'); }
    else { btn.innerHTML = icon('user'); btn.setAttribute('aria-label', 'Đăng nhập hoặc đăng ký'); btn.classList.remove('signed-in'); }
  }
  $$('[data-min-role]').forEach((el) => {
    const need = el.dataset.minRole;
    const ok = currentUser && (need === 'admin' ? currentUser.role === 'admin' : (currentUser.role === 'teacher' || currentUser.role === 'admin'));
    el.hidden = !ok;
  });
  const greeting = $('#home-greeting');
  if (greeting) greeting.textContent = currentUser ? `Chào ${currentUser.name.split(/\s+/).pop()}, buổi tập hôm nay.` : 'Buổi tập hôm nay.';
  renderHomeSubmissions();
}

// ===== Teacher content store =====
function defaultCatalog() { return { genres: ['Thiếu nhi', 'Dân ca', 'Cổ điển', 'Nhạc nhẹ'], levels: ['Cơ bản', 'Trung bình', 'Nâng cao'], classes: ['Lớp A', 'Lớp B'], classTeachers: {} }; }
function loadContent() {
  const api = window.MelodEduAPI;
  if (api && typeof api.getContent === 'function') return api.getContent();
  const base = { songs: [], listening: [], lessons: [], suggestions: [], submissions: [], catalog: defaultCatalog() };
  try {
    const c = JSON.parse(localStorage.getItem(CONTENT_KEY) || 'null');
    if (c && typeof c === 'object') {
      const cat = c.catalog && typeof c.catalog === 'object' ? c.catalog : {};
      const d = defaultCatalog();
      return {
        songs: Array.isArray(c.songs) ? c.songs : [],
        listening: Array.isArray(c.listening) ? c.listening : [],
        lessons: Array.isArray(c.lessons) ? c.lessons : [],
        suggestions: Array.isArray(c.suggestions) ? c.suggestions : [],
        submissions: Array.isArray(c.submissions) ? c.submissions : [],
        catalog: {
          genres: Array.isArray(cat.genres) && cat.genres.length ? cat.genres : d.genres,
          levels: Array.isArray(cat.levels) && cat.levels.length ? cat.levels : d.levels,
          classes: Array.isArray(cat.classes) && cat.classes.length ? cat.classes : d.classes,
          classTeachers: cat.classTeachers && typeof cat.classTeachers === 'object' && !Array.isArray(cat.classTeachers) ? cat.classTeachers : d.classTeachers
        }
      };
    }
  } catch { }
  return base;
}
function saveContent() {
  const api = window.MelodEduAPI;
  if (api && typeof api.saveWorkspace === 'function') {
    const pending = api.saveWorkspace(content);
    if (pending && typeof pending.catch === 'function') pending.catch(handleDataError);
    return pending;
  }
  try { localStorage.setItem(CONTENT_KEY, JSON.stringify(content)); } catch { }
}
let content = loadContent();

// ===== Karaoke =====
// Danh sách bài hát (kể cả 3 bài seed) được nạp từ tầng dữ liệu (db.json -> LocalStorage fallback).
function allSongs() { return [...content.songs]; }
function songWithTiming(song) {
  const beat = 60 / (song.bpm || 90);
  let cursor = 0;
  const notes = (song.notes || []).map((n) => { const o = { midi: Number(n.midi) || 60, beats: Number(n.beats) || 1, lyric: n.lyric || '♪', start: cursor * beat, duration: (Number(n.beats) || 1) * beat, errors: 0, count: 0 }; cursor += o.beats; return o; });
  let cc = 0;
  const chords = (song.chords || []).map((c) => { const o = { name: c.name || 'C', beats: Number(c.beats) || 4, start: cc * beat, duration: (Number(c.beats) || 4) * beat }; cc += o.beats; return o; });
  return { notes, chords, duration: cursor * beat, beat };
}

const karaoke = { playing: false, song: null, timed: null, startTime: 0, bus: null, nodes: [], raf: null, current: -1, guide: true, sing: true };
const libFilter = { q: '', genre: '', level: '' };
function visibleSongs() { return allSongs().filter((s) => !s.archived); }
function filteredSongs() {
  const api = window.MelodEduAPI;
  if (api && typeof api.query === 'function') {
    return api.query('songs', {
      q: libFilter.q,
      searchFields: ['title', 'artist'],
      filters: { archived: false, genre: libFilter.genre, level: libFilter.level },
      pageSize: 'all'
    }).items;
  }
  const q = libFilter.q.trim().toLowerCase();
  return visibleSongs().filter((s) => {
    if (q && !`${s.title} ${s.artist || ''}`.toLowerCase().includes(q)) return false;
    if (libFilter.genre && s.genre !== libFilter.genre) return false;
    if (libFilter.level && s.level !== libFilter.level) return false;
    return true;
  });
}

function renderKaraoke() {
  const songs = visibleSongs();
  if (!songs.length) { $('#karaoke-app').innerHTML = '<p class="teacher-empty">Thư viện đang trống hoặc mọi bài đã lưu trữ. Giáo viên hãy thêm / bỏ lưu trữ bài hát.</p>'; return; }
  if (!karaoke.song || !songs.find((s) => s.id === karaoke.song.id)) karaoke.song = songs[0];
  const song = karaoke.song;
  karaoke.timed = songWithTiming(song);
  $('#karaoke-app').innerHTML = `
    <div class="karaoke-layout">
      <div class="karaoke-stage">
        <div class="karaoke-stage-top"><span class="dark-label"><span class="live-dot"></span> SÂN KHẤU KARAOKE</span><span class="stage-target">NỐT <strong id="karaoke-target">—</strong></span><span class="stage-mode" id="karaoke-bpm">${song.bpm} BPM</span></div>
        <div class="karaoke-now"><span class="karaoke-current-lyric" id="karaoke-current-lyric">♪</span><span class="karaoke-live" id="karaoke-live">—</span></div>
        <div class="karaoke-lyrics" id="karaoke-lyrics">${karaoke.timed.notes.map((n, i) => `<span data-k="${i}">${escapeHtml(n.lyric)}</span>`).join('')}</div>
        <div class="karaoke-progress"><div class="progress-label"><span id="karaoke-progress-text">${escapeHtml(song.title)}</span><strong id="karaoke-percent">0%</strong></div><div class="progress-track"><span id="karaoke-progress-bar"></span></div></div>
        <div class="karaoke-result" id="karaoke-result" hidden aria-live="polite"></div>
      </div>
      <aside class="karaoke-controls">
        <div class="control-heading"><span class="mini-label">BÀI HÁT</span><h2>Hát theo nhạc đệm</h2></div>
        <label class="field-label" for="karaoke-select">Chọn bài</label>
        <select id="karaoke-select">${songs.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === song.id ? 'selected' : ''}>${escapeHtml(s.title)}${s.source === 'teacher' ? ' · giáo viên' : ''}</option>`).join('')}</select>
        <div class="karaoke-toggles">
          <label class="toggle-row"><input type="checkbox" id="karaoke-guide" ${karaoke.guide ? 'checked' : ''}><span>Giai điệu dẫn (nghe mẫu)</span></label>
          <label class="toggle-row"><input type="checkbox" id="karaoke-sing" ${karaoke.sing ? 'checked' : ''}><span>Hát & chấm điểm bằng micro</span></label>
        </div>
        <div class="practice-actions">
          <button class="button button-lime button-full" id="karaoke-play">${icon('play')}<span>Phát nhạc & hát</span></button>
          <button class="button button-ghost-dark button-full" id="karaoke-stop" hidden>${icon('stop')}<span>Dừng lại</span></button>
        </div>
        <div class="practice-tip">${icon('info')}<p>Chữ đang sáng là chỗ bạn hát. Nhạc đệm phát tự động; bật micro để được chấm cao độ từng nốt.</p></div>
        <div class="local-processing">${icon('lock')}<span>Giọng hát phân tích ngay trên thiết bị</span></div>
      </aside>
    </div>
    <div class="section-heading compact"><div><p class="eyebrow">THƯ VIỆN BÀI HÁT</p><h2>Chọn một bài để bắt đầu</h2></div><span class="section-note" id="library-count">${filteredSongs().length} bài</span></div>
    <div class="library-filters">
      <input class="text-input" id="library-search" type="search" placeholder="Tìm theo tên bài hoặc nghệ sĩ…" value="${escapeHtml(libFilter.q)}" aria-label="Tìm bài hát">
      <select id="library-genre" aria-label="Lọc theo thể loại"><option value="">Mọi thể loại</option>${content.catalog.genres.map((g) => `<option value="${escapeHtml(g)}" ${libFilter.genre === g ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('')}</select>
      <select id="library-level" aria-label="Lọc theo cấp độ"><option value="">Mọi cấp độ</option>${content.catalog.levels.map((l) => `<option value="${escapeHtml(l)}" ${libFilter.level === l ? 'selected' : ''}>${escapeHtml(l)}</option>`).join('')}</select>
    </div>
    <div class="karaoke-library" id="karaoke-library"></div>`;
  renderKaraokeLibrary();
}

function renderKaraokeLibrary() {
  const songs = filteredSongs();
  if ($('#library-count')) $('#library-count').textContent = `${songs.length} bài`;
  $('#karaoke-library').innerHTML = songs.length ? songs.map((s) => `
    <button class="song-card ${karaoke.song && s.id === karaoke.song.id ? 'active' : ''}" data-song="${escapeHtml(s.id)}">
      <span class="song-icon">${icon('music')}</span>
      <span class="song-copy"><strong>${escapeHtml(s.title)}</strong><small>${escapeHtml(s.artist || 'Không rõ')} · ${s.bpm} BPM · ${(s.notes || []).length} nốt</small><small class="song-meta">${escapeHtml(s.genre || 'Khác')} · ${escapeHtml(s.level || 'Cơ bản')}</small></span>
      <span class="song-badge ${s.source === 'teacher' ? 'teacher' : ''}">${s.source === 'teacher' ? 'Giáo viên' : 'Có sẵn'}</span>
    </button>`).join('') : '<p class="teacher-empty">Không có bài nào khớp bộ lọc. Thử từ khóa khác hoặc bỏ bớt thể loại / cấp độ.</p>';
}

function loadKaraokeSong(id) {
  stopKaraoke();
  const song = visibleSongs().find((s) => s.id === id) || visibleSongs()[0];
  if (!song) return;
  karaoke.song = song;
  karaoke.timed = songWithTiming(song);
  karaoke.current = -1;
  renderKaraoke();
}

function scheduleKaraokeTone(midi, start, duration, type, volume) {
  const ctx = audioContext;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(midiToFrequency(midi), start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain); gain.connect(karaoke.bus);
  osc.start(start); osc.stop(start + duration + 0.05);
  karaoke.nodes.push(osc);
}

async function startKaraoke() {
  if (karaoke.playing) { stopKaraoke(); return; }
  const song = karaoke.song;
  if (!song) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  karaoke.guide = $('#karaoke-guide').checked;
  karaoke.sing = $('#karaoke-sing').checked;
  if (karaoke.sing) await startMic();
  karaoke.timed = songWithTiming(song);
  karaoke.bus = ctx.createGain();
  karaoke.bus.gain.value = 0.9;
  karaoke.bus.connect(ctx.destination);
  karaoke.nodes = [];
  const t0 = ctx.currentTime + 0.25;
  karaoke.startTime = t0;
  karaoke.timed.chords.forEach((c) => (chords[c.name] || chords.C).forEach((m) => scheduleKaraokeTone(m, t0 + c.start, c.duration * 0.96, 'triangle', 0.04)));
  if (karaoke.guide) karaoke.timed.notes.forEach((n) => scheduleKaraokeTone(n.midi, t0 + n.start, n.duration * 0.9, 'sine', 0.075));
  karaoke.playing = true;
  karaoke.current = -1;
  $('#karaoke-play').hidden = true;
  $('#karaoke-stop').hidden = false;
  $('#karaoke-result').hidden = true;
  $('#karaoke-select').disabled = true;
  karaoke.raf = requestAnimationFrame(karaokeLoop);
}

function karaokeLoop() {
  if (!karaoke.playing) return;
  const elapsed = audioContext.currentTime - karaoke.startTime;
  const dur = karaoke.timed.duration;
  const pct = clamp(elapsed / dur * 100, 0, 100);
  $('#karaoke-progress-bar').style.setProperty('--w', `${pct}%`);
  $('#karaoke-percent').textContent = `${Math.round(pct)}%`;
  const cur = karaoke.timed.notes.findIndex((n) => elapsed >= n.start && elapsed < n.start + n.duration);
  if (cur !== karaoke.current && cur >= 0) {
    karaoke.current = cur;
    const n = karaoke.timed.notes[cur];
    $('#karaoke-current-lyric').textContent = n.lyric;
    $('#karaoke-target').textContent = frequencyToNote(midiToFrequency(n.midi)).name;
    $$('#karaoke-lyrics span').forEach((el, i) => el.classList.toggle('current', i === cur));
  }
  if (cur >= 0 && livePitch && karaoke.sing) {
    const n = karaoke.timed.notes[cur];
    n.errors += Math.abs(1200 * Math.log2(livePitch.frequency / midiToFrequency(n.midi)));
    n.count++;
  }
  if (livePitch) $('#karaoke-live').textContent = livePitch.name;
  if (elapsed >= dur) { finishKaraoke(); return; }
  karaoke.raf = requestAnimationFrame(karaokeLoop);
}

function finishKaraoke() {
  const notes = karaoke.timed.notes;
  let score = 0;
  if (karaoke.sing) {
    const scores = notes.map((n) => n.count ? Math.round(clamp(100 - (n.errors / n.count) / 40 * 100, 0, 100)) : 0);
    score = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    $$('#karaoke-lyrics span').forEach((el, i) => { el.classList.remove('current'); el.classList.add('done', scores[i] >= 60 ? 'good' : 'miss'); });
    progress.karaokeBest = Math.max(progress.karaokeBest, score);
  }
  progress.karaokeCount++;
  saveProgress();
  renderProgress();
  stopKaraokeAudio();
  karaoke.playing = false;
  $('#karaoke-play').hidden = false;
  $('#karaoke-stop').hidden = true;
  $('#karaoke-select').disabled = false;
  $('#karaoke-result').hidden = false;
  lastResult = karaoke.sing ? { kind: 'karaoke', title: karaoke.song.title, score, detail: `${notes.length} nốt · ${karaoke.song.bpm} BPM` } : null;
  $('#karaoke-result').innerHTML = (karaoke.sing
    ? `<div class="result-score"><strong>${score}<small class="score-unit">/100</small></strong><span>${score >= 85 ? 'Hát rất tốt!' : score >= 70 ? 'Khá ổn định' : score >= 50 ? 'Đang tiến bộ' : 'Thử lại chậm hơn'}</span></div><p>Điểm tính theo độ khớp cao độ từng nốt. Các chữ xanh là nốt bạn hát đúng, chữ cam là nốt cần luyện lại.</p>`
    : `<div class="result-score"><strong>♪<small class="score-unit"> xong</small></strong><span>Đã phát hết bài</span></div><p>Bật “Hát & chấm điểm bằng micro” để được nhận điểm cao độ giọng hát của bạn.</p>`)
    + (lastResult && currentUser && currentUser.role === 'student' ? `<div class="practice-actions"><button class="button button-outline" id="karaoke-submit">${icon('check')} Nộp bài cho giáo viên</button></div>` : '');
}

function stopKaraokeAudio() {
  karaoke.nodes.forEach((o) => { try { o.stop(); } catch { } });
  karaoke.nodes = [];
  if (karaoke.bus) { try { karaoke.bus.disconnect(); } catch { } karaoke.bus = null; }
  cancelAnimationFrame(karaoke.raf);
}

function stopKaraoke() {
  stopKaraokeAudio();
  karaoke.playing = false;
  if ($('#karaoke-play')) $('#karaoke-play').hidden = false;
  if ($('#karaoke-stop')) $('#karaoke-stop').hidden = true;
  if ($('#karaoke-select')) $('#karaoke-select').disabled = false;
}

// ===== Ear training & rhythm =====
const ear = { started: false, mode: 'interval', index: 0, total: 8, questions: [], answers: [], finished: false, selected: null, rhythm: null };
const INTERVALS = [{ s: 2, n: 'Quãng 2' }, { s: 3, n: 'Quãng 3 thứ' }, { s: 4, n: 'Quãng 3 trưởng' }, { s: 5, n: 'Quãng 4' }, { s: 7, n: 'Quãng 5' }, { s: 12, n: 'Quãng 8' }];

function makeEarQuestion(mode) {
  if (mode === 'interval') {
    const root = pick([57, 60, 62, 64, 65, 67]);
    const correct = pick(INTERVALS);
    const distractors = shuffle(INTERVALS.filter((i) => i.s !== correct.s)).slice(0, 3);
    const options = shuffle([correct, ...distractors]).map((i) => i.n);
    return { type: 'interval', prompt: 'Nghe hai nốt liên tiếp. Khoảng cách giữa chúng là quãng nào?', options, answer: options.indexOf(correct.n), root, semi: correct.s, explanation: `Hai nốt cách nhau ${correct.s} nửa cung, tương ứng ${correct.n}.` };
  }
  if (mode === 'chord') {
    const root = pick([57, 60, 62, 64, 65]);
    const major = Math.random() < 0.5;
    const options = ['Trưởng (vui, sáng)', 'Thứ (buồn, sâu)'];
    return { type: 'chord', prompt: 'Nghe hợp âm. Hợp âm này mang màu sắc trưởng hay thứ?', options, answer: major ? 0 : 1, root, major, explanation: major ? 'Hợp âm trưởng có quãng 3 trưởng (4 nửa cung) từ nốt gốc, nghe sáng và vui.' : 'Hợp âm thứ có quãng 3 thứ (3 nửa cung) từ nốt gốc, nghe buồn và sâu lắng.' };
  }
  const root = pick([60, 62, 64, 65, 67, 69, 71, 72]);
  const name = frequencyToNote(midiToFrequency(root)).name;
  const pool = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
  const options = shuffle([name, ...shuffle(pool.filter((p) => p !== name)).slice(0, 3)]);
  return { type: 'note', prompt: 'Nghe một nốt. Đó là nốt nào?', options, answer: options.indexOf(name), root, explanation: `Nốt vừa phát là ${name} (${frequencyToNote(midiToFrequency(root)).solfege}).` };
}

function playEarQuestion(q) {
  if (q.type === 'interval') { playTone(q.root, 0.6, 0, 'sine', 0.15); playTone(q.root + q.semi, 0.75, 0.65, 'sine', 0.15); }
  else if (q.type === 'chord') { const third = q.major ? 4 : 3; [0, third, 7].forEach((s, i) => playTone(q.root + s, 1.0, i * 0.02, 'piano', 0.12, instrumentBus)); }
  else playTone(q.root, 0.9, 0, 'sine', 0.16);
}

function renderEar() {
  const modes = [['interval', 'Nghe quãng'], ['chord', 'Nghe hợp âm'], ['note', 'Đoán nốt'], ['rhythm', 'Gõ nhịp'], ['custom', 'Bài giáo viên']];
  $('#ear-app').innerHTML = `
    <div class="ear-modes segmented" role="tablist" aria-label="Chọn dạng luyện tai">${modes.map(([id, label]) => `<button class="segment ${ear.mode === id ? 'active' : ''}" role="tab" aria-selected="${ear.mode === id}" data-ear-mode="${id}">${label}</button>`).join('')}</div>
    <div id="ear-body"></div>`;
  if (ear.mode === 'rhythm') renderRhythm();
  else if (!ear.started || ear.finished) renderEarIntro();
  else renderEarQuestion();
}

function renderEarIntro() {
  const customCount = content.listening.length;
  const isCustom = ear.mode === 'custom';
  const disabled = isCustom && customCount === 0;
  $('#ear-body').innerHTML = `
    <div class="quiz-shell"><div class="quiz-intro"><div class="quiz-intro-main">
      <div><span class="mini-label">${isCustom ? `${customCount} BÀI CỦA GIÁO VIÊN` : '8 CÂU · TỰ CHẤM ĐIỂM'}</span>
      <h2>${ear.mode === 'interval' ? 'Nghe ra khoảng cách giữa hai nốt.' : ear.mode === 'chord' ? 'Phân biệt hợp âm trưởng và thứ.' : ear.mode === 'note' ? 'Nhận diện nốt nhạc bằng tai.' : 'Bài tập nghe do giáo viên biên soạn.'}</h2>
      <p>${isCustom ? 'Các bài nghe được giáo viên tạo trong studio. Nghe âm thanh rồi chọn đáp án đúng.' : 'Mỗi câu sẽ phát một âm thanh. Nghe kỹ rồi chọn đáp án. Bạn có thể nghe lại nhiều lần trước khi trả lời.'}</p>
      <div class="quiz-intro-meta"><span>${icon('headphones')} Nên dùng tai nghe</span><span>${icon('refresh')} Nghe lại thoải mái</span></div>
      <button class="button button-dark" id="ear-start" ${disabled ? 'disabled' : ''}>${disabled ? 'Chưa có bài giáo viên' : `Bắt đầu luyện ${icon('arrow')}`}</button></div>
      <div class="quiz-illustration">${icon('headphones')}</div>
    </div><div class="quiz-intro-footer"><span>Điểm cao nhất: ${progress.earBest}/100</span><span>Đã luyện: ${progress.earAttempts} lần</span></div></div></div>`;
}

function startEar() {
  const total = ear.mode === 'custom' ? Math.min(8, content.listening.length) : 8;
  if (ear.mode === 'custom') {
    ear.questions = shuffle(content.listening).slice(0, total).map((item) => ({ type: 'custom', prompt: item.prompt || item.title, options: item.options, answer: item.answer, custom: item, explanation: item.explanation || `Đáp án đúng: ${item.options[item.answer]}.` }));
  } else {
    ear.questions = Array.from({ length: total }, () => makeEarQuestion(ear.mode));
  }
  ear.started = true; ear.finished = false; ear.index = 0; ear.answers = []; ear.selected = null;
  renderEarQuestion();
}

function renderEarQuestion() {
  const q = ear.questions[ear.index];
  $('#ear-body').innerHTML = `
    <div class="quiz-shell"><div class="quiz-question-card">
      <div class="quiz-topline"><span>CÂU ${ear.index + 1} / ${ear.questions.length}</span><strong>${Math.round(ear.index / ear.questions.length * 100)}%</strong></div>
      <div class="progress-track"><span data-w="${ear.index / ear.questions.length * 100}"></span></div>
      <span class="quiz-question-topic">${ear.mode === 'custom' ? 'BÀI GIÁO VIÊN' : ear.mode === 'interval' ? 'QUÃNG' : ear.mode === 'chord' ? 'HỢP ÂM' : 'NỐT NHẠC'}</span>
      <h2>${escapeHtml(q.prompt)}</h2>
      <button class="button button-outline ear-replay" id="ear-replay">${icon('volume')} Nghe lại âm thanh</button>
      <div class="quiz-options" role="group" aria-label="Chọn đáp án">${q.options.map((opt, i) => `<button class="quiz-option ${ear.selected === i ? 'selected' : ''}" data-ear-option="${i}" aria-pressed="${ear.selected === i}"><span class="quiz-option-letter">${String.fromCharCode(65 + i)}</span><span>${escapeHtml(opt)}</span></button>`).join('')}</div>
      <div class="quiz-question-footer"><span>${ear.selected === null ? 'Nghe rồi chọn một đáp án' : 'Có thể đổi đáp án trước khi sang câu mới'}</span><button class="button button-dark" id="ear-next">${ear.index === ear.questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp'} ${icon('arrow')}</button></div>
    </div></div>`;
  applyProgressVars($('#ear-body'));
  playEarQuestion(q);
}

function playCustomAudio(item) {
  const root = Number(item.root) || 60;
  if (item.kind === 'interval') { playTone(root, 0.6, 0, 'sine', 0.15); playTone(root + (Number(item.value) || 4), 0.75, 0.65, 'sine', 0.15); }
  else if (item.kind === 'chord') { const third = item.value === 'minor' ? 3 : 4; [0, third, 7].forEach((s, i) => playTone(root + s, 1.0, i * 0.02, 'piano', 0.12, instrumentBus)); }
  else playTone(root, 0.9, 0, 'sine', 0.16);
}

function nextEar() {
  if (ear.selected === null) { showToast('Hãy chọn một đáp án trước.'); return; }
  const q = ear.questions[ear.index];
  ear.answers.push({ selected: ear.selected, correct: ear.selected === q.answer });
  if (ear.index === ear.questions.length - 1) finishEar();
  else { ear.index++; ear.selected = null; renderEarQuestion(); }
}

function finishEar() {
  const correct = ear.answers.filter((a) => a.correct).length;
  const score = Math.round(correct / ear.questions.length * 100);
  progress.earBest = Math.max(progress.earBest, score);
  progress.earAttempts++;
  saveProgress(); renderProgress();
  ear.finished = true;
  $('#ear-body').innerHTML = `
    <div class="quiz-shell"><div class="quiz-results">
      <div class="quiz-result-hero"><div class="score-ring" id="ear-score-ring"><span>${score}<small>/100</small></span></div><div><span class="mini-label">KẾT QUẢ LUYỆN TAI</span><h2>${score >= 85 ? 'Tai nghe rất tinh!' : score >= 60 ? 'Bạn nghe khá tốt.' : 'Cứ luyện dần sẽ tiến bộ.'}</h2><p>Đúng ${correct}/${ear.questions.length} câu. Nghe lại các câu chưa đúng để ghi nhớ âm thanh.</p></div></div>
      <h3 class="answer-review-title">Đáp án và giải thích</h3>
      ${ear.questions.map((q, i) => { const a = ear.answers[i]; const ok = a?.correct; return `<div class="answer-review"><span class="answer-status ${ok ? 'correct' : 'wrong'}">${icon(ok ? 'check' : 'refresh')}</span><div><h4>${i + 1}. ${escapeHtml(q.prompt)}</h4><p>${ok ? '' : `Bạn chọn: <strong>${escapeHtml(q.options[a?.selected] || '—')}</strong>. `}Đáp án đúng: <strong>${escapeHtml(q.options[q.answer])}</strong>. ${escapeHtml(q.explanation || '')}</p></div></div>`; }).join('')}
      <div class="quiz-result-actions"><button class="button button-dark" id="ear-retry">${icon('refresh')} Luyện lại</button><a class="button button-outline" href="student-song-library.html">Sang karaoke ${icon('arrow')}</a>${currentUser && currentUser.role === 'student' ? `<button class="button button-lime" id="ear-submit">${icon('check')} Nộp bài</button>` : ''}</div>
    </div></div>`;
  lastResult = { kind: 'ear', title: `Luyện tai · ${ear.mode}`, score, detail: `${correct}/${ear.questions.length} câu đúng` };
  $('#ear-score-ring').style.setProperty('--deg', `${score * 3.6}deg`);
}

function stopEar() {
  if (ear.rhythm) { clearTimeout(ear.rhythm.timer); cancelAnimationFrame(ear.rhythm.raf); ear.rhythm = null; }
}

// Rhythm tap game
function renderRhythm() {
  $('#ear-body').innerHTML = `
    <div class="quiz-shell"><div class="rhythm-card">
      <span class="mini-label">GÕ THEO NHỊP</span>
      <h2>Cảm nhận phách đều</h2>
      <p>Nghe 8 tiếng gõ đều nhau và bấm nút (hoặc phím Space) đúng mỗi tiếng. Điểm dựa trên độ khớp thời gian của bạn.</p>
      <div class="rhythm-beats" id="rhythm-beats">${Array.from({ length: 8 }, (_, i) => `<i data-b="${i}"></i>`).join('')}</div>
      <button class="button button-lime rhythm-tap" id="rhythm-tap" disabled>${icon('target')}<span>Gõ vào đây</span></button>
      <div class="rhythm-status" id="rhythm-status">Bấm “Bắt đầu” để nghe nhịp.</div>
      <div class="practice-actions"><button class="button button-dark button-full" id="rhythm-start">${icon('play')}<span>Bắt đầu</span></button></div>
      <div class="rhythm-result" id="rhythm-result" hidden></div>
    </div></div>`;
}

function startRhythm() {
  stopEar();
  const ctx = ensureAudio();
  if (!ctx) return;
  const bpm = 90, count = 8, beat = 60 / bpm;
  const t0 = ctx.currentTime + 0.6;
  const expected = Array.from({ length: count }, (_, i) => t0 + i * beat);
  ear.rhythm = { bpm, count, expected, taps: [], start: t0, beat, timer: null, raf: null, done: false };
  expected.forEach((t, i) => { const osc = ctx.createOscillator(); const g = ctx.createGain(); osc.type = 'sine'; osc.frequency.value = i === 0 ? 880 : 660; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.14, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); osc.connect(g); g.connect(instrumentBus); osc.start(t); osc.stop(t + 0.12); });
  $('#rhythm-start').disabled = true;
  $('#rhythm-tap').disabled = false;
  $('#rhythm-result').hidden = true;
  $('#rhythm-status').textContent = 'Gõ theo từng tiếng...';
  const loop = () => {
    if (!ear.rhythm) return;
    const now = ctx.currentTime;
    const idx = expected.findIndex((t) => now >= t - 0.05 && now < t + beat * 0.5);
    $$('#rhythm-beats i').forEach((el, i) => el.classList.toggle('active', i === idx));
    if (now > expected[count - 1] + beat) { finishRhythm(); return; }
    ear.rhythm.raf = requestAnimationFrame(loop);
  };
  ear.rhythm.raf = requestAnimationFrame(loop);
}

function tapRhythm() {
  if (!ear.rhythm || ear.rhythm.done) return;
  ear.rhythm.taps.push(audioContext.currentTime);
  const btn = $('#rhythm-tap');
  btn.classList.add('tapped');
  setTimeout(() => btn.classList.remove('tapped'), 120);
}

function finishRhythm() {
  const r = ear.rhythm;
  if (!r) return;
  r.done = true;
  cancelAnimationFrame(r.raf);
  const offsets = r.taps.map((tap) => {
    let best = Infinity;
    r.expected.forEach((t) => { best = Math.min(best, Math.abs(tap - t)); });
    return best;
  });
  const coverage = clamp(r.taps.length / r.count, 0, 1);
  const avg = offsets.length ? offsets.reduce((a, b) => a + b, 0) / offsets.length : 1;
  const accuracy = clamp(1 - avg / (r.beat * 0.5), 0, 1);
  const score = Math.round(accuracy * coverage * 100);
  progress.earBest = Math.max(progress.earBest, score);
  progress.earAttempts++;
  saveProgress(); renderProgress();
  $('#rhythm-tap').disabled = true;
  $('#rhythm-start').disabled = false;
  $('#rhythm-status').textContent = 'Hoàn thành!';
  $('#rhythm-result').hidden = false;
  lastResult = { kind: 'rhythm', title: 'Gõ theo nhịp', score, detail: `${r.taps.length}/${r.count} tiếng · lệch ${(avg * 1000).toFixed(0)} ms` };
  $('#rhythm-result').innerHTML = `<div class="result-score"><strong>${score}<small class="score-unit">/100</small></strong><span>${score >= 85 ? 'Nhịp rất chắc!' : score >= 60 ? 'Khá đều' : 'Thử lại chậm hơn'}</span></div><p>Bạn gõ ${r.taps.length}/${r.count} tiếng, lệch trung bình ${(avg * 1000).toFixed(0)} ms. Hãy thả lỏng và gõ đều theo tiếng click.</p>`
    + (currentUser && currentUser.role === 'student' ? `<div class="practice-actions"><button class="button button-outline" id="rhythm-submit">${icon('check')} Nộp bài cho giáo viên</button></div>` : '');
  ear.rhythm = null;
}

// ===== Teacher studio =====
function renderTeacher() {
  const tabs = [['teacher-dashboard', 'Tổng quan'], ['teacher-songs', 'Thư viện bài hát'], ['teacher-listening', 'Bài tập nghe'], ['teacher-grading', 'Chấm bài nộp'], ['teacher-lessons', 'Bài giảng nhạc lý'], ['teacher-analysis', 'Phân tích lớp']];
  $('#teacher-app').innerHTML = `
    <nav class="teacher-tabs segmented" aria-label="Công cụ giáo viên">${tabs.map(([id, label]) => `<a class="segment ${PAGE === id ? 'active' : ''}" href="${PAGES[id].file}" ${PAGE === id ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    <div id="teacher-body"><p class="state-loading" role="status">Đang tải…</p></div>`;
  if (PAGE === 'teacher-songs') renderTeacherSongs();
  else if (PAGE === 'teacher-listening') renderTeacherListening();
  else if (PAGE === 'teacher-lessons') renderTeacherLessons();
  else if (PAGE === 'teacher-grading') renderTeacherGrading();
  else if (PAGE === 'teacher-analysis') renderTeacherAnalysis();
  else renderTeacherDashboard();
}

function renderTeacherSongs() {
  const teacherBody = $('#teacher-body');
  if (!teacherBody) return;
  teacherBody.innerHTML =`
    <div class="teacher-grid">
      <div class="teacher-list-panel">
        <div class="teacher-list-head"><span>BÀI HÁT ĐÃ TẠO (${content.songs.length})</span><button class="button button-lime" id="song-new">${icon('star')} Thêm bài</button></div>
        <div class="teacher-list" id="song-list">${content.songs.length ? content.songs.map((s) => `<div class="teacher-item ${s.archived ? 'archived' : ''}"><span><strong>${escapeHtml(s.title)}${s.archived ? ' <em class="status-badge archived">Lưu trữ</em>' : ''}</strong><small>${s.bpm} BPM · ${(s.notes || []).length} nốt · ${escapeHtml(s.genre || 'Khác')} · ${escapeHtml(s.level || 'Cơ bản')}</small></span><span class="teacher-item-actions"><button class="icon-button" data-song-edit="${escapeHtml(s.id)}" aria-label="Sửa">${icon('refresh')}</button><button class="icon-button" data-song-archive="${escapeHtml(s.id)}" aria-label="${s.archived ? 'Bỏ lưu trữ' : 'Lưu trữ'}">${icon(s.archived ? 'play' : 'lock')}</button><button class="icon-button" data-song-delete="${escapeHtml(s.id)}" aria-label="Xóa">${icon('stop')}</button></span></div>`).join('') : '<p class="teacher-empty">Chưa có bài hát nào. Thêm bài để học sinh hát karaoke.</p>'}</div>
      </div>
      <div class="teacher-editor" id="song-editor"></div>
    </div>`;
  renderSongEditor(null);
}

function renderSongEditor(song) {
  const editing = !!song;
  const notesText = song ? (song.notes || []).map((n) => `${n.lyric} ${n.midi} ${n.beats}`).join('\n') : 'Ánh 60 1\nsao 60 1\nnhỏ 67 1\nlấp 67 1\nlánh 69 1\ntrời 69 1\ncao 67 2';
  const chordsText = song ? (song.chords || []).map((c) => `${c.name} ${c.beats}`).join('\n') : 'C 4\nG 4';
  $('#song-editor').innerHTML = `
    <div class="control-heading"><span class="mini-label">${editing ? 'SỬA BÀI HÁT' : 'BÀI HÁT MỚI'}</span><h2>${editing ? escapeHtml(song.title) : 'Soạn bài karaoke'}</h2></div>
    <label class="field-label" for="song-title">Tên bài hát</label>
    <input class="text-input" id="song-title" type="text" value="${editing ? escapeHtml(song.title) : ''}" placeholder="Ví dụ: Ánh sao nhỏ">
    <label class="field-label" for="song-artist">Tác giả / nguồn</label>
    <input class="text-input" id="song-artist" type="text" value="${editing ? escapeHtml(song.artist || '') : ''}" placeholder="Dân ca, nhạc sĩ...">
    <label class="field-label" for="song-bpm">Tốc độ (BPM)</label>
    <input class="text-input" id="song-bpm" type="number" min="40" max="200" value="${editing ? song.bpm : 90}">
    <div class="editor-row">
      <span><label class="field-label" for="song-genre">Thể loại</label><select id="song-genre">${content.catalog.genres.map((g) => `<option value="${escapeHtml(g)}" ${editing && song.genre === g ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('')}</select></span>
      <span><label class="field-label" for="song-level">Cấp độ</label><select id="song-level">${content.catalog.levels.map((l) => `<option value="${escapeHtml(l)}" ${editing && song.level === l ? 'selected' : ''}>${escapeHtml(l)}</option>`).join('')}</select></span>
    </div>
    <label class="field-label" for="song-notes">Giai điệu + lời — mỗi dòng: <code>chữ nốt số_phách</code></label>
    <textarea class="text-input code-area" id="song-notes" rows="7" spellcheck="false">${escapeHtml(notesText)}</textarea>
    <label class="field-label" for="song-chords">Nhạc đệm — mỗi dòng: <code>tên_hợp_âm số_phách</code> (C, G, Am, F)</label>
    <textarea class="text-input code-area" id="song-chords" rows="3" spellcheck="false">${escapeHtml(chordsText)}</textarea>
    <p class="editor-hint">Nốt dùng số MIDI: 60 = C4 (Do), 62 = D4, 64 = E4, 65 = F4, 67 = G4, 69 = A4, 71 = B4, 72 = C5.</p>
    <div class="teacher-editor-actions">
      <button class="button button-outline" id="song-preview">${icon('volume')} Nghe thử</button>
      <button class="button button-lime" id="song-save" data-editing="${editing ? escapeHtml(song.id) : ''}">${icon('check')} ${editing ? 'Lưu thay đổi' : 'Thêm vào thư viện'}</button>
    </div>`;
}

function parseSongForm() {
  const title = $('#song-title').value.trim();
  if (!title) throw new Error('Hãy nhập tên bài hát.');
  const bpm = clamp(Number($('#song-bpm').value) || 90, 40, 200);
  const notes = $('#song-notes').value.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    const parts = line.split(/\s+/);
    if (parts.length < 3) throw new Error(`Dòng giai điệu chưa đúng: “${line}”. Cần: chữ nốt số_phách.`);
    const lyric = parts[0]; const midi = Number(parts[1]); const beats = Number(parts[2]);
    if (!Number.isFinite(midi) || midi < 24 || midi > 96) throw new Error(`Nốt không hợp lệ ở dòng: “${line}”.`);
    if (!Number.isFinite(beats) || beats <= 0) throw new Error(`Số phách không hợp lệ ở dòng: “${line}”.`);
    return { lyric, midi, beats };
  });
  if (!notes.length) throw new Error('Bài hát cần ít nhất một nốt.');
  const chordList = $('#song-chords').value.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    const parts = line.split(/\s+/);
    const name = parts[0]; const beats = Number(parts[1]) || 4;
    if (!chords[name]) throw new Error(`Hợp âm “${name}” chưa hỗ trợ. Dùng C, G, Am, F.`);
    return { name, beats };
  });
  return { title, artist: $('#song-artist').value.trim(), bpm, notes, chords: chordList, genre: $('#song-genre').value, level: $('#song-level').value };
}

function previewSongForm() {
  try {
    const data = parseSongForm();
    const timed = songWithTiming(data);
    const ctx = ensureAudio(); if (!ctx) return;
    timed.chords.forEach((c) => (chords[c.name] || chords.C).forEach((m) => playTone(m, c.duration * 0.95, c.start, 'triangle', 0.05, instrumentBus)));
    timed.notes.forEach((n) => playTone(n.midi, n.duration * 0.9, n.start, 'sine', 0.09));
    showToast('Đang phát bản nghe thử.');
  } catch (e) { showToast(e.message); }
}

function saveSongForm() {
  try {
    const data = parseSongForm();
    const editingId = $('#song-save').dataset.editing;
    if (editingId) {
      const idx = content.songs.findIndex((s) => s.id === editingId);
      if (idx >= 0) content.songs[idx] = { ...content.songs[idx], ...data };
    } else {
      content.songs.push({ id: uid('song'), source: 'teacher', ...data });
    }
    saveContent();
    showToast('Đã lưu bài hát vào thư viện.');
    renderTeacherSongs();
  } catch (e) { showToast(e.message); }
}

function renderTeacherListening() {
  const teacherBody = $('#teacher-body');
  if (!teacherBody) return;
  teacherBody.innerHTML =`
    <div class="teacher-grid">
      <div class="teacher-list-panel">
        <div class="teacher-list-head"><span>BÀI TẬP NGHE (${content.listening.length})</span><button class="button button-lime" id="listen-new">${icon('star')} Thêm bài</button></div>
        <div class="teacher-list" id="listen-list">${content.listening.length ? content.listening.map((l) => `<div class="teacher-item"><span><strong>${escapeHtml(l.title)}</strong><small>${l.kind === 'interval' ? 'Quãng' : l.kind === 'chord' ? 'Hợp âm' : 'Nốt'} · ${l.options.length} lựa chọn</small></span><span class="teacher-item-actions"><button class="icon-button" data-listen-edit="${escapeHtml(l.id)}" aria-label="Sửa">${icon('refresh')}</button><button class="icon-button" data-listen-delete="${escapeHtml(l.id)}" aria-label="Xóa">${icon('stop')}</button></span></div>`).join('') : '<p class="teacher-empty">Chưa có bài tập nghe. Tạo bài để học sinh luyện tai.</p>'}</div>
      </div>
      <div class="teacher-editor" id="listen-editor"></div>
    </div>`;
  renderListenEditor(null);
}

function renderListenEditor(item) {
  const editing = !!item;
  const kind = item?.kind || 'interval';
  $('#listen-editor').innerHTML = `
    <div class="control-heading"><span class="mini-label">${editing ? 'SỬA BÀI NGHE' : 'BÀI NGHE MỚI'}</span><h2>${editing ? escapeHtml(item.title) : 'Soạn bài luyện tai'}</h2></div>
    <label class="field-label" for="listen-title">Tên bài</label>
    <input class="text-input" id="listen-title" type="text" value="${editing ? escapeHtml(item.title) : ''}" placeholder="Ví dụ: Nhận biết quãng 5">
    <label class="field-label" for="listen-kind">Dạng âm thanh</label>
    <select id="listen-kind"><option value="interval" ${kind === 'interval' ? 'selected' : ''}>Hai nốt (quãng)</option><option value="chord" ${kind === 'chord' ? 'selected' : ''}>Hợp âm</option><option value="note" ${kind === 'note' ? 'selected' : ''}>Một nốt</option></select>
    <label class="field-label" for="listen-root">Nốt gốc</label>
    <select id="listen-root">${[60, 62, 64, 65, 67, 69, 71, 72].map((m) => `<option value="${m}" ${Number(item?.root) === m ? 'selected' : ''}>${noteLabel(m)}</option>`).join('')}</select>
    <div id="listen-value-wrap">
      <label class="field-label" for="listen-value">Khoảng cách (nửa cung)</label>
      <select id="listen-value">${INTERVALS.map((i) => `<option value="${i.s}" ${Number(item?.value) === i.s ? 'selected' : ''}>${i.n} (${i.s})</option>`).join('')}</select>
    </div>
    <label class="field-label" for="listen-prompt">Câu hỏi hiển thị</label>
    <input class="text-input" id="listen-prompt" type="text" value="${editing ? escapeHtml(item.prompt || '') : ''}" placeholder="Nghe hai nốt và chọn quãng đúng.">
    <label class="field-label" for="listen-options">Các lựa chọn (phẩy ngăn cách)</label>
    <input class="text-input" id="listen-options" type="text" value="${editing ? escapeHtml(item.options.join(', ')) : 'Quãng 2, Quãng 3, Quãng 4, Quãng 5'}">
    <label class="field-label" for="listen-answer">Đáp án đúng</label>
    <select id="listen-answer"></select>
    <div class="teacher-editor-actions">
      <button class="button button-outline" id="listen-preview">${icon('volume')} Nghe thử</button>
      <button class="button button-lime" id="listen-save" data-editing="${editing ? escapeHtml(item.id) : ''}">${icon('check')} ${editing ? 'Lưu thay đổi' : 'Thêm bài nghe'}</button>
    </div>`;
  syncListenValueField();
  if (editing && $('#listen-value')) $('#listen-value').value = String(item.value);
  syncListenAnswerOptions(editing ? item.answer : 0);
}

function syncListenValueField() {
  const kind = $('#listen-kind').value;
  const wrap = $('#listen-value-wrap');
  if (kind === 'interval') {
    wrap.innerHTML = `<label class="field-label" for="listen-value">Khoảng cách (nửa cung)</label><select id="listen-value">${INTERVALS.map((i) => `<option value="${i.s}">${i.n} (${i.s})</option>`).join('')}</select>`;
  } else if (kind === 'chord') {
    wrap.innerHTML = `<label class="field-label" for="listen-value">Màu hợp âm</label><select id="listen-value"><option value="major">Trưởng</option><option value="minor">Thứ</option></select>`;
  } else {
    wrap.innerHTML = '';
  }
}

function syncListenAnswerOptions(selected = 0) {
  const opts = $('#listen-options').value.split(',').map((s) => s.trim()).filter(Boolean);
  $('#listen-answer').innerHTML = opts.length ? opts.map((o, i) => `<option value="${i}" ${i === selected ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('') : '<option value="0">—</option>';
}

function saveListenForm() {
  const title = $('#listen-title').value.trim();
  if (!title) { showToast('Hãy nhập tên bài nghe.'); return; }
  const options = $('#listen-options').value.split(',').map((s) => s.trim()).filter(Boolean);
  if (options.length < 2) { showToast('Cần ít nhất 2 lựa chọn.'); return; }
  const kind = $('#listen-kind').value;
  const value = kind === 'note' ? 0 : $('#listen-value').value;
  const item = { title, kind, root: Number($('#listen-root').value), value: kind === 'interval' ? Number(value) : value, prompt: $('#listen-prompt').value.trim() || title, options, answer: clamp(Number($('#listen-answer').value) || 0, 0, options.length - 1) };
  const editingId = $('#listen-save').dataset.editing;
  if (editingId) { const idx = content.listening.findIndex((l) => l.id === editingId); if (idx >= 0) content.listening[idx] = { ...content.listening[idx], ...item }; }
  else content.listening.push({ id: uid('listen'), ...item });
  saveContent();
  showToast('Đã lưu bài tập nghe.');
  renderTeacherListening();
}

function renderTeacherLessons() {
  const teacherBody = $('#teacher-body');
  if (!teacherBody) return;
  teacherBody.innerHTML =`
    <div class="teacher-grid">
      <div class="teacher-list-panel">
        <div class="teacher-list-head"><span>BÀI GIẢNG (${content.lessons.length})</span><button class="button button-lime" id="tlesson-new">${icon('star')} Soạn bài</button></div>
        <div class="teacher-list" id="tlesson-list">${content.lessons.length ? content.lessons.map((l) => `<div class="teacher-item"><span><strong>${escapeHtml(l.title)}</strong><small>${TRACK_LABELS[l.track] || 'Thanh nhạc'} · ${l.minutes} phút</small></span><span class="teacher-item-actions"><button class="icon-button" data-tlesson-edit="${escapeHtml(l.id)}" aria-label="Sửa">${icon('refresh')}</button><button class="icon-button" data-tlesson-delete="${escapeHtml(l.id)}" aria-label="Xóa">${icon('stop')}</button></span></div>`).join('') : '<p class="teacher-empty">Chưa có bài giảng. Soạn bài nhạc lý để học sinh học.</p>'}</div>
      </div>
      <div class="teacher-editor" id="tlesson-editor"></div>
    </div>`;
  renderTLessonEditor(null);
}

function renderTLessonEditor(item) {
  const editing = !!item;
  $('#tlesson-editor').innerHTML = `
    <div class="control-heading"><span class="mini-label">${editing ? 'SỬA BÀI GIẢNG' : 'BÀI GIẢNG MỚI'}</span><h2>${editing ? escapeHtml(item.title) : 'Soạn bài nhạc lý'}</h2></div>
    <label class="field-label" for="tlesson-title">Tiêu đề</label>
    <input class="text-input" id="tlesson-title" type="text" value="${editing ? escapeHtml(item.title) : ''}" placeholder="Ví dụ: Làm quen nhịp 3/4">
    <label class="field-label" for="tlesson-track">Lộ trình</label>
    <select id="tlesson-track">${Object.keys(TRACK_LABELS).map((t) => `<option value="${t}" ${item?.track === t ? 'selected' : ''}>${TRACK_LABELS[t]}</option>`).join('')}</select>
    <label class="field-label" for="tlesson-minutes">Thời lượng (phút)</label>
    <input class="text-input" id="tlesson-minutes" type="number" min="1" max="60" value="${editing ? item.minutes : 6}">
    <label class="field-label" for="tlesson-desc">Mô tả ngắn</label>
    <input class="text-input" id="tlesson-desc" type="text" value="${editing ? escapeHtml(item.description || '') : ''}" placeholder="Học sinh sẽ hiểu được điều gì?">
    <label class="field-label" for="tlesson-content">Nội dung — mỗi dòng một khối</label>
    <textarea class="text-input code-area" id="tlesson-content" rows="9" spellcheck="false">${escapeHtml(editing ? item.contentText : '# Tiêu đề mục\nĐoạn văn giải thích kiến thức.\nnotes: 60, 62, 64, 67\n> Lời khuyên hoặc lưu ý cho học sinh.')}</textarea>
    <p class="editor-hint">Cú pháp: <code># </code> = tiêu đề mục · <code>&gt; </code> = hộp lưu ý · <code>notes: 60,62,64</code> = hàng nút nghe nốt · dòng thường = đoạn văn.</p>
    <div class="teacher-editor-actions">
      <button class="button button-lime" id="tlesson-save" data-editing="${editing ? escapeHtml(item.id) : ''}">${icon('check')} ${editing ? 'Lưu thay đổi' : 'Thêm bài giảng'}</button>
    </div>`;
}

function saveTLessonForm() {
  const title = $('#tlesson-title').value.trim();
  if (!title) { showToast('Hãy nhập tiêu đề bài giảng.'); return; }
  const contentText = $('#tlesson-content').value;
  if (!contentText.trim()) { showToast('Bài giảng cần có nội dung.'); return; }
  const item = { title, track: $('#tlesson-track').value, minutes: clamp(Number($('#tlesson-minutes').value) || 6, 1, 60), description: $('#tlesson-desc').value.trim() || 'Bài giảng do giáo viên biên soạn.', contentText };
  const editingId = $('#tlesson-save').dataset.editing;
  if (editingId) { const idx = content.lessons.findIndex((l) => l.id === editingId); if (idx >= 0) content.lessons[idx] = { ...content.lessons[idx], ...item }; }
  else content.lessons.push({ id: uid('tlesson'), ...item });
  saveContent();
  syncCustomLessons();
  showToast('Đã lưu bài giảng.');
  renderTeacherLessons();
}

function buildLessonContent(contentText) {
  return String(contentText || '').split('\n').map((raw) => {
    const line = raw.trim();
    if (!line) return '';
    if (line.startsWith('# ')) return `<h3>${escapeHtml(line.slice(2))}</h3>`;
    if (line.startsWith('> ')) return `<div class="lesson-callout">${icon('info')}<p>${escapeHtml(line.slice(2))}</p></div>`;
    if (line.toLowerCase().startsWith('notes:')) {
      const midis = line.slice(6).split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n >= 24 && n <= 96);
      if (!midis.length) return '';
      return `<div class="lesson-demo"><div class="demo-heading"><strong>Nghe các nốt</strong><small>Bấm để nghe</small></div><div class="demo-grid">${midis.map((m) => `<button data-midi="${m}">${escapeHtml(noteLabel(m))}</button>`).join('')}</div></div>`;
    }
    return `<p>${escapeHtml(line)}</p>`;
  }).join('');
}

const BASE_LESSON_COUNT = lessons.length;
function syncCustomLessons() {
  lessons.length = BASE_LESSON_COUNT;
  content.lessons.forEach((tl) => {
    lessons.push({ track: tl.track || 'vocal', title: tl.title, shortTitle: tl.title, category: 'GIÁO VIÊN', minutes: tl.minutes || 6, description: tl.description || '', content: buildLessonContent(tl.contentText), custom: true, customId: tl.id });
  });
}

// ===== Admin =====
const CATALOG_KEYS = ['genres', 'levels', 'classes'];
const CATALOG_LABELS = { genres: 'thể loại nhạc', levels: 'cấp độ', classes: 'lớp học' };
const CATALOG_ICONS = { genres: 'music', levels: 'target', classes: 'user' };

function adminDialog({ title, message, defaultValue = null, confirmLabel = 'Xác nhận' }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'help-dialog admin-dialog';
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `
      <p class="eyebrow">XÁC NHẬN QUẢN TRỊ</p><h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
      ${defaultValue !== null ? `<form class="admin-dialog-form" id="admin-dialog-form"><label class="field-label" for="admin-dialog-input">${escapeHtml(title)}</label><input class="text-input" id="admin-dialog-input" maxlength="60" value="${escapeHtml(defaultValue)}" required></form>` : ''}
      <div class="admin-dialog-actions"><button class="button button-outline" data-admin-dialog="cancel">Hủy</button><button class="button button-lime" data-admin-dialog="confirm" ${defaultValue !== null ? 'type="submit" form="admin-dialog-form"' : ''}>${escapeHtml(confirmLabel)}</button></div>`;
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(value);
    };
    dialog.addEventListener('close', () => finish(null));
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) { finish(null); return; }
      if (event.target.closest('[data-admin-dialog="cancel"]')) finish(null);
    });
    const form = dialog.querySelector('#admin-dialog-form');
    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        finish(dialog.querySelector('#admin-dialog-input').value.trim() || null);
      });
    } else {
      dialog.querySelector('[data-admin-dialog="confirm"]').addEventListener('click', () => finish(true));
    }
    document.body.appendChild(dialog);
    dialog.showModal();
    if (defaultValue !== null) dialog.querySelector('#admin-dialog-input').focus();
  });
}

function renderAdmin() {
  const users = loadUsers();
  const counts = { student: 0, teacher: 0, admin: 0 };
  users.forEach((u) => { counts[u.role] = (counts[u.role] || 0) + 1; });
  const pending = content.submissions.filter((s) => s.status === 'pending').length;
  $('#admin-app').innerHTML = `
    <div class="admin-stats">
      <div class="stat-item"><span class="stat-icon lime">${icon('user')}</span><span><small>TỔNG TÀI KHOẢN</small><strong>${users.length}</strong></span></div>
      <div class="stat-item"><span class="stat-icon peach">${icon('book')}</span><span><small>GIÁO VIÊN</small><strong>${counts.teacher}</strong></span></div>
      <div class="stat-item"><span class="stat-icon lavender">${icon('music')}</span><span><small>NỘI DUNG GIÁO VIÊN</small><strong>${content.songs.length + content.listening.length + content.lessons.length}</strong></span></div>
      <div class="stat-item"><span class="stat-icon blue">${icon('clipboard')}</span><span><small>BÀI CHỜ CHẤM</small><strong>${pending}</strong></span></div>
    </div>
    <nav class="teacher-tabs segmented" aria-label="Công cụ quản trị">
      <a class="segment ${PAGE === 'admin-users' ? 'active' : ''}" href="${PAGES['admin-users'].file}" ${PAGE === 'admin-users' ? 'aria-current="page"' : ''}>Người dùng & lớp</a>
      <a class="segment ${PAGE === 'admin-catalog' ? 'active' : ''}" href="${PAGES['admin-catalog'].file}" ${PAGE === 'admin-catalog' ? 'aria-current="page"' : ''}>Danh mục thư viện</a>
      <a class="segment ${PAGE === 'admin-classes' ? 'active' : ''}" href="${PAGES['admin-classes'].file}" ${PAGE === 'admin-classes' ? 'aria-current="page"' : ''}>Lớp & phân công</a>
    </nav>
    <div id="admin-body"><p class="state-loading" role="status">Đang tải…</p></div>`;
  if (PAGE === 'admin-catalog') renderAdminCatalog();
  else if (PAGE === 'admin-classes') renderAdminClasses();
  else renderAdminUsers(users);
}

function renderAdminUsers(users) {
  const adminBody = $('#admin-body');
  if (!adminBody) return;
  adminBody.innerHTML = `
    <div class="admin-panel">
      <div class="teacher-list-head"><span>TẠO TÀI KHOẢN</span><span class="section-note">Admin cấp tài khoản & xếp lớp</span></div>
      <form class="admin-create" id="admin-create-form" novalidate>
        <label class="sr-only" for="admin-new-name">Tên hiển thị</label>
        <input class="text-input" id="admin-new-name" placeholder="Tên hiển thị" autocomplete="name" required>
        <label class="sr-only" for="admin-new-email">Email</label>
        <input class="text-input" id="admin-new-email" type="email" placeholder="Email" autocomplete="email" required>
        <label class="sr-only" for="admin-new-password">Mật khẩu</label>
        <input class="text-input" id="admin-new-password" type="password" placeholder="Mật khẩu (≥6 ký tự)" autocomplete="new-password" required>
        <label class="sr-only" for="admin-new-role">Vai trò</label>
        <select id="admin-new-role"><option value="student">Học sinh</option><option value="teacher">Giáo viên</option><option value="admin">Quản trị viên</option></select>
        <label class="sr-only" for="admin-new-class">Lớp học</label>
        <select id="admin-new-class"><option value="">— Chưa xếp lớp —</option>${content.catalog.classes.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}</select>
        <button class="button button-lime" type="submit" id="admin-create">${icon('user')} Tạo</button>
        <p class="admin-form-error" id="admin-create-error" role="alert" hidden></p>
      </form>
    </div>
    <div class="admin-panel">
      <div class="teacher-list-head"><span>QUẢN LÝ NGƯỜI DÙNG (${users.length})</span><span class="section-note">Đổi vai trò, xếp lớp hoặc xóa</span></div>
      <div class="admin-users">${users.map((u) => `
        <div class="admin-user ${u.id === currentUser?.id ? 'self' : ''}">
          <span class="avatar-initials lg">${escapeHtml(initials(u.name))}</span>
          <span class="admin-user-copy"><strong>${escapeHtml(u.name)} ${u.id === currentUser?.id ? '(bạn)' : ''}</strong><small>${escapeHtml(u.email)}</small></span>
          <select class="admin-role" data-user-role="${escapeHtml(u.id)}" ${u.id === currentUser?.id ? 'disabled' : ''} aria-label="Vai trò">
            ${['student', 'teacher', 'admin'].map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${ROLE_LABELS[r]}</option>`).join('')}
          </select>
          <select class="admin-role" data-user-class="${escapeHtml(u.id)}" aria-label="Lớp">
            <option value="">— Lớp —</option>${content.catalog.classes.map((c) => `<option value="${escapeHtml(c)}" ${u.className === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
          </select>
          <button class="icon-button" data-user-delete="${escapeHtml(u.id)}" aria-label="Xóa người dùng" ${u.id === currentUser?.id ? 'disabled' : ''}>${icon('stop')}</button>
        </div>`).join('')}</div>
    </div>`;
}

function renderAdminCatalog() {
  const groups = [['genres', 'THỂ LOẠI NHẠC'], ['levels', 'CẤP ĐỘ'], ['classes', 'LỚP HỌC']];
  const adminBody = $('#admin-body');
  if (!adminBody) return;
  adminBody.innerHTML = `<div class="catalog-grid">${groups.map(([key, label]) => `
    <div class="admin-panel">
      <div class="teacher-list-head"><span>${label} (${content.catalog[key].length})</span></div>
      <form class="catalog-add" data-cat-form="${key}" novalidate>
        <label class="sr-only" for="cat-new-${key}">Thêm ${escapeHtml(CATALOG_LABELS[key])}</label>
        <input class="text-input" id="cat-new-${key}" placeholder="Thêm ${escapeHtml(CATALOG_LABELS[key])}" maxlength="60" required>
        <button class="button button-outline" type="submit">${icon(CATALOG_ICONS[key])} Thêm</button>
      </form>
      <div class="catalog-list">${content.catalog[key].map((v) => `<span class="catalog-chip">${escapeHtml(v)}<button class="icon-button" data-cat-remove="${key}" data-cat-value="${escapeHtml(v)}" aria-label="Xóa ${escapeHtml(v)}">${icon('stop')}</button></span>`).join('') || '<p class="teacher-empty">Trống.</p>'}</div>
    </div>`).join('')}</div>`;
}

function renderAdminClasses() {
  const adminBody = $('#admin-body');
  if (!adminBody) return;
  const users = loadUsers();
  const teachers = users.filter((u) => u.role === 'teacher');
  const students = users.filter((u) => u.role === 'student');
  const classes = content.catalog.classes;
  const classTeachers = content.catalog.classTeachers || {};
  const teacherOptions = (selected) => `<option value="">— Chưa gán —</option>` + teachers.map((t) => `<option value="${escapeHtml(t.id)}" ${t.id === selected ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('');
  const classOptions = (selected) => classes.map((c) => `<option value="${escapeHtml(c)}" ${c === selected ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');
  const studentRow = (s, withAssign) => `
    <div class="admin-student-row">
      <span class="avatar-initials">${escapeHtml(initials(s.name))}</span>
      <span class="admin-user-copy"><strong>${escapeHtml(s.name)}</strong><small>${escapeHtml(s.email)}</small></span>
      ${withAssign ? `<label class="sr-only" for="student-class-${escapeHtml(s.id)}">Lớp của ${escapeHtml(s.name)}</label>
      <select id="student-class-${escapeHtml(s.id)}" class="admin-role" data-student-class="${escapeHtml(s.id)}" aria-label="Lớp của ${escapeHtml(s.name)}">
        <option value="">— Chưa xếp lớp —</option>${classOptions(s.className)}
      </select>` : `<button class="icon-button" data-student-unassign="${escapeHtml(s.id)}" aria-label="Bỏ lớp của ${escapeHtml(s.name)}">${icon('stop')}</button>`}
    </div>`;
  const unassigned = students.filter((s) => !s.className || !classes.includes(s.className));
  adminBody.innerHTML = `
    <div class="admin-panel">
      <div class="teacher-list-head"><span>TẠO LỚP HỌC</span><span class="section-note">Tự động đồng bộ với danh mục lớp</span></div>
      <form class="admin-create admin-class-create" id="admin-class-form" novalidate>
        <label class="sr-only" for="admin-class-name">Tên lớp</label>
        <input class="text-input" id="admin-class-name" placeholder="Tên lớp (VD: Lớp C)" maxlength="60" required>
        <label class="sr-only" for="admin-class-teacher">Giáo viên chủ nhiệm</label>
        <select id="admin-class-teacher">${teacherOptions('')}</select>
        <button class="button button-lime" type="submit" id="admin-class-submit">${icon('user')} Tạo lớp</button>
        <p class="admin-form-error" id="admin-class-error" role="alert" hidden></p>
      </form>
    </div>
    <div class="admin-panel">
      <div class="teacher-list-head"><span>DANH SÁCH LỚP (${classes.length})</span><span class="section-note">${students.length} học sinh · ${teachers.length} giáo viên</span></div>
      <div class="admin-classes">${classes.map((cls) => {
        const members = students.filter((s) => s.className === cls);
        return `
        <div class="admin-class-row">
          <span class="admin-class-name">${escapeHtml(cls)}<small>${members.length} học sinh</small></span>
          <label class="sr-only" for="class-teacher-${escapeHtml(cls)}">Giáo viên chủ nhiệm ${escapeHtml(cls)}</label>
          <select id="class-teacher-${escapeHtml(cls)}" class="admin-role" data-class-teacher="${escapeHtml(cls)}" aria-label="Giáo viên chủ nhiệm của ${escapeHtml(cls)}">${teacherOptions(classTeachers[cls] || '')}</select>
          <span class="admin-class-actions">
            <button class="icon-button" data-class-rename="${escapeHtml(cls)}" aria-label="Đổi tên lớp ${escapeHtml(cls)}">${icon('clipboard')}</button>
            <button class="icon-button" data-class-delete="${escapeHtml(cls)}" aria-label="Xóa lớp ${escapeHtml(cls)}">${icon('stop')}</button>
          </span>
        </div>
        <details class="admin-class-details">
          <summary>Học sinh của ${escapeHtml(cls)} (${members.length})</summary>
          <div class="admin-class-students">${members.length ? members.map((s) => studentRow(s, false)).join('') : '<p class="teacher-empty">Chưa có học sinh trong lớp này.</p>'}</div>
        </details>`;
      }).join('') || '<p class="teacher-empty">Chưa có lớp học. Hãy tạo lớp đầu tiên.</p>'}</div>
    </div>
    <div class="admin-panel">
      <div class="teacher-list-head"><span>HỌC SINH CHƯA XẾP LỚP (${unassigned.length})</span><span class="section-note">Gán lớp trực tiếp tại đây</span></div>
      <div class="admin-class-students">${unassigned.length ? unassigned.map((s) => studentRow(s, true)).join('') : '<p class="teacher-empty">Mọi học sinh đã được xếp lớp.</p>'}</div>
    </div>`;
}

async function adminCreateUser() {
  const name = $('#admin-new-name').value;
  const email = $('#admin-new-email').value;
  const password = $('#admin-new-password').value;
  const role = $('#admin-new-role').value;
  const className = $('#admin-new-class').value;
  const btn = $('#admin-create');
  const errorBox = $('#admin-create-error');
  const label = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = 'Đang xử lý…';
  if (errorBox) { errorBox.hidden = true; errorBox.textContent = ''; }
  let created = false;
  try {
    const users = loadUsers();
    const cleanEmail = email.trim().toLowerCase();
    if (!name.trim()) throw new Error('Hãy nhập tên hiển thị.');
    if (name.trim().length > 60) throw new Error('Tên hiển thị tối đa 60 ký tự.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Email chưa hợp lệ.');
    if (password.length < 6) throw new Error('Mật khẩu cần ít nhất 6 ký tự.');
    if (users.some((u) => u.email === cleanEmail)) throw new Error('Email này đã tồn tại.');
    if (className && !content.catalog.classes.includes(className)) throw new Error('Lớp học không còn tồn tại.');
    if (role === 'admin') {
      const ok = await adminDialog({ title: 'Cấp quyền quản trị viên?', message: `Tài khoản "${name.trim()}" sẽ có toàn quyền quản trị hệ thống. Tiếp tục?`, confirmLabel: 'Cấp quyền' });
      if (!ok) return;
    }
    const salt = randomSalt();
    users.push({ id: uid(), name: name.trim(), email: cleanEmail, role, className, salt, hash: await hashPassword(password, salt), createdAt: new Date().toISOString() });
    saveUsers(users);
    showToast(`Đã tạo tài khoản ${name.trim()} (${ROLE_LABELS[role]}).`);
    created = true;
    renderAdmin();
  } catch (e) {
    if (errorBox) { errorBox.textContent = e.message; errorBox.hidden = false; }
    showToast(e.message);
  } finally {
    if (!created) { btn.disabled = false; btn.innerHTML = label; }
  }
}

function changeUserClass(id, className) {
  if (className && !content.catalog.classes.includes(className)) { showToast('Lớp học không còn tồn tại.'); renderAdmin(); return; }
  const users = loadUsers();
  const user = users.find((u) => u.id === id);
  if (!user) return;
  user.className = className;
  saveUsers(users);
  showToast(className ? `Đã xếp ${user.name} vào ${className}.` : `Đã bỏ lớp của ${user.name}.`);
}

function catalogReferences(key, value) {
  if (key === 'classes') return loadUsers().filter((u) => u.className === value).length;
  if (key === 'genres') return content.songs.filter((s) => s.genre === value).length;
  if (key === 'levels') return content.songs.filter((s) => s.level === value).length;
  return 0;
}

function catalogAdd(key) {
  if (!CATALOG_KEYS.includes(key)) return;
  const value = ($(`#cat-new-${key}`)?.value || '').trim();
  if (!value) { showToast('Hãy nhập giá trị cần thêm.'); return; }
  if (value.length > 60) { showToast('Giá trị tối đa 60 ký tự.'); return; }
  if (content.catalog[key].some((v) => v.toLowerCase() === value.toLowerCase())) { showToast('Giá trị này đã có.'); return; }
  content.catalog[key].push(value);
  saveContent(); renderAdmin(); showToast('Đã thêm vào danh mục.');
}

async function catalogRemove(key, value) {
  if (!CATALOG_KEYS.includes(key)) return;
  const used = catalogReferences(key, value);
  if (used > 0) {
    showToast(`"${value}" đang được ${used} ${key === 'classes' ? 'tài khoản' : 'bài hát'} sử dụng. Hãy gán lại trước khi xóa.`);
    return;
  }
  const ok = await adminDialog({ title: 'Xóa khỏi danh mục?', message: `Xóa "${value}" khỏi ${CATALOG_LABELS[key]}?`, confirmLabel: 'Xóa' });
  if (!ok) return;
  content.catalog[key] = content.catalog[key].filter((v) => v !== value);
  if (key === 'classes' && content.catalog.classTeachers) delete content.catalog.classTeachers[value];
  saveContent(); renderAdmin(); showToast('Đã xóa khỏi danh mục.');
}

function changeUserRole(id, role) {
  const users = loadUsers();
  const user = users.find((u) => u.id === id);
  if (!user || user.id === currentUser?.id) return;
  if (user.role === 'admin' && role !== 'admin' && users.filter((u) => u.role === 'admin').length <= 1) {
    showToast('Phải giữ lại ít nhất một quản trị viên.');
    renderAdmin();
    return;
  }
  user.role = role;
  saveUsers(users);
  showToast(`Đã đổi ${user.name} thành ${ROLE_LABELS[role]}.`);
  renderAdmin();
}

async function deleteUser(id) {
  if (id === currentUser?.id) return;
  const users = loadUsers();
  const user = users.find((u) => u.id === id);
  if (!user) return;
  if (user.role === 'admin' && users.filter((u) => u.role === 'admin').length <= 1) {
    showToast('Không thể xóa quản trị viên cuối cùng.');
    return;
  }
  const ok = await adminDialog({ title: 'Xóa tài khoản?', message: `Xóa tài khoản "${user.name}" (${user.email}) và các bài nộp liên quan? Hành động không thể hoàn tác.`, confirmLabel: 'Xóa tài khoản' });
  if (!ok) return;
  saveUsers(users.filter((u) => u.id !== id));
  content.submissions = content.submissions.filter((s) => s.userId !== id);
  saveContent();
  showToast(`Đã xóa tài khoản ${user.name}.`);
  renderAdmin();
}

function adminCreateClass() {
  const value = ($('#admin-class-name')?.value || '').trim();
  const teacherId = $('#admin-class-teacher')?.value || '';
  const errorBox = $('#admin-class-error');
  if (errorBox) { errorBox.hidden = true; errorBox.textContent = ''; }
  const fail = (message) => { if (errorBox) { errorBox.textContent = message; errorBox.hidden = false; } showToast(message); };
  if (!value) return fail('Hãy nhập tên lớp.');
  if (value.length > 60 || /[<>]/.test(value)) return fail('Tên lớp tối đa 60 ký tự, không chứa < hoặc >.');
  if (content.catalog.classes.some((c) => c.toLowerCase() === value.toLowerCase())) return fail('Tên lớp này đã tồn tại.');
  content.catalog.classes.push(value);
  if (teacherId) content.catalog.classTeachers[value] = teacherId;
  saveContent(); renderAdmin(); showToast(`Đã tạo lớp ${value}.`);
}

async function adminRenameClass(oldName) {
  const next = await adminDialog({ title: 'Đổi tên lớp', message: `Đổi "${oldName}" sang tên mới. Học sinh và giáo viên chủ nhiệm sẽ được chuyển tự động.`, defaultValue: oldName, confirmLabel: 'Lưu tên mới' });
  if (!next || next === oldName) return;
  if (next.length > 60 || /[<>]/.test(next)) { showToast('Tên lớp không hợp lệ.'); return; }
  if (content.catalog.classes.some((c) => c !== oldName && c.toLowerCase() === next.toLowerCase())) { showToast('Tên lớp này đã tồn tại.'); return; }
  content.catalog.classes = content.catalog.classes.map((c) => c === oldName ? next : c);
  if (content.catalog.classTeachers[oldName]) {
    content.catalog.classTeachers[next] = content.catalog.classTeachers[oldName];
    delete content.catalog.classTeachers[oldName];
  }
  const users = loadUsers();
  let changed = 0;
  users.forEach((u) => { if (u.className === oldName) { u.className = next; changed++; } });
  saveUsers(users);
  saveContent(); renderAdmin(); showToast(`Đã đổi "${oldName}" thành "${next}" (${changed} học sinh).`);
}

async function adminDeleteClass(cls) {
  const members = loadUsers().filter((u) => u.className === cls).length;
  if (members > 0) { showToast(`Lớp "${cls}" còn ${members} học sinh. Hãy chuyển các em sang lớp khác trước khi xóa.`); return; }
  const ok = await adminDialog({ title: 'Xóa lớp học?', message: `Xóa "${cls}" khỏi danh mục lớp?`, confirmLabel: 'Xóa lớp' });
  if (!ok) return;
  content.catalog.classes = content.catalog.classes.filter((c) => c !== cls);
  delete content.catalog.classTeachers[cls];
  saveContent(); renderAdmin(); showToast(`Đã xóa lớp ${cls}.`);
}

function adminSetClassTeacher(cls, teacherId) {
  const teachers = loadUsers().filter((u) => u.role === 'teacher');
  if (teacherId && !teachers.some((t) => t.id === teacherId)) { showToast('Giáo viên không tồn tại.'); renderAdmin(); return; }
  if (teacherId) content.catalog.classTeachers[cls] = teacherId;
  else delete content.catalog.classTeachers[cls];
  saveContent(); renderAdmin();
  const teacher = teachers.find((t) => t.id === teacherId);
  showToast(teacher ? `Đã gán ${teacher.name} làm chủ nhiệm ${cls}.` : `Đã bỏ giáo viên chủ nhiệm ${cls}.`);
}

function adminAssignStudent(id, className) {
  if (className && !content.catalog.classes.includes(className)) { showToast('Lớp học không còn tồn tại.'); renderAdmin(); return; }
  const users = loadUsers();
  const user = users.find((u) => u.id === id);
  if (!user || user.role !== 'student') return;
  user.className = className;
  saveUsers(users); renderAdmin();
  showToast(className ? `Đã xếp ${user.name} vào ${className}.` : `Đã bỏ lớp của ${user.name}.`);
}

// ===== Auth & account dialogs =====
let authTab = 'login';
function openAuthDialog() {
  if (currentUser) { openAccountDialog(); return; }
  const dialog = $('#auth-dialog');
  renderAuthDialog();
  if (!dialog.open) dialog.showModal();
}
function renderAuthDialog() {
  $('#auth-dialog').innerHTML = `
    <button class="dialog-close" id="close-auth" aria-label="Đóng">×</button>
    <span class="dialog-icon">${icon('user')}</span>
    <p class="eyebrow">TÀI KHOẢN MELODEDU</p>
    <h2>${authTab === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</h2>
    <div class="auth-tabs segmented"><button class="segment ${authTab === 'login' ? 'active' : ''}" data-auth-tab="login">Đăng nhập</button><button class="segment ${authTab === 'register' ? 'active' : ''}" data-auth-tab="register">Đăng ký</button></div>
    <form id="auth-form" class="auth-form">
      ${authTab === 'register' ? `<label class="field-label" for="auth-name">Tên hiển thị</label><input class="text-input" id="auth-name" type="text" autocomplete="name" placeholder="Nguyễn Văn A" required>` : ''}
      <label class="field-label" for="auth-email">Email</label>
      <input class="text-input" id="auth-email" type="email" autocomplete="email" placeholder="ban@email.com" required>
      <label class="field-label" for="auth-password">Mật khẩu</label>
      <input class="text-input" id="auth-password" type="password" autocomplete="${authTab === 'login' ? 'current-password' : 'new-password'}" placeholder="Ít nhất 6 ký tự" required>
      ${authTab === 'register' ? `<label class="field-label" for="auth-role">Bạn là</label><select id="auth-role"><option value="student">Học sinh</option><option value="teacher">Giáo viên</option></select>` : ''}
      <p class="auth-error" id="auth-error" hidden></p>
      <button class="button button-lime button-full" type="submit" id="auth-submit">${authTab === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'} ${icon('arrow')}</button>
    </form>
    <div class="auth-demo"><strong>Tài khoản demo</strong><span>Quản trị: admin@melodedu.vn / admin123</span><span>Giáo viên: giaovien@melodedu.vn / giaovien123</span><span>Học sinh: hocsinh@melodedu.vn / hocsinh123</span></div>
    <p class="auth-note">${icon('lock')} Tài khoản lưu trên thiết bị này (mật khẩu được băm). Không gửi dữ liệu ra máy chủ.</p>`;
}
function openAccountDialog() {
  const dialog = $('#account-dialog');
  $('#account-dialog').innerHTML = `
    <button class="dialog-close" id="close-account" aria-label="Đóng">×</button>
    <span class="avatar-initials xl">${escapeHtml(initials(currentUser.name))}</span>
    <h2>${escapeHtml(currentUser.name)}</h2>
    <p class="account-email">${escapeHtml(currentUser.email)}</p>
    <span class="role-chip role-${currentUser.role}">${ROLE_LABELS[currentUser.role]}</span>
    <div class="account-stats">
      <div><small>BÀI HỌC</small><strong>${progress.completedLessons.length}</strong></div>
      <div><small>LƯỢT HÁT</small><strong>${progress.practiceCount + progress.karaokeCount}</strong></div>
      <div><small>ĐIỂM TAI</small><strong>${progress.earBest}</strong></div>
    </div>
    <div class="account-links">
      ${currentUser.role !== 'student' ? `<a class="button button-outline button-full" href="teacher-dashboard.html">${icon('book')} Studio giáo viên</a>` : ''}
      ${currentUser.role === 'admin' ? `<a class="button button-outline button-full" href="admin-user-management.html">${icon('target')} Trang quản trị</a>` : ''}
      <button class="button button-ghost-dark button-full" id="logout-button">${icon('stop')} Đăng xuất</button>
    </div>`;
  if (!dialog.open) dialog.showModal();
}
function closeDialogs() {
  ['#auth-dialog', '#account-dialog', '#more-dialog'].forEach((sel) => { const d = $(sel); if (d?.open) d.close(); });
}

async function submitAuth(event) {
  event.preventDefault();
  const errorEl = $('#auth-error');
  const submit = $('#auth-submit');
  const submitLabel = submit.innerHTML;
  submit.disabled = true;
  submit.innerHTML = `${icon('refresh')} Đang xử lý…`;
  try {
    const email = $('#auth-email').value;
    const password = $('#auth-password').value;
    if (authTab === 'register') {
      currentUser = await registerUser({ name: $('#auth-name').value, email, password, role: $('#auth-role').value });
      showToast(`Chào mừng ${currentUser.name}! Tài khoản đã được tạo.`);
    } else {
      currentUser = await loginUser(email, password);
      showToast(`Đăng nhập thành công. Chào ${currentUser.name}!`);
    }
    reloadProgressForUser();
    applyAuthState();
    document.dispatchEvent(new CustomEvent('melodedu:authchange'));
    closeDialogs();
    refreshPage();
  } catch (e) {
    errorEl.textContent = e.message;
    errorEl.hidden = false;
  } finally {
    submit.disabled = false;
    submit.innerHTML = submitLabel;
  }
}

// ===== Navigation =====
function renderNav() {
  const primary = [['home', 'home', 'Tổng quan'], ['learn', 'book', 'Học nhạc'], ['practice', 'mic', 'Luyện giọng'], ['karaoke', 'music', 'Karaoke'], ['ear', 'headphones', 'Luyện tai'], ['instruments', 'piano', 'Nhạc cụ'], ['quiz', 'clipboard', 'Kiểm tra']];
  const link = (view, ic, label, extra = '') => `<a class="nav-item ${PAGE === view ? 'active' : ''}" href="${PAGES[view].file}" ${PAGE === view ? 'aria-current="page"' : ''}><svg><use href="#i-${ic}"/></svg><span>${label}</span>${extra}</a>`;
  $('#main-nav').innerHTML = primary.map(([view, ic, label]) => link(view, ic, label, view === 'learn' ? `<span class="nav-count">${lessons.length}</span>` : view === 'practice' ? '<span class="nav-dot"></span>' : '')).join('')
    + `<a class="nav-item ${PAGE.startsWith('teacher') ? 'active' : ''}" href="${PAGES['teacher-dashboard'].file}" data-min-role="teacher" hidden><svg><use href="#i-book"/></svg><span>Studio giáo viên</span></a>`
    + `<a class="nav-item ${PAGE.startsWith('admin') ? 'active' : ''}" href="${PAGES['admin-users'].file}" data-min-role="admin" hidden><svg><use href="#i-target"/></svg><span>Quản trị</span></a>`;
  const mobilePrimary = [['home', 'home', 'Tổng quan'], ['learn', 'book', 'Học'], ['practice', 'mic', 'Luyện hát'], ['karaoke', 'music', 'Karaoke']];
  $('#mobile-nav').innerHTML = mobilePrimary.map(([view, ic, label]) => `<a class="${PAGE === view ? 'active' : ''}" href="${PAGES[view].file}" ${PAGE === view ? 'aria-current="page"' : ''}><svg><use href="#i-${ic}"/></svg><span>${label}</span></a>`).join('') + `<button id="more-button"><svg><use href="#i-menu"/></svg><span>Khác</span></button>`;
}

function openMoreDialog() {
  const items = [['ear', 'headphones', 'Luyện tai & nhịp'], ['instruments', 'piano', 'Nhạc cụ ảo'], ['quiz', 'clipboard', 'Kiểm tra'], ['feedback', 'star', 'Góp ý thư viện']];
  if (currentUser && currentUser.role !== 'student') items.push(['teacher-dashboard', 'book', 'Studio giáo viên']);
  if (currentUser && currentUser.role === 'admin') items.push(['admin-users', 'target', 'Quản trị']);
  $('#more-dialog').innerHTML = `
    <button class="dialog-close" id="close-more" aria-label="Đóng">×</button>
    <p class="eyebrow">KHÁM PHÁ THÊM</p><h2>Bạn muốn đi đâu?</h2>
    <div class="more-list">${items.map(([view, ic, label]) => `<a class="more-item" href="${PAGES[view].file}"><svg><use href="#i-${ic}"/></svg><span>${label}</span>${icon('chevron')}</a>`).join('')}
    <button class="more-item" id="more-account"><svg><use href="#i-user"/></svg><span>${currentUser ? 'Tài khoản của bạn' : 'Đăng nhập / Đăng ký'}</span>${icon('chevron')}</button></div>`;
  if (!$('#more-dialog').open) $('#more-dialog').showModal();
}

// ===== Drum patterns for lessons =====
function playDrumPattern(name) {
  const ctx = ensureAudio(); if (!ctx) return;
  const beat = 60 / 80;
  const seq = [];
  if (name === 'basic') {
    for (let bar = 0; bar < 2; bar++) { const o = bar * 4 * beat; seq.push(['kick', o], ['snare', o + beat], ['kick', o + 2 * beat], ['snare', o + 3 * beat]); }
  } else if (name === 'rock') {
    for (let bar = 0; bar < 2; bar++) { const o = bar * 4 * beat; for (let e = 0; e < 8; e++) seq.push(['hihat', o + e * beat / 2]); seq.push(['kick', o], ['kick', o + 2 * beat], ['kick', o + 2.5 * beat], ['snare', o + beat], ['snare', o + 3 * beat]); }
  } else if (name === 'fill') {
    const o = 0; ['tom', 'tom', 'tom', 'snare'].forEach((d, i) => seq.push([d, o + i * beat / 2])); seq.push(['kick', o + 2 * beat]);
  }
  seq.forEach(([type, delay]) => setTimeout(() => playDrumSound(type), delay * 1000));
}

// ===== Submissions, grading, class analysis & library feedback =====
let lastResult = null;
let gradingFilter = 'all';
const SUB_STATUS = { pending: 'Đang chờ', approved: 'Hoàn thành', rejected: 'Bị từ chối', cancelled: 'Đã hủy' };
const KIND_LABEL = { karaoke: 'Hát karaoke', ear: 'Luyện tai', rhythm: 'Gõ nhịp' };

function submitResult() {
  if (!lastResult) { showToast('Chưa có kết quả để nộp.'); return false; }
  if (!currentUser || currentUser.role !== 'student') { showToast('Đăng nhập bằng tài khoản học sinh để nộp bài.'); return false; }
  content.submissions.push({
    id: uid('sub'), kind: lastResult.kind, title: lastResult.title, score: lastResult.score, detail: lastResult.detail,
    userId: currentUser.id, userName: currentUser.name, className: currentUser.className || '',
    status: 'pending', feedback: '', gradedBy: '', createdAt: new Date().toISOString(), gradedAt: ''
  });
  saveContent();
  renderHomeSubmissions();
  showToast('Đã nộp bài. Giáo viên sẽ chấm và phản hồi.');
  return true;
}

function withdrawSubmission(id) {
  const sub = content.submissions.find((s) => s.id === id);
  if (!sub || sub.userId !== currentUser?.id || sub.status !== 'pending') return;
  sub.status = 'cancelled';
  saveContent(); renderHomeSubmissions(); showToast('Đã hủy bài nộp.');
}

function renderHomeSubmissions() {
  const wrap = $('#home-submissions'); const heading = $('#submissions-heading');
  if (!wrap || !heading) return;
  const mine = currentUser && currentUser.role === 'student' ? content.submissions.filter((s) => s.userId === currentUser.id) : [];
  const show = !!currentUser && currentUser.role === 'student';
  heading.hidden = !show; wrap.hidden = !show;
  if (!show) return;
  wrap.innerHTML = mine.length ? mine.slice().reverse().map((s) => `
    <div class="sub-item">
      <span class="sub-copy"><strong>${escapeHtml(s.title)}</strong><small>${KIND_LABEL[s.kind] || s.kind} · ${escapeHtml(s.detail || '')} · ${new Date(s.createdAt).toLocaleDateString('vi-VN')}</small>
      ${s.feedback ? `<small class="sub-feedback">Phản hồi: ${escapeHtml(s.feedback)}</small>` : ''}</span>
      <span class="sub-score">${s.score}<small>/100</small></span>
      <span class="status-badge ${s.status}">${SUB_STATUS[s.status]}</span>
      ${s.status === 'pending' ? `<button class="icon-button" data-sub-withdraw="${escapeHtml(s.id)}" aria-label="Hủy bài nộp">${icon('stop')}</button>` : ''}
    </div>`).join('') : '<p class="teacher-empty">Chưa nộp bài nào. Hoàn thành karaoke / luyện tai / gõ nhịp rồi bấm “Nộp bài cho giáo viên”.</p>';
}

function addSuggestion() {
  const title = $('#feedback-title').value.trim();
  if (!title) { showToast('Hãy nhập tên bài / bản nhạc muốn bổ sung.'); return; }
  content.suggestions.push({ id: uid('sug'), kind: $('#feedback-kind').value, title, note: $('#feedback-note').value.trim(), by: currentUser ? currentUser.name : 'Khách', status: 'pending', createdAt: new Date().toISOString() });
  saveContent();
  $('#feedback-title').value = ''; $('#feedback-note').value = '';
  renderHomeFeedback();
  showToast('Cảm ơn góp ý! Đề xuất của bạn đang chờ xem xét.');
}

function renderHomeFeedback() {
  const list = $('#feedback-list');
  if (!list) return;
  list.innerHTML = content.suggestions.length ? content.suggestions.slice().reverse().map((s) => `
    <div class="feedback-item"><span><strong>${escapeHtml(s.title)}</strong><small>${s.kind === 'song' ? 'Bài hát' : 'Bản nhạc'} · ${escapeHtml(s.by)}${s.note ? ' · ' + escapeHtml(s.note) : ''}</small></span><span class="status-badge ${s.status}">${SUB_STATUS[s.status] || 'Đang chờ'}</span></div>`).join('') : '<p class="teacher-empty">Chưa có góp ý nào. Hãy đề xuất bài hát hoặc bản nhạc bạn muốn thêm.</p>';
}

function reviewSuggestion(id, status) {
  const s = content.suggestions.find((x) => x.id === id);
  if (!s) return;
  s.status = status;
  saveContent(); renderTeacherDashboard(); renderHomeFeedback();
  showToast(status === 'approved' ? 'Đã tiếp nhận góp ý.' : 'Đã từ chối góp ý.');
}

function renderTeacherDashboard() {
  const users = loadUsers();
  const students = users.filter((u) => u.role === 'student').length;
  const pending = content.submissions.filter((s) => s.status === 'pending').length;
  const teacherBody = $('#teacher-body');
  if (!teacherBody) return;
  teacherBody.innerHTML =`
    <div class="admin-stats">
      <div class="stat-item"><span class="stat-icon lime">${icon('user')}</span><span><small>HỌC SINH</small><strong>${students}</strong></span></div>
      <div class="stat-item"><span class="stat-icon peach">${icon('music')}</span><span><small>BÀI HÁT</small><strong>${content.songs.length}</strong></span></div>
      <div class="stat-item"><span class="stat-icon blue">${icon('headphones')}</span><span><small>BÀI TẬP NGHE</small><strong>${content.listening.length}</strong></span></div>
      <div class="stat-item"><span class="stat-icon lavender">${icon('book')}</span><span><small>BÀI GIẢNG</small><strong>${content.lessons.length}</strong></span></div>
      <div class="stat-item"><span class="stat-icon coral">${icon('clipboard')}</span><span><small>BÀI CHỜ CHẤM</small><strong>${pending}</strong></span></div>
    </div>
    <div class="admin-panel">
      <div class="teacher-list-head"><span>GÓP Ý BỔ SUNG THƯ VIỆN (${content.suggestions.length})</span><span class="section-note">Từ khách & học sinh</span></div>
      <div class="teacher-list">${content.suggestions.length ? content.suggestions.slice().reverse().map((s) => `
        <div class="teacher-item"><span><strong>${escapeHtml(s.title)}</strong><small>${s.kind === 'song' ? 'Bài hát' : 'Bản nhạc'} · ${escapeHtml(s.by)}${s.note ? ' · ' + escapeHtml(s.note) : ''}</small></span>
        <span class="teacher-item-actions"><span class="status-badge ${s.status}">${SUB_STATUS[s.status] || 'Đang chờ'}</span>
        ${s.status === 'pending' ? `<button class="icon-button" data-sugg-approve="${escapeHtml(s.id)}" aria-label="Tiếp nhận">${icon('check')}</button><button class="icon-button" data-sugg-reject="${escapeHtml(s.id)}" aria-label="Từ chối">${icon('stop')}</button>` : ''}</span></div>`).join('') : '<p class="teacher-empty">Chưa có góp ý nào.</p>'}</div>
    </div>`;
}

function renderTeacherGrading() {
  const subs = content.submissions.filter((s) => gradingFilter === 'all' ? true : s.status === gradingFilter);
  const teacherBody = $('#teacher-body');
  if (!teacherBody) return;
  teacherBody.innerHTML =`
    <div class="teacher-list-head"><span>BÀI NỘP CỦA HỌC SINH (${subs.length})</span>
      <select id="grading-filter" aria-label="Lọc trạng thái">
        ${[['all', 'Tất cả'], ['pending', 'Đang chờ'], ['approved', 'Hoàn thành'], ['rejected', 'Bị từ chối'], ['cancelled', 'Đã hủy']].map(([v, l]) => `<option value="${v}" ${gradingFilter === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
    </div>
    <div class="grading-list">${subs.length ? subs.slice().reverse().map((s) => `
      <div class="grading-item ${s.status}">
        <div class="grading-head"><span class="avatar-initials">${escapeHtml(initials(s.userName))}</span>
          <span class="sub-copy"><strong>${escapeHtml(s.userName)}${s.className ? ' · ' + escapeHtml(s.className) : ''}</strong><small>${KIND_LABEL[s.kind] || s.kind} · ${escapeHtml(s.title)} · ${escapeHtml(s.detail || '')}</small></span>
          <span class="sub-score">${s.score}<small>/100</small></span><span class="status-badge ${s.status}">${SUB_STATUS[s.status]}</span></div>
        ${s.status === 'pending' ? `
          <div class="grading-form">
            <input class="text-input" id="gs-${escapeHtml(s.id)}" type="number" min="0" max="100" placeholder="Điểm lại (tuỳ chọn)" aria-label="Điểm lại">
            <input class="text-input" id="gf-${escapeHtml(s.id)}" placeholder="Phản hồi cho học sinh" aria-label="Phản hồi">
            <button class="button button-lime" data-grade-approve="${escapeHtml(s.id)}">${icon('check')} Đạt</button>
            <button class="button button-outline" data-grade-reject="${escapeHtml(s.id)}">${icon('stop')} Chưa đạt</button>
          </div>` : (s.feedback ? `<p class="sub-feedback">Phản hồi: ${escapeHtml(s.feedback)}${s.gradedBy ? ' · ' + escapeHtml(s.gradedBy) : ''}</p>` : '')}
      </div>`).join('') : '<p class="teacher-empty">Không có bài nộp nào ở trạng thái này.</p>'}</div>`;
}

function gradeSubmission(id, status) {
  const sub = content.submissions.find((s) => s.id === id);
  if (!sub || sub.status !== 'pending') return;
  const feedback = $(`#gf-${id}`)?.value.trim() || '';
  const override = $(`#gs-${id}`)?.value;
  if (override !== '' && override !== undefined && Number.isFinite(Number(override))) sub.score = clamp(Math.round(Number(override)), 0, 100);
  sub.status = status;
  sub.feedback = feedback || (status === 'approved' ? 'Bài đạt yêu cầu.' : 'Cần luyện thêm và nộp lại.');
  sub.gradedBy = currentUser ? currentUser.name : '';
  sub.gradedAt = new Date().toISOString();
  saveContent(); renderTeacherGrading(); renderHomeSubmissions();
  showToast(status === 'approved' ? 'Đã chấm đạt và gửi phản hồi.' : 'Đã đánh dấu chưa đạt kèm phản hồi.');
}

function renderTeacherAnalysis() {
  const active = content.submissions.filter((s) => s.status !== 'cancelled');
  const groups = new Map();
  active.forEach((s) => { const key = s.className || 'Chưa xếp lớp'; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(s); });
  const rows = [...groups.entries()].map(([cls, list]) => {
    const avg = (kind) => { const set = list.filter((s) => s.kind === kind); return set.length ? Math.round(set.reduce((a, b) => a + b.score, 0) / set.length) : null; };
    const pitch = avg('karaoke'); const rhythm = avg('rhythm'); const ear = avg('ear');
    const pass = Math.round(list.filter((s) => s.score >= 70).length / list.length * 100);
    return { cls, count: list.length, pitch, rhythm, ear, pass };
  });
  const teacherBody = $('#teacher-body');
  if (!teacherBody) return;
  teacherBody.innerHTML =`
    <div class="teacher-list-head"><span>MỨC ĐẠT CHUẨN CAO ĐỘ / NHỊP THEO LỚP</span><span class="section-note">Chuẩn đạt: điểm ≥ 70</span></div>
    ${rows.length ? `<div class="analysis-table-wrap"><table class="analysis-table">
      <thead><tr><th>Lớp</th><th>Bài nộp</th><th>Cao độ (hát)</th><th>Nhịp (gõ)</th><th>Tai nghe</th><th>Tỉ lệ đạt</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td>${escapeHtml(r.cls)}</td><td>${r.count}</td><td>${r.pitch === null ? '—' : r.pitch}</td><td>${r.rhythm === null ? '—' : r.rhythm}</td><td>${r.ear === null ? '—' : r.ear}</td><td><span class="status-badge ${r.pass >= 70 ? 'approved' : r.pass >= 40 ? 'pending' : 'rejected'}">${r.pass}%</span></td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="teacher-empty">Chưa có bài nộp nào để phân tích. Học sinh nộp bài sau khi luyện tập.</p>'}`;
}

function bindEvents() {
  $('.skip-link').addEventListener('click', (event) => {
    event.preventDefault();
    const main = $('#main-content');
    main.focus({ preventScroll: true });
    main.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.addEventListener('click', (event) => {
    const lessonButton = event.target.closest('[data-lesson]');
    if (lessonButton) {
      const index = Number(lessonButton.dataset.lesson);
      if (PAGE === 'learn') { renderLesson(index); $('.lesson-reader').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      else switchView('learn', { lesson: index });
      return;
    }
    const lessonNav = event.target.closest('[data-lesson-nav]');
    if (lessonNav && !lessonNav.disabled) { renderLesson(Number(lessonNav.dataset.lessonNav)); $('.lesson-reader').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });

  // Home
  if ($('#quick-mic')) {
    $('#quick-mic').addEventListener('click', async () => { if (mic.active) stopMic(); else await startMic(); });
    $('#quick-practice-link').addEventListener('click', () => switchView('practice'));
    $('#continue-learning').addEventListener('click', () => {
      const next = lessons.findIndex((_, index) => !progress.completedLessons.includes(index));
      switchView('learn', { lesson: next === -1 ? 0 : next });
    });
    $('#home-submissions').addEventListener('click', (event) => {
      const w = event.target.closest('[data-sub-withdraw]');
      if (w) withdrawSubmission(w.dataset.subWithdraw);
    });
  }

  // Guest & student feedback
  if ($('#feedback-submit')) $('#feedback-submit').addEventListener('click', addSuggestion);

  // Learning
  if ($('#lesson-content')) {
    $('#lesson-content').addEventListener('click', (event) => {
      const noteButton = event.target.closest('[data-midi]');
      if (noteButton) {
        playTone(Number(noteButton.dataset.midi), 0.75, 0, 'sine', 0.14);
        noteButton.classList.add('playing');
        setTimeout(() => noteButton.classList.remove('playing'), 350);
      }
      const rhythmButton = event.target.closest('[data-beats]');
      if (rhythmButton) playRhythm(Number(rhythmButton.dataset.beats));
      const chordButton = event.target.closest('[data-chord]');
      if (chordButton) playChord(chordButton.dataset.chord);
      const drumDemo = event.target.closest('[data-drum-demo]');
      if (drumDemo) { playDrumSound(drumDemo.dataset.drumDemo); drumDemo.classList.add('playing'); setTimeout(() => drumDemo.classList.remove('playing'), 300); }
      const drumPattern = event.target.closest('[data-drum-pattern]');
      if (drumPattern) { playDrumPattern(drumPattern.dataset.drumPattern); drumPattern.classList.add('playing'); setTimeout(() => drumPattern.classList.remove('playing'), 1600); }
      if (event.target.closest('[data-demo-breathe]')) startBreathingDemo(event.target.closest('[data-demo-breathe]'));
      if (event.target.closest('#complete-lesson')) {
        if (!progress.completedLessons.includes(currentLesson)) {
          progress.completedLessons.push(currentLesson);
          saveProgress();
          renderProgress();
          renderRoadmap();
          renderLesson(currentLesson);
          showToast('Đã hoàn thành bài học. Tiến độ của bạn đã được lưu.');
        } else showToast('Bạn đã hoàn thành bài học này.');
      }
    });
    $$('[data-learn-track]').forEach((button) => button.addEventListener('click', () => setLearnTrack(button.dataset.learnTrack)));
  }

  // Voice practice
  if ($('#start-practice')) {
    $$('[data-practice-mode]').forEach((button) => button.addEventListener('click', () => setPracticeMode(button.dataset.practiceMode)));
    $('#hear-target').addEventListener('click', () => playTone(Number($('.note-chip.active')?.dataset.midi || 60), 0.8, 0, 'sine', 0.13));
    $('#start-practice').addEventListener('click', startPractice);
    $('#stop-practice').addEventListener('click', stopPractice);
    $('#note-selector').addEventListener('click', (event) => {
      const button = event.target.closest('[data-midi]');
      if (!button) return;
      $$('#note-selector .note-chip').forEach((chip) => chip.classList.toggle('active', chip === button));
      $('#target-name').textContent = noteLabel(Number(button.dataset.midi));
      updateStageTarget();
    });
    $('#melody-select').addEventListener('change', renderMelodyPreview);
    $('#hear-melody').addEventListener('click', playMelodyReference);
  }

  // Instruments
  if ($('#piano-keyboard')) {
    $$('[data-instrument]').forEach((button) => button.addEventListener('click', () => setInstrument(button.dataset.instrument)));
    $('#octave-down').addEventListener('click', () => { pianoOctave--; renderPiano(); });
    $('#octave-up').addEventListener('click', () => { pianoOctave++; renderPiano(); });
    $('#piano-keyboard').addEventListener('pointerdown', (event) => {
      const key = event.target.closest('.piano-key');
      if (!key) return;
      event.preventDefault();
      playPianoNote(Number(key.dataset.midi));
    });
    $('#piano-keyboard').addEventListener('pointerup', (event) => event.target.closest('.piano-key')?.classList.remove('active'));
    $('#piano-keyboard').addEventListener('pointerleave', (event) => event.target.closest('.piano-key')?.classList.remove('active'));
    $('#piano-keyboard').addEventListener('click', (event) => {
      const key = event.target.closest('.piano-key');
      if (key && event.detail === 0) playPianoNote(Number(key.dataset.midi));
    });
    $('#chord-buttons').innerHTML = Object.keys(chords).map((name) => `<button data-chord="${name}">${name}</button>`).join('');
    $('#chord-buttons').addEventListener('click', (event) => {
      const button = event.target.closest('[data-chord]');
      if (button) playChord(button.dataset.chord);
    });
    $('#drum-grid').addEventListener('pointerdown', (event) => {
      const pad = event.target.closest('[data-drum]');
      if (!pad) return;
      event.preventDefault();
      playDrum(pad.dataset.drum);
    });
    $('#drum-grid').addEventListener('click', (event) => {
      const pad = event.target.closest('[data-drum]');
      if (pad && event.detail === 0) playDrum(pad.dataset.drum);
    });
    $('#bpm-slider').addEventListener('input', (event) => setBpm(event.target.value));
    $('#bpm-number').addEventListener('change', (event) => setBpm(event.target.value));
    $('#time-signature').addEventListener('change', (event) => { metronome.beats = Number(event.target.value); metronome.beat = 0; renderBeats(); });
    $('#metronome-toggle').addEventListener('click', () => metronome.running ? stopMetronome() : startMetronome());
    $('#tap-tempo').addEventListener('click', () => {
      const now = performance.now();
      metronome.taps = metronome.taps.filter((time) => now - time < 2200);
      metronome.taps.push(now);
      if (metronome.taps.length > 1) {
        const intervals = metronome.taps.slice(1).map((time, index) => time - metronome.taps[index]);
        const average = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
        setBpm(60000 / average);
      }
    });
    $('#instrument-volume').addEventListener('input', (event) => {
      instrumentVolume = Number(event.target.value) / 100;
      if (instrumentBus) instrumentBus.gain.setTargetAtTime(instrumentVolume, audioContext.currentTime, 0.02);
      $('#volume-value').textContent = `${event.target.value}%`;
    });
  }

  // Quiz (nhường quyền cho module js/modules/quiz.js khi đã nạp)
  if ($('#quiz-app') && !window.MelodEduQuiz) $('#quiz-app').addEventListener('click', (event) => {
    if (event.target.closest('#quiz-start')) { startQuiz(); return; }
    const option = event.target.closest('[data-quiz-option]');
    if (option) { selectQuizOption(Number(option.dataset.quizOption)); return; }
    if (event.target.closest('#quiz-next')) { nextQuizQuestion(); return; }
    if (event.target.closest('#quiz-retry')) { startQuiz(); return; }
  });

  // Karaoke
  if ($('#karaoke-app')) {
    $('#karaoke-app').addEventListener('click', (event) => {
      if (event.target.closest('#karaoke-play')) { startKaraoke(); return; }
      if (event.target.closest('#karaoke-stop')) { stopKaraoke(); return; }
      if (event.target.closest('#karaoke-submit')) { const btn = event.target.closest('#karaoke-submit'); if (submitResult()) { btn.disabled = true; btn.innerHTML = `${icon('check')} Đã nộp · chờ chấm`; } return; }
      const card = event.target.closest('[data-song]');
      if (card) loadKaraokeSong(card.dataset.song);
    });
    $('#karaoke-app').addEventListener('change', (event) => {
      if (event.target.id === 'karaoke-select') loadKaraokeSong(event.target.value);
      if (event.target.id === 'karaoke-guide') karaoke.guide = event.target.checked;
      if (event.target.id === 'karaoke-sing') karaoke.sing = event.target.checked;
      if (event.target.id === 'library-genre') { libFilter.genre = event.target.value; renderKaraokeLibrary(); }
      if (event.target.id === 'library-level') { libFilter.level = event.target.value; renderKaraokeLibrary(); }
    });
    $('#karaoke-app').addEventListener('input', (event) => {
      if (event.target.id === 'library-search') { libFilter.q = event.target.value; renderKaraokeLibrary(); }
    });
  }

  // Ear training
  if ($('#ear-app')) $('#ear-app').addEventListener('click', (event) => {
    const mode = event.target.closest('[data-ear-mode]');
    if (mode) { stopEar(); ear.mode = mode.dataset.earMode; ear.started = false; ear.finished = false; renderEar(); return; }
    if (event.target.closest('#ear-start')) { startEar(); return; }
    if (event.target.closest('#ear-replay')) { const q = ear.questions[ear.index]; if (q) { if (q.type === 'custom') playCustomAudio(q.custom); else playEarQuestion(q); } return; }
    const option = event.target.closest('[data-ear-option]');
    if (option) { ear.selected = Number(option.dataset.earOption); $$('#ear-body [data-ear-option]').forEach((el) => { const on = Number(el.dataset.earOption) === ear.selected; el.classList.toggle('selected', on); el.setAttribute('aria-pressed', on); }); return; }
    if (event.target.closest('#ear-next')) { nextEar(); return; }
    if (event.target.closest('#ear-retry')) { ear.started = false; ear.finished = false; renderEar(); return; }
    if (event.target.closest('#ear-submit')) { const btn = event.target.closest('#ear-submit'); if (submitResult()) { btn.disabled = true; btn.innerHTML = `${icon('check')} Đã nộp`; } return; }
    if (event.target.closest('#rhythm-start')) { startRhythm(); return; }
    if (event.target.closest('#rhythm-tap')) { tapRhythm(); return; }
    if (event.target.closest('#rhythm-submit')) { const btn = event.target.closest('#rhythm-submit'); if (submitResult()) { btn.disabled = true; btn.innerHTML = `${icon('check')} Đã nộp`; } return; }
  });

  // Teacher studio
  if ($('#teacher-app')) {
    $('#teacher-app').addEventListener('click', (event) => {
      if (event.target.closest('#song-new')) { renderSongEditor(null); return; }
      if (event.target.closest('#song-preview')) { previewSongForm(); return; }
      if (event.target.closest('#song-save')) { saveSongForm(); return; }
      const songEdit = event.target.closest('[data-song-edit]');
      if (songEdit) { renderSongEditor(content.songs.find((s) => s.id === songEdit.dataset.songEdit)); return; }
      const songDelete = event.target.closest('[data-song-delete]');
      if (songDelete) { if (confirm('Xóa bài hát này khỏi thư viện?')) { content.songs = content.songs.filter((s) => s.id !== songDelete.dataset.songDelete); saveContent(); renderTeacherSongs(); showToast('Đã xóa bài hát.'); } return; }
      const songArchive = event.target.closest('[data-song-archive]');
      if (songArchive) { const s = content.songs.find((x) => x.id === songArchive.dataset.songArchive); if (s) { s.archived = !s.archived; saveContent(); renderTeacherSongs(); showToast(s.archived ? 'Đã lưu trữ bài hát (ẩn khỏi học sinh).' : 'Đã bỏ lưu trữ, bài hát hiển thị lại.'); } return; }
      const suggApprove = event.target.closest('[data-sugg-approve]');
      if (suggApprove) { reviewSuggestion(suggApprove.dataset.suggApprove, 'approved'); return; }
      const suggReject = event.target.closest('[data-sugg-reject]');
      if (suggReject) { reviewSuggestion(suggReject.dataset.suggReject, 'rejected'); return; }
      const gradeApprove = event.target.closest('[data-grade-approve]');
      if (gradeApprove) { gradeSubmission(gradeApprove.dataset.gradeApprove, 'approved'); return; }
      const gradeReject = event.target.closest('[data-grade-reject]');
      if (gradeReject) { gradeSubmission(gradeReject.dataset.gradeReject, 'rejected'); return; }
      if (event.target.closest('#listen-new')) { renderListenEditor(null); return; }
      if (event.target.closest('#listen-preview')) { const kind = $('#listen-kind').value; playCustomAudio({ kind, root: Number($('#listen-root').value), value: kind === 'interval' ? Number($('#listen-value').value) : $('#listen-value')?.value }); return; }
      if (event.target.closest('#listen-save')) { saveListenForm(); return; }
      const listenEdit = event.target.closest('[data-listen-edit]');
      if (listenEdit) { renderListenEditor(content.listening.find((l) => l.id === listenEdit.dataset.listenEdit)); return; }
      const listenDelete = event.target.closest('[data-listen-delete]');
      if (listenDelete) { if (confirm('Xóa bài tập nghe này?')) { content.listening = content.listening.filter((l) => l.id !== listenDelete.dataset.listenDelete); saveContent(); renderTeacherListening(); showToast('Đã xóa bài nghe.'); } return; }
      if (event.target.closest('#tlesson-new')) { renderTLessonEditor(null); return; }
      if (event.target.closest('#tlesson-save')) { saveTLessonForm(); return; }
      const tEdit = event.target.closest('[data-tlesson-edit]');
      if (tEdit) { renderTLessonEditor(content.lessons.find((l) => l.id === tEdit.dataset.tlessonEdit)); return; }
      const tDelete = event.target.closest('[data-tlesson-delete]');
      if (tDelete) { if (confirm('Xóa bài giảng này?')) { content.lessons = content.lessons.filter((l) => l.id !== tDelete.dataset.tlessonDelete); saveContent(); syncCustomLessons(); renderTeacherLessons(); showToast('Đã xóa bài giảng.'); } return; }
    });
    $('#teacher-app').addEventListener('change', (event) => {
      if (event.target.id === 'listen-kind') syncListenValueField();
      if (event.target.id === 'listen-options') syncListenAnswerOptions();
      if (event.target.id === 'grading-filter') { gradingFilter = event.target.value; renderTeacherGrading(); }
    });
  }

  // Admin
  if ($('#admin-app')) {
    $('#admin-app').addEventListener('submit', (event) => {
      const form = event.target;
      if (form.id === 'admin-create-form') { event.preventDefault(); adminCreateUser(); return; }
      if (form.id === 'admin-class-form') { event.preventDefault(); adminCreateClass(); return; }
      const catForm = form.closest('[data-cat-form]');
      if (catForm) { event.preventDefault(); catalogAdd(catForm.dataset.catForm); }
    });
    $('#admin-app').addEventListener('change', (event) => {
      const role = event.target.closest('[data-user-role]');
      if (role) { changeUserRole(role.dataset.userRole, role.value); return; }
      const cls = event.target.closest('[data-user-class]');
      if (cls) { changeUserClass(cls.dataset.userClass, cls.value); return; }
      const classTeacher = event.target.closest('[data-class-teacher]');
      if (classTeacher) { adminSetClassTeacher(classTeacher.dataset.classTeacher, classTeacher.value); return; }
      const studentClass = event.target.closest('[data-student-class]');
      if (studentClass) adminAssignStudent(studentClass.dataset.studentClass, studentClass.value);
    });
    $('#admin-app').addEventListener('click', (event) => {
      const catRemove = event.target.closest('[data-cat-remove]');
      if (catRemove) { catalogRemove(catRemove.dataset.catRemove, catRemove.dataset.catValue); return; }
      const del = event.target.closest('[data-user-delete]');
      if (del && !del.disabled) { deleteUser(del.dataset.userDelete); return; }
      const rename = event.target.closest('[data-class-rename]');
      if (rename) { adminRenameClass(rename.dataset.classRename); return; }
      const classDel = event.target.closest('[data-class-delete]');
      if (classDel) { adminDeleteClass(classDel.dataset.classDelete); return; }
      const unassign = event.target.closest('[data-student-unassign]');
      if (unassign) adminAssignStudent(unassign.dataset.studentUnassign, '');
    });
  }

  // Auth & account
  $('#account-button').addEventListener('click', openAuthDialog);
  $('#auth-dialog').addEventListener('click', (event) => {
    if (event.target.closest('#close-auth')) { $('#auth-dialog').close(); return; }
    const tab = event.target.closest('[data-auth-tab]');
    if (tab) { authTab = tab.dataset.authTab; renderAuthDialog(); return; }
    if (event.target === $('#auth-dialog')) $('#auth-dialog').close();
  });
  $('#auth-dialog').addEventListener('submit', submitAuth);
  $('#account-dialog').addEventListener('click', (event) => {
    if (event.target.closest('#close-account')) { $('#account-dialog').close(); return; }
    if (event.target.closest('#logout-button')) { logoutUser(); return; }
    if (event.target === $('#account-dialog')) $('#account-dialog').close();
  });
  const moreButton = $('#more-button');
  if (moreButton) moreButton.addEventListener('click', openMoreDialog);
  $('#more-dialog').addEventListener('click', (event) => {
    if (event.target.closest('#close-more')) { $('#more-dialog').close(); return; }
    if (event.target.closest('#more-account')) { $('#more-dialog').close(); openAuthDialog(); return; }
    if (event.target === $('#more-dialog')) $('#more-dialog').close();
  });
  const deniedLogin = $('#denied-login');
  if (deniedLogin) deniedLogin.addEventListener('click', openAuthDialog);

  ['#help-button', '#sidebar-help', '#footer-help'].forEach((selector) => $(selector).addEventListener('click', openHelp));
  $('#close-help').addEventListener('click', () => $('#help-dialog').close());
  $('#help-done').addEventListener('click', () => $('#help-dialog').close());
  $('#help-dialog').addEventListener('click', (event) => { if (event.target === $('#help-dialog')) $('#help-dialog').close(); });
  document.addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) return;
    if (currentView() === 'ear' && ear.rhythm && !ear.rhythm.done && event.code === 'Space') { event.preventDefault(); tapRhythm(); return; }
    if (currentView() !== 'instruments') return;
    const key = event.key.toLowerCase();
    if (currentInstrument === 'piano' && pianoKeyMap[key] !== undefined) {
      event.preventDefault();
      playPianoNote(pianoBase + pianoKeyMap[key]);
    } else if (currentInstrument === 'drums') {
      const drum = drums.find((item) => item.key === key);
      if (drum) { event.preventDefault(); playDrum(drum.type); }
    }
  });
  window.addEventListener('pagehide', () => {
    practiceSession++;
    countdownToken++;
    exercise = null;
    setPracticeRunning(false);
    stopMic();
    stopKaraoke();
    stopEar();
    if (metronome.running) stopMetronome();
  });
}

function storageAvailable() {
  try { localStorage.setItem('melodedu-storage-test', '1'); localStorage.removeItem('melodedu-storage-test'); return true; } catch { return false; }
}

async function initialize() {
  $('#today-label').textContent = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' }).format(new Date());
  if (!storageAvailable()) {
    const alert = document.createElement('p');
    alert.className = 'state-error';
    alert.setAttribute('role', 'alert');
    alert.innerHTML = `${icon('info')}<span><strong>Lỗi lưu trữ.</strong> Trình duyệt đang chặn localStorage nên tiến độ và tài khoản không thể lưu. Hãy tắt chế độ ẩn danh hoặc cho phép cookie rồi tải lại trang.</span>`;
    $('#main-content').prepend(alert);
  }
  try {
    if (window.MelodEduAPI && typeof window.MelodEduAPI.init === 'function') await window.MelodEduAPI.init();
  } catch (error) {
    handleDataError(error);
  }
  content = loadContent();
  syncCustomLessons();
  await ensureSeedUsers();
  currentUser = restoreSession();
  reloadProgressForUser();
  refreshPage();
  bindEvents();
  window.addEventListener('melodedu:api-error', (event) => {
    const detail = event && event.detail ? event.detail : null;
    if (detail && detail.phase !== 'init') renderApiStatusBanner(detail.error || detail);
  });
  const apiStatus = window.MelodEduAPI && typeof window.MelodEduAPI.status === 'function' ? window.MelodEduAPI.status() : null;
  renderApiStatusBanner(apiStatus && apiStatus.usingFallback ? apiStatus.lastError : null);
  // Đồng bộ lại UI sau khi main.js (Người 3) khởi tạo xong ở DOMContentLoaded.
  setTimeout(() => { if (typeof window.applyAuthState === 'function') applyAuthState(); }, 0);
}

initialize();
