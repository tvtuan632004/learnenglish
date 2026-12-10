# English Workspace — Master Specification

**Version:** 0.5 | **Ngày:** 2026-12-10 | **Trạng thái:** Baseline nghiệp vụ và thiết kế; chưa phê duyệt triển khai toàn bộ.

Tài liệu tổng hợp các quyết định trong cuộc thảo luận, dùng làm nguồn tham chiếu cho Product Owner, BA, UI/UX, DEV và QC. Không phải báo cáo về một repo đã được kiểm tra hoặc triển khai.

## 1. Product vision và phạm vi

- Website học tiếng Anh cá nhân, dự kiến sử dụng ít nhất một năm; ưu tiên kiến thức thực chất, dễ học hằng ngày, không biến việc xây website thành mục tiêu thay thế học tiếng Anh.
- Không tích hợp LLM API hoặc dịch vụ API trả phí. Nội dung được biên soạn bên ngoài, nhập vào hệ thống; chấm đáp án bằng quy tắc và dữ liệu có sẵn.
- Thiết kế giao diện đơn giản, chỉn chu; backend đầy đủ chức năng; database có thể mở rộng và bảo toàn lịch sử học.
- Design First → Specification → Implementation → QC → UAT. Hạn chế làm tới đâu sửa tới đó.
- Người dùng được tự chọn module hôm nay, ngày mai; bên trong từng lộ trình phải đạt điều kiện tiên quyết mới được học bài kế tiếp.

## 2. Quyết định đã chốt

| Hạng mục | Quyết định |
|---|---|
| Knowledge taxonomy | Bám sát tài liệu người dùng cung cấp rồi bổ sung phần thiếu |
| UI/UX | Dashboard đơn giản, trang học chuyên sâu; lấy Editorial Workspace V4 làm hướng thẩm mỹ tạm duyệt 7/10; chưa khóa UI cuối |
| Frontend | React + TypeScript + Tailwind CSS |
| Backend | Python + FastAPI |
| Database | SQLite + SQLAlchemy + Alembic + FTS5 |
| Storage | SSD 1 TB: app, runtime, DB, index, cache; HDD 4 TB: dữ liệu nặng, nguồn tài liệu, gói cập nhật, backup |
| Learning progression | Điều kiện hoàn thành riêng theo loại bài; tuần tự trong từng lộ trình |
| Vocabulary | Chu kỳ 7 ngày; kiểm tra từ cũ trước khi học từ mới; lưu lịch sử theo tuần, có thể quay lại ôn |
| Content | Công thức, ví dụ, mẹo, bài tập, từ vựng, đề thi có thể thêm/sửa mà không đổi source code |
| Release scope | P0: account, grammar, vocabulary, tips, assessment, CMS, My Learning; IELTS P1 (sau phiên bản đầu) |
| Grammar × Vocabulary | Ưu tiên ví dụ dùng từ đã học; không có quota ngữ pháp theo ngày/tuần |
| Learning Analytics | Theo dõi lịch sử, tiến độ, lỗi sai và báo cáo tuần/tháng; không KPI bắt buộc |
| Coding Agent | Tự triển khai các phase nhỏ đã được duyệt; kiểm thử; chỉ hỏi khi có quyết định quan trọng |

## 3. Actors và phạm vi chức năng

- **Product Owner:** người dùng, duyệt yêu cầu và nghiệm thu.
- **Learner:** học, luyện tập, kiểm tra, ôn tập, quản lý tiến độ cá nhân.
- **Administrator:** quản lý tài khoản được cấp quyền, nội dung, import/export, backup/restore.
- **Content Provider:** ChatGPT hoặc công cụ bên ngoài hỗ trợ biên soạn gói dữ liệu khi được yêu cầu; không kết nối API trực tiếp với web.
- **BA/UI/UX/Architect/Data Engineer:** phân tích nghiệp vụ, thiết kế và chuẩn dữ liệu trước khi triển khai.
- **DEV/QC:** Coding Agent triển khai; QC kiểm chứng độc lập theo acceptance criteria.

```mermaid
flowchart LR
 L[Learner] --> W[English Workspace]
 A[Administrator] --> W
 S[Raw documents and media] --> A
 C[External content authoring] --> A
 W --> K[Knowledge and practice]
 W --> P[Personal learning records]
```

## 4. Frontend sitemap và thiết kế

Chỉ có sáu mục điều hướng chính: Home và năm khu vực Grammar, Vocabulary, Tips & Tricks, IELTS, My Learning. Settings, Account và quản trị không làm rối sidebar chính. My Learning là khu vực hỗ trợ, không bắt buộc khóa các thao tác ôn tập theo thứ tự giả tạo.

| Màn hình | Chức năng chính |
|---|---|
| Login | Username/password, lỗi xác thực, phiên đăng nhập |
| Home | Tiếp tục bài đang học, 4 khu vực môn học, ôn tập đến hạn, tiến độ gọn |
| Grammar | Danh mục đa cấp, lộ trình, bài học, công thức, ví dụ, tips, bài tập, assessment |
| Vocabulary | Chu kỳ tuần hiện tại, kiểm tra từ cũ, học từ mới, chi tiết từ, kiểm tra cuối buổi/tuần, lịch sử tuần |
| Tips & Tricks | Danh mục, chi tiết mẹo, ví dụ đúng/sai, kiến thức liên quan, kiểm tra ngắn |
| IELTS | Coming Soon ở P0; bốn kỹ năng, chiến thuật, luyện tập và thi thử ở P1 |
| My Learning | Progress, review, flashcards, mistakes, notes, bookmarks, lịch sử học/thi |
| Search | Tra cứu Anh/Việt, lọc loại nội dung, dẫn đến bài liên quan, không vượt khóa học |
| Account / Settings | Profile, đổi mật khẩu, đăng xuất, theme |
| Content Admin | Danh sách nội dung, CRUD, import, validate, preview, publish, phiên bản, export, backup/restore |

**Design direction — Editorial Workspace V4 (tạm duyệt 7/10):** lấy cảm hứng từ Notion và sách điện tử; đơn giản nhưng đẹp, có cá tính, không giống admin dashboard. V3 giữ vai trò tham chiếu chức năng; V4 thay đổi cách trình bày, không thay đổi nghiệp vụ. Người dùng đánh giá bản preview V4 rút gọn 7/10, chấp nhận làm hướng tiếp tục, chưa phải nghiệm thu UI cuối.

### 4.1 Design system và màn hình

- Palette tham chiếu: Paper `#FCFBF8`, Ivory `#F2F1EC`, Forest `#35664F`, Sage `#E9EEE5`, Ink `#272D29`. Tiêu đề editorial serif (Georgia trong prototype), nội dung sans-serif dễ đọc tiếng Việt; font chính thức chưa chốt.
- Sidebar gọn, breadcrumb, tìm kiếm Anh/Việt, Light/Dark Mode; desktop-first và responsive. Bố cục mở, nhiều khoảng trắng, đường phân cách nhẹ, ít card, micro-interaction nhẹ; ưu tiên độ tương phản, focus và khả năng đọc.
- Home: lời chào ngắn, khối Continue Learning có minh họa nhẹ, thư viện môn học theo chapter, ôn tập cần thiết. Không dồn biểu đồ vào Home.
- Grammar: mục lục và trạng thái mở khóa, bài đọc theo Theory/Formulas/Examples/Tips/Practice; ví dụ liên kết từ đã học, giải thích song ngữ, chuyển ví dụ và quay lại bài. Không giới hạn số ví dụ.
- Vocabulary: chu kỳ tuần, số từ đã học/nhớ đúng/cần ôn, lịch 7 ngày, daily review bắt buộc, học từ mới, daily assessment, weekly assessment và journal chi tiết; trang từ có Meaning/Word Family/Usage/Collocations và ví dụ các cấu trúc câu.
- Tips: dạng ghi chú sách, ví dụ đúng/sai, quick check và chủ đề tiếp theo. Assessment: câu hỏi rõ ràng, feedback theo mode, lời giải và liên kết kiến thức.
- My Learning: journal tiến độ, lịch sử, lỗi sai, review, ghi chú và báo cáo; không khóa theo lộ trình. IELTS Coming Soon ở P0.
- Settings: account/security, appearance, CMS và storage/backup; màn hình quản trị cần hỗ trợ đầy đủ nghiệp vụ, không chỉ hiển thị tóm tắt.
- Prototype HTML V4 từng lỗi inline visualization; đã thay bằng preview tương tác rút gọn. Không sao chép giới hạn của preview thành giới hạn sản phẩm; dữ liệu, ngưỡng điểm, trạng thái tiến độ trong preview chỉ minh họa. Chưa có backend thực hoặc kiểm thử UI thật.
- Gate UI: hoàn thiện screen inventory, luồng điều hướng, loading/empty/error/locked/success, responsive, accessibility và duyệt lại với Product Owner trước khi khóa baseline triển khai.

## 5. Nghiệp vụ học tập chung

```mermaid
flowchart TD
 A[Login] --> B[Home]
 B --> C[Choose module and lesson]
 C --> D{Prerequisites satisfied?}
 D -->|No| E[Show required lesson]
 E --> C
 D -->|Yes| F[Theory formulas examples tips]
 F --> G[Practice and assessment]
 G --> H{Completion rule passed?}
 H -->|No| I[Save mistakes and review]
 I --> G
 H -->|Yes| J[Save completion and unlock next]
 J --> B
```

- Mỗi module có tiến độ độc lập; không mất tiến độ khi chuyển module, đóng web hoặc đăng nhập lại.
- Bài học có trạng thái LOCKED, AVAILABLE, IN_PROGRESS, ASSESSMENT, COMPLETED. Không đạt assessment quay về luyện tập; bài hoàn thành luôn ôn được.
- Backend phải kiểm tra điều kiện mở khóa; không chỉ ẩn nút ở frontend.
- Điều kiện hoàn thành cấu hình riêng theo loại bài, không hardcode ngưỡng điểm toàn hệ thống.
- Bổ sung ví dụ/công thức/bài tập không tự động hủy trạng thái hoàn thành cũ. Thay đổi lớn về yêu cầu học phải có chính sách migration/version riêng được duyệt.

### 5.1 Shared Exercise & Assessment Engine (đã duyệt; thuộc nghiệp vụ học tập)

Engine dùng chung cho Grammar, Vocabulary và Tips (IELTS mở rộng P1). Hỗ trợ trắc nghiệm, điền từ, nối đáp án, sắp xếp câu, sửa lỗi, word formation, dịch câu; True/False/Not Given và tự luận theo phạm vi thích hợp. Practice Mode hiện đáp án/lời giải từng câu; Assessment Mode chỉ hiện sau khi nộp bài. Câu dịch/tự luận dùng đáp án mẫu, danh sách đáp án được chấp nhận hoặc tự đánh giá; không giả định chấm được mọi cách diễn đạt.

```mermaid
flowchart TD
 A[Question bank and learned vocabulary] --> B[Question selection]
 B --> C[Exercise session]
 C --> D[Answer validation]
 D --> E[Score and explanation]
 E --> F[Save history and mistakes]
 E --> G{Completion rule passed?}
 G -->|Yes| H[Unlock next lesson or group]
 G -->|No| I[Review and retry]
```

Grammar kiểm tra cuối bài; Vocabulary kiểm tra trước từ mới, cuối buổi và cuối tuần; Tips kiểm tra ngắn theo chủ đề. Ngưỡng đạt và chính sách làm lại toàn bài hay chỉ câu sai chưa chốt. Câu hỏi, đáp án, lời giải và liên kết kiến thức có thể bổ sung qua CMS.

## 6. Grammar — kiến thức và ví dụ mở rộng

Danh mục dự kiến (chưa phải taxonomy cuối): parts of speech, sentence structures, tenses/aspect, conditionals (0–3 và mixed), passive voice, reported speech, relative/adverbial clauses, modal verbs, gerund/infinitive, comparisons, inversion, articles/quantifiers, prepositions, subject–verb agreement, liên từ và các cấu trúc nâng cao. Thứ tự và phân cấp sẽ dựa trên tài liệu thực tế.

Mẫu bài học dùng chung: Overview → Theory → Formulas → Examples → Comparison → Tips & Tricks → Common Mistakes → Exercises/Assessment → Related Knowledge. Các section tùy nội dung, không bắt buộc tạo dữ liệu giả cho section không phù hợp.

- Công thức khẳng định, phủ định, nghi vấn và biến thể khi thích hợp; giải thích điều kiện sử dụng, ngoại lệ.
- Ví dụ song ngữ liên kết công thức cụ thể, mức độ và ngữ cảnh (cơ bản, nâng cao, giao tiếp, IELTS).
- Kho ví dụ có thể mở rộng không giới hạn cứng theo bài; phân trang/lọc để giao diện không dài quá mức.
- Một ví dụ có thể tái sử dụng giữa Grammar, Vocabulary, Tips hoặc IELTS qua quan hệ dữ liệu, không sao chép hàng loạt.
- Bài tập có đáp án, lời giải, liên kết kiến thức; lưu lần làm và lỗi sai.

### 6.1 Grammar × Vocabulary Integration (đã chốt)

Grammar học tuần tự theo chủ đề, không có quota theo ngày/tuần. Kho ví dụ dùng chung, có liên kết tới công thức, word/sense và dạng từ. Khi mở bài, backend chọn ví dụ phù hợp với ngữ pháp hiện tại, ưu tiên từ vựng người học đã học; nếu không có kết quả phù hợp, dùng ví dụ mặc định. Không sinh câu tự động bằng API. Công thức và ví dụ mới có thể import độc lập, không reset tiến độ. Frontend giữ layout hiện có.

```mermaid
flowchart LR
 A[Learned vocabulary] --> C[Example selection]
 B[Current grammar and shared examples] --> C
 C --> D[Relevant examples or fallback]
 D --> E[Study and vocabulary review]
```

## 7. Vocabulary — Weekly Learning Cycle (cập nhật quan trọng)

### 7.1 Nội dung một từ

Không chỉ từ và nghĩa. Một từ có thể có nhiều nghĩa, từ loại, IPA, dạng biến đổi, word family, collocations, phrasal verbs/idioms liên quan, từ dễ nhầm, ví dụ Anh–Việt, ngữ cảnh, cách sử dụng theo thì và kiểu câu khi phù hợp. Ví dụ với develop: I develop software / I developed an app / I have developed a skill / Do you develop apps? / The app was developed locally. Không ép danh từ hay tính từ phải biến đổi theo thì như động từ.

### 7.2 Chu kỳ học

- Chu kỳ 7 ngày, số lượng từ linh hoạt; 40 từ/tuần chỉ là ví dụ, không phải quota bắt buộc.
- Ngày đầu học nhóm từ mới, kiểm tra cuối buổi và ghi log.
- Buổi tiếp theo: kiểm tra những từ đã học trong tuần trước khi được học nhóm từ mới. Sai thì ôn và kiểm tra lại theo quy tắc cấu hình.
- Cuối chu kỳ: kiểm tra toàn bộ từ đã học trong tuần; ghi nhận điểm, từ nhớ đúng/chưa nhớ, các lần thử.
- Kết thúc tuần lưu Weekly Log; có thể mở lại bất kỳ tuần cũ để ôn. Từ chưa nhớ không bị xóa; đưa vào hàng đợi ôn tập.
- Đề xuất: đánh giá tuần phải đạt điều kiện trước khi mở chu kỳ học mới. Cần xác nhận cách xử lý tuần quá hạn, ngày bỏ học, ngưỡng đạt và việc có cho phép mở tuần mới khi còn từ yếu hay không. Không tự đặt 80%/90% thành yêu cầu chính thức.
- Không cần AI API: câu hỏi từ dữ liệu có sẵn (nhớ nghĩa, điền từ, chính tả, word family, chọn ngữ cảnh); chấm bằng đáp án/biến thể đã xác nhận. Flashcard tự đánh giá và bài kiểm tra khách quan cần được phân biệt.

```mermaid
flowchart TD
 A[Start 7-day cycle] --> B{Previously studied words this week?}
 B -->|No| E[Learn new words]
 B -->|Yes| C[Mandatory review test]
 C --> D{Pass review?}
 D -->|No| R[Review wrong words]
 R --> C
 D -->|Yes| E
 E --> F[Daily assessment and log]
 F --> G{End of cycle?}
 G -->|No| H[Next study session]
 H --> B
 G -->|Yes| I[Weekly assessment]
 I --> J[Save weekly log and attempts]
 J --> K{Pass weekly rule?}
 K -->|No| Q[Remediation / pending policy]
 Q --> I
 K -->|Yes| A
 J --> V[Historical review and weak-word queue]
```

### 7.3 Frontend Vocabulary (V3 nghiệp vụ, V4 thẩm mỹ)

- Current Week: ngày bắt đầu/kết thúc, số từ đã học, đã nhớ, cần ôn, mục tiêu nếu đặt, lịch 7 ngày.
- Today's Learning: Review previous words → Learn new words → Daily assessment; trạng thái khóa/mở rõ ràng.
- Word Detail: Meaning, Word Family, Usage, Collocations, Examples, liên kết Grammar; lưu từ để ôn.
- Weekly Assessment: kiểm tra cuối chu kỳ, kết quả, từ sai, làm lại.
- Weekly History / Vocabulary Journal: danh sách tuần, số từ, kết quả, mở chi tiết và ôn lại. Phân biệt số từ duy nhất và số lượt học/ôn; không cộng trùng thành số từ mới.

### 7.4 Dữ liệu cần lưu

Định danh tuần và tài khoản; ngày bắt đầu/kết thúc; trạng thái; danh sách word/sense ID của tuần; ngày học từng từ; phiên học; lần kiểm tra, câu trả lời, đúng/sai, điểm, thời điểm, trạng thái nhớ; kết quả tuần và hàng đợi ôn. Lịch sử lần kiểm tra không bị ghi đè khi ôn lại. Từ mới bổ sung vào thư viện không tự động đổi tập từ của tuần đã chốt.

## 8. Tips & Tricks

Danh mục mẹo ngữ pháp, ghi nhớ từ, từ dễ nhầm, lỗi thường gặp, chiến thuật IELTS. Mỗi mẹo có giải thích vì sao, khi nào dùng/không dùng, ví dụ đúng/sai, liên kết bài học, quick assessment hoặc điều kiện hoàn thành riêng. Lộ trình tuần tự trong nhóm học; tra cứu lại nội dung đã học luôn được.

## 9. IELTS

**P1 — hoãn triển khai sau bản đầu.** Giữ khả năng mở rộng trong schema và engine; mục IELTS có thể hiển thị Coming Soon. Các yêu cầu dưới đây là phạm vi tương lai, không phải gate nghiệm thu P0.

- Bốn kỹ năng: Reading, Listening, Writing Task 1/2, Speaking Part 1/2/3.
- Luồng: kiến thức định dạng và chiến thuật → luyện từng dạng → đánh giá → mở khóa mock test theo quy tắc từng kỹ năng.
- Reading/Listening: passage/audio, câu hỏi, điều hướng, timer ở chế độ thi, đánh dấu câu, lưu câu trả lời, nộp, đối chiếu đáp án, giải thích và lỗi sai. Transcript/đáp án chỉ hiện đúng thời điểm theo chế độ luyện/thi.
- Writing/Speaking: prompt, bài mẫu, rubric/checklist tự đánh giá; không tuyên bố chấm band chính xác tự động khi không có AI/giám khảo. Có thể lưu bài viết và ghi chú; ghi âm local là đề xuất cần duyệt.
- Phân biệt practice và mock test; bảo toàn phiên thi khi reload; quy tắc hết giờ, nộp lại, quy đổi band theo đề cần đặc tả.
- Chỉ sử dụng đề và audio có quyền sử dụng; không tự sao chép kho đề thương mại.

## 10. My Learning

Progress theo module/lesson; Resume Learning; lịch sử bài làm và đề thi; Mistake Notebook; flashcards/review; Weekly Vocabulary History; notes/bookmarks; kiến thức yếu dựa vào kết quả thực tế. Review không khóa bài đã hoàn thành. Không áp KPI hoặc streak ngoài yêu cầu nghiệp vụ đã duyệt. Spaced repetition ngoài chu kỳ tuần là tính năng bổ trợ, thuật toán cần xác nhận.

### 10.1 Learning Analytics (đã duyệt)

My Learning là khu vực quan sát và ôn tập, không phải lộ trình tuần tự cần mở khóa. Home chỉ hiển thị thông tin thiết yếu; My Learning chứa thống kê chi tiết.

| Chức năng | Dữ liệu và hiển thị |
|---|---|
| Study time | Tổng thời gian học thực tế; quy tắc idle/session cần đặc tả |
| Vocabulary progress | Số từ duy nhất đã học, số từ nhớ đúng khi kiểm tra, số cần ôn; biểu đồ theo tuần và lịch sử từng từ |
| Grammar progress | Số bài hoàn thành/tổng số bài theo chủ đề; phân biệt chưa học, đang học, hoàn thành |
| Accuracy | Số câu đúng/tổng số câu được chấm; ghi rõ phạm vi thời gian và chế độ làm bài; không tính bài chưa chấm |
| Learning history | Lịch sử hoạt động theo ngày, tuần, tháng và theo module |
| Assessment history | Các lần làm bài, kết quả, phiên bản câu hỏi và thời gian |
| Mistake Notebook | Lỗi sai, lời giải, liên kết tới kiến thức, trạng thái ôn lại |
| Weak Knowledge | Chủ đề/từ có tỷ lệ sai cao dựa trên dữ liệu thật; ngưỡng và mẫu tối thiểu chưa chốt |
| Personal Notes | Ghi chú của người học và liên kết kiến thức |
| Monthly Report | Tổng kết tháng: thời gian học, tiến độ, từ vựng, kết quả và phần cần ôn |

```mermaid
flowchart TD
 A[Learning activities] --> B[Learning event logger]
 B --> C[(Learning history)]
 C --> D[Analytics engine]
 D --> E[Progress and weekly/monthly reports]
 D --> F[Mistakes and weak knowledge]
 E --> G[My Learning]
 F --> G
```

Lưu lịch sử cả năm, không reset theo tuần/tháng. Dữ liệu theo tài khoản; thống kê từ các bản ghi thực tế, không dùng AI, không đặt KPI/streak/deadline bắt buộc. Không đồng nhất số từ nhớ đúng trong một bài kiểm tra với khả năng ghi nhớ lâu dài. Định nghĩa thời gian học, ngưỡng kiến thức yếu, bộ lọc và công thức báo cáo cần hoàn thiện trong technical spec; không làm giả số liệu khi chưa có dữ liệu.

## 11. Account & Authentication

Phạm vi đề xuất đã được thảo luận, chưa đặc tả chi tiết: login/logout, kiểm tra thông tin tài khoản, profile, đổi mật khẩu, session management, Admin/Learner, dữ liệu riêng theo user. Ban đầu một tài khoản cá nhân; schema hỗ trợ nhiều tài khoản; không đăng ký công khai, Google Login, OTP.

Yêu cầu bảo mật tối thiểu đề xuất: hash mật khẩu bằng thuật toán phù hợp (Argon2id hoặc bcrypt), không lưu plaintext; xác thực và phân quyền ở backend; session hết hạn/thu hồi; chống dò mật khẩu; CSRF nếu dùng cookie session; không log mật khẩu/token; bảo vệ admin endpoints và dữ liệu cá nhân. Cách tạo admin đầu tiên, reset mật khẩu local, thời hạn session và phạm vi truy cập LAN/Internet cần duyệt.

## 12. Backend và storage architecture

```mermaid
flowchart TD
 U[React + TypeScript + Tailwind] --> API[FastAPI internal API]
 API --> AU[Auth and authorization]
 API --> K[Knowledge and search]
 API --> L[Learning progression]
 API --> V[Vocabulary weekly engine]
 API --> E[Exercise and IELTS engine]
 API --> R[Review and progress]
 API --> C[Content management]
 AU --> DB[(SQLite on SSD)]
 K --> DB
 L --> DB
 V --> DB
 E --> DB
 R --> DB
 C --> DB
 C --> FS[HDD media and content packages]
 E --> FS
 DB --> BK[Consistent backups on HDD]
```

- Modular monolith đề xuất: tách domain/service/repository, không cần microservices cho một người dùng.
- API nội bộ có validation, lỗi nhất quán, phân trang/lọc, transaction cho cập nhật tiến độ và publish nội dung; OpenAPI là contract.
- SSD: code, môi trường chạy, SQLite DB, FTS5 index, cache. HDD: Word/PDF gốc, audio, hình/video, đề nguồn, gói import, backup. DB lưu metadata, checksum và đường dẫn tương đối/asset ID; không hardcode đường dẫn ổ đĩa trong source. Cấu hình root storage theo môi trường.
- HDD mất kết nối: thông báo asset unavailable, không xóa metadata hoặc làm mất dữ liệu. Backup HDD không bảo vệ khỏi mọi sự cố (mất máy/hỏng cả hai ổ); bản sao độc lập là khuyến nghị.

## 13. Database logical design

Một database vật lý SQLite, năm nhóm logic. Danh sách bảng sau là **candidate**, chưa phải ERD/DDL đã duyệt.

| Nhóm | Entities dự kiến |
|---|---|
| Knowledge | categories, lessons, lesson_prerequisites, theory_sections, formulas, examples, tips, common_mistakes, sentence_patterns, relation tables |
| Vocabulary | words, word_senses, word_forms, word_relations, collocations, word_examples, learning_units, unit_words |
| Practice | questions, question_versions, answer_options, accepted_answers, explanations, exercises, exercise_questions, ielts_tests, passages, test_sections, media_assets |
| Personal learning | users, sessions, lesson_progress, assessment_attempts, attempt_answers, mistakes, notes, bookmarks, review_items, review_events, exam_attempts, vocabulary_weeks, vocabulary_week_words, vocabulary_sessions, vocabulary_attempts, weekly_results, learning_events (candidate) |
| Content management | sources, tags, content_versions, import_batches, import_items, audit_logs, asset_metadata, backup_records |

```mermaid
erDiagram
 CATEGORY ||--o{ LESSON : contains
 LESSON ||--o{ FORMULA : has
 LESSON ||--o{ LESSON_EXAMPLE : links
 EXAMPLE ||--o{ LESSON_EXAMPLE : reused
 WORD ||--o{ WORD_SENSE : has
 WORD_SENSE ||--o{ WORD_EXAMPLE : links
 EXAMPLE ||--o{ WORD_EXAMPLE : reused
 USER ||--o{ LESSON_PROGRESS : owns
 LESSON ||--o{ LESSON_PROGRESS : tracks
 USER ||--o{ VOCAB_WEEK : owns
 VOCAB_WEEK ||--o{ WEEK_WORD : contains
 WORD_SENSE ||--o{ WEEK_WORD : studied
 VOCAB_WEEK ||--o{ VOCAB_ATTEMPT : records
 VOCAB_ATTEMPT ||--o{ VOCAB_ANSWER : contains
 WEEK_WORD ||--o{ VOCAB_ANSWER : tested
```

ERD minh họa quan hệ cốt lõi, chưa bao quát mọi entity. Thiết kế chi tiết cần stable IDs, FK, unique constraints, index, FTS5 Anh/Việt (kiểm thử dấu tiếng Việt), quan hệ nhiều-nhiều, migration Alembic, version nội dung, dedup, soft archive khi đã có lịch sử học, timestamps và transaction. Câu hỏi/đáp án cũ cần giữ phiên bản để tái hiện kết quả lịch sử. Không lưu toàn bộ bài học thành một JSON blob duy nhất; JSON phù hợp cho trao đổi dữ liệu và trường linh hoạt có kiểm soát. Quy mô minh họa khoảng 100 nghìn bản ghi sau một năm không phải KPI hay giới hạn; đo hiệu năng thực tế thay vì tối ưu sớm.

## 14. Content lifecycle và dữ liệu đầu vào

**Chưa nhận tài liệu gốc trong cuộc thảo luận này.** Người dùng dự kiến gửi raw data để kiểm kê; không xử lý hàng loạt trước khi thống nhất schema.

```mermaid
flowchart TD
 A[Raw Word PDF CSV JSON audio] --> B[Inventory and gap analysis]
 B --> C[Taxonomy and content schema]
 C --> D[Normalize and author missing content]
 D --> E[Import staging]
 E --> F{Schema references duplicates valid?}
 F -->|No| G[Error report and correction]
 G --> E
 F -->|Yes| H[Preview diff and approve]
 H --> I[Transactional publish]
 I --> J[Knowledge library and history]
```

- ChatGPT hỗ trợ biên soạn theo yêu cầu: theory/formulas/examples/tips/questions; có thể xuất JSON/ZIP theo contract đã duyệt. Agent khác có thể xử lý hàng loạt sau khi schema được chốt.
- Gói update đề xuất có schema_version, package_id, source, stable entity IDs, operation, payload, references, checksum/asset manifest. Validate trước publish; import lặp không sinh bản ghi trùng; preview số thêm/sửa/archive/lỗi; không xóa dữ liệu học tập; giữ changelog và khả năng phục hồi.
- Content Manager hỗ trợ thêm/sửa/lưu trữ, import/export, preview, approve, versioning, backup/restore. JSON/ZIP là hướng gói chuẩn; CSV/Markdown có thể dùng làm nguồn chuyển đổi nếu cần.
- Kiểm tra chất lượng ngôn ngữ ngoài kiểm tra schema: công thức đúng, ví dụ đúng và tự nhiên, nghĩa/đáp án phù hợp, nguồn và quyền sử dụng.

### 14.1 CMS — Knowledge Update System (đã thống nhất định hướng)

- Chức năng: import gói JSON/ZIP, content editor, validation schema và liên kết, duplicate detection, preview diff, phê duyệt/publish, version history, rollback, backup/export sang HDD, thống kê kho kiến thức.
- Publish khi hệ thống đang chạy, không cần restart hoặc sửa source code; nội dung chưa duyệt không xuất hiện cho learner. Cập nhật phải bảo toàn tiến độ, lịch sử bài làm và định danh ổn định.
- Rollback phục hồi phiên bản nội dung, không tua ngược lịch sử học; backup/restore toàn hệ thống là thao tác riêng, cần xác nhận và kiểm thử. Chi tiết transaction, asset staging và recovery còn phải đặc tả.
- Phân vai: Coding Agent xây dựng nền tảng; ChatGPT hỗ trợ phát triển kho kiến thức theo yêu cầu; Product Owner tập trung học. Website là công cụ, tiếng Anh mới là mục tiêu.

## 15. Business rules và QC acceptance baseline

| ID | Quy tắc / điều kiện nghiệm thu |
|---|---|
| AC-01 | Login sai không tạo session; logout thu hồi phiên; learner không gọi được admin API |
| AC-02 | Chuyển Grammar sang Tips rồi quay lại giữ đúng vị trí và tiến độ |
| AC-03 | Bài bị khóa không truy cập được qua URL/API trực tiếp; hiển thị prerequisite |
| AC-04 | Assessment đạt điều kiện cấu hình thì mở bài kế tiếp; không đạt lưu lỗi và cho luyện lại |
| AC-05 | Import thêm ví dụ cho Grammar hiển thị được mà không đổi code hoặc reset progress |
| AC-06 | Vocabulary buổi sau phải pass kiểm tra từ cũ trước khi học từ mới; lần sai được ghi log |
| AC-07 | Cuối tuần kiểm tra tập từ đã học, lưu lịch sử; mở lại tuần cũ không ghi đè kết quả gốc |
| AC-08 | Import trùng không tăng số record; dữ liệu invalid không publish một phần |
| AC-09 (P1) | Reading/Listening chấm theo đáp án của phiên bản đề, lưu kết quả và lỗi |
| AC-10 (P1) | Writing/Speaking không hiển thị band tự động giả; có bài mẫu và tự đánh giá |
| AC-11 | Tìm kiếm Anh/Việt và phân trang hoạt động; kết quả không vượt quyền hoặc prerequisite |
| AC-12 | Hai tài khoản không đọc/sửa tiến độ của nhau trái quyền |
| AC-13 | Restore từ backup thử nghiệm phục hồi DB và liên kết asset; thiếu HDD có thông báo rõ |
| AC-14 | Reload/restart không làm mất tiến độ đã lưu, phiên làm bài theo chính sách đã duyệt |
| AC-15 | UI responsive, light/dark, keyboard navigation, focus, contrast và lỗi/empty/loading rõ ràng |
| AC-16 | Grammar ưu tiên ví dụ phù hợp có từ đã học; fallback khi không có; không reset tiến độ |
| AC-17 | Practice hiện lời giải từng câu; Assessment chỉ hiện sau khi nộp; lịch sử và lỗi sai được lưu |
| AC-18 | Analytics khớp dữ liệu kiểm thử, không đếm trùng từ, không reset khi chuyển tháng; My Learning không bị khóa |

| AC-19 | CMS preview đúng diff, chỉ publish sau xác nhận; nội dung mới hiển thị không restart; rollback không xóa lịch sử học |
| AC-20 | UI triển khai theo Editorial V4 đã hoàn thiện và được duyệt; không đánh đồng điểm 7/10 của prototype với UAT |

Đây là baseline, QC cần bổ sung test cases cụ thể, dữ liệu kiểm thử, ngưỡng hiệu năng và traceability từ requirement → test → kết quả. Unit/integration/E2E đề xuất: pytest và Playwright. Không đánh dấu pass khi chưa chạy thật.

## 16. Agent workflow và roadmap

| Phase | Đầu ra / gate |
|---|---|
| P00 | Audit raw data, inventory, gap analysis; không đoán nội dung chưa có |
| P01 | BA/PRD/SRS, use cases, activity/state diagrams, business rules, acceptance criteria được duyệt |
| P02 | UI/UX Editorial V4 hoàn thiện đầy đủ màn hình và tương tác, design system, responsive, state/error specs |
| P03 | ERD, schema/migrations, content schema, API contracts, auth/storage/security specs |
| P04 | Repo scaffold, DB, auth, storage, import foundation và tests |
| P05 | Grammar + Vocabulary Weekly Cycle + Tips; kiểm thử prerequisite và dynamic content |
| P06 | Shared assessment, My Learning/Analytics, search + admin, backup/restore (P0) |
| P07 | Chuẩn hóa/nhập dữ liệu thật, QC nội dung, regression, E2E |
| P08 | UAT P0, triển khai local, hướng dẫn vận hành, bàn giao |
| P09 (P1) | IELTS sau bản đầu; đặc tả và nghiệm thu riêng |

Các phase có thể chia nhỏ hoặc điều chỉnh sau khi audit; không thay đổi baseline đã chốt mà không ghi decision. Agent tự tiến hành phần rõ ràng sau khi có approval gate; hỏi Product Owner khi thay đổi scope, nghiệp vụ, kiến trúc, dữ liệu có nguy cơ mất, hoặc cần lựa chọn quan trọng. Không tự tuyên bố hoàn thành khi chưa kiểm chứng. Mỗi phase ghi file thay đổi, lệnh/test thực sự chạy, kết quả, blocker, quyết định, bước tiếp theo; không bịa commit/test.

Cấu trúc repo đề xuất:

```text
english-workspace/
  AGENTS.md
  README.md
  docs/
    MASTER_SPEC.md
    requirements.md
    business-rules.md
    ui-ux.md
    architecture.md
    database.md
    api-spec.md
    content-schema.md
    test-plan.md
    roadmap.md
    decisions.md
    handoff.md
  frontend/
  backend/
  content/           # schema, sample packages; không commit media lớn
  tests/
```

Không có repo path hoặc repo thực tế được cung cấp, nên cấu trúc trên chỉ là đề xuất. File này có thể đặt tại docs/MASTER_SPEC.md. Các tài liệu con được tách khi cần; tránh nhiều nguồn sự thật mâu thuẫn.

## 17. Các quyết định còn mở trước triển khai

1. Tài liệu gốc: inventory, quyền sử dụng, mức độ đầy đủ, taxonomy và thứ tự học chính thức.
2. UI Editorial V4: hướng thẩm mỹ tạm duyệt 7/10; hoàn thiện toàn bộ màn hình, Vocabulary cycle, Analytics, auth/admin, error/empty/loading, responsive và duyệt UI cuối (IELTS chi tiết hoãn P1).
3. Completion rules theo từng loại bài; weekly cycle bắt đầu ngày nào, bỏ học/quá hạn xử lý ra sao, ngưỡng đạt, số từ mỗi phiên và chính sách tuần chưa đạt.
4. ERD/DDL, versioning và migration, chuẩn import package, API contract, FTS5 tiếng Việt, logic chấm đáp án.
5. Auth: admin bootstrap, session/reset password, LAN/local deployment và bảo mật.
6. Chính sách backup/restore, đường dẫn mount SSD/HDD thực tế, tần suất backup, media lifecycle.
7. IELTS (P1, không chặn P0): nguồn đề, audio, quy tắc timer/scoring, lưu bài nói/ghi âm nếu cần.
8. QC: test matrix, performance targets và tiêu chí UAT; deployment (Docker Compose là đề xuất, chưa chốt).

9. Assessment: ngưỡng đạt, chính sách retry và đáp án tương đương; Analytics: định nghĩa session/idle, accuracy và ngưỡng kiến thức yếu.

## 18. Change log

- V0.1: mục tiêu, tham khảo Test-English / British Council / Cambridge / Oxford / STUDY4, scope và BA tổng quan.
- V0.2: luồng học, use cases, frontend English Space V2, stack và SSD/HDD, quản trị nội dung, tài khoản.
- V0.3: thêm Vocabulary Weekly Learning Cycle, daily gate, weekly assessment/history, dữ liệu tuần, QC và tổng hợp baseline bàn giao.

- V0.4: bổ sung Grammar × Vocabulary, shared Assessment Engine, hoãn IELTS sang P1, thêm Learning Analytics đã duyệt và cập nhật roadmap.

- V0.5: bổ sung CMS Knowledge Update System, phân vai phát triển nền tảng/nội dung/học tập, chuyển hướng UI từ V2/V3 sang Editorial V4 (tạm duyệt 7/10), cập nhật gate UI và QC. Giữ nguyên các quyết định nghiệp vụ V0.4; chưa có tài liệu kiến thức gốc hoặc UI cuối.

**Nguyên tắc cuối:** Simple Frontend — Robust Backend — Expandable Knowledge — Strict Progression within each learning path — Flexible Modules — Zero Paid API Cost.
