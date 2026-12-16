# Sheet Reflow

Chuyển ảnh chụp màn hình sheet nhạc piano trên điện thoại (2 ô nhịp mỗi dòng) thành **file PDF khổ A4, 4 ô nhịp mỗi dòng**, cỡ chữ nhạc dễ đọc khi in.

Dùng thử: **https://buithebinh1998.github.io/sheet-reflow/**

Mọi thứ chạy ngay trong trình duyệt, ảnh không bao giờ rời khỏi máy của bạn. Công cụ không "đọc" nốt nhạc: nó cắt từng ô nhịp từ ảnh rồi sắp xếp lại, nên nốt nhạc giữ nguyên y như ứng dụng hiển thị.

## Cách dùng

1. Chọn (hoặc kéo thả) các ảnh chụp màn hình của một bài, trang đầu tiên trước. Ảnh được sắp xếp theo tên file.
2. Xem bản xem trước. Nếu một ô nhịp bị sai, mở **Kiểm tra vạch nhịp**: chạm vào vạch đỏ để xoá, chạm vào giữa các nốt để thêm vạch bị thiếu.
3. Không bắt buộc: nhập tên bài để thay cho tên lấy từ ảnh đầu tiên.
4. Bấm **Tải PDF** (trên iPhone sẽ mở bảng chia sẻ → Lưu vào Tệp / In).

**Thêm vào màn hình chính (iPhone):** mở link bằng Safari → nút Chia sẻ → *Thêm vào MH chính*.

Ảnh đầu vào phù hợp: ảnh chụp màn hình rõ nét của khuông nhạc piano (khoá Sol + khoá Fa) từ ứng dụng nhạc mà công cụ được làm cho. Ứng dụng khác có thể dùng được; ảnh chụp giấy bằng camera thì không.

## Cách hoạt động

| Bước | Module |
|---|---|
| Lọc mực (bỏ con trỏ màu xanh / giao diện có màu) | `src/core/ink-image-from-rgba.ts` |
| Dòng kẻ khuông → khuông nhạc → hệ khuông piano | `src/core/find-staves.ts`, `detect-image-systems.ts` |
| Vạch nhịp (đường dọc chạy hết chiều cao) | `src/core/find-barlines.ts` |
| Độ rộng khoá / hoá biểu / số chỉ nhịp (so sánh các dòng với nhau) | `src/core/assign-header-ends.ts` |
| Cắt ô nhịp + đo nốt cao/thấp + khoảng trắng co giãn được | `src/core/build-bar-tiles.ts`, `measure-slice.ts` |
| 4 ô nhịp mỗi dòng (3 nếu khuông nhỏ hơn 6 mm), canh đều, chia trang (không bao giờ cắt đôi một dòng) | `src/core/plan-systems.ts`, `paginate-systems.ts` |
| Ghép dòng, vẽ lại dòng kẻ khuông, xuất PDF | `src/render/*` |
| Giao diện | `src/ui/*`, `src/main.ts` |

Quy tắc dàn trang nằm trong `src/core/layout-config.ts` (khuông 7 mm mục tiêu / tối thiểu 6 mm, lề, số ô nhịp mỗi dòng).

## Phát triển

Cần Node 26 (ghi trong `.node-version`; dùng [fnm](https://github.com/Schniz/fnm): `fnm use`).

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # vitest
npm run build    # trang tĩnh trong dist/
```

Các test dùng ảnh mẫu cần `tests/fixtures/IMG_0563.PNG … IMG_0567.PNG` (bản nhạc cá nhân, không đưa lên git); nếu thiếu, các test đó tự bỏ qua. `tests/debug/*` là script cục bộ xuất ảnh/PDF ra `tests/debug/out/` để kiểm tra bằng mắt.

Icon: sửa `public/icon.svg`, rồi tạo lại `icon-512.png`, `icon-192.png`, `apple-touch-icon.png` (180×180, nền không trong suốt).

## Triển khai

Push lên nhánh `main`: GitHub Actions (`.github/workflows/deploy-pages.yml`) chạy test, build và đăng `dist/` lên GitHub Pages.

## Giới hạn đã biết

- Dấu nối / luyến kéo qua chỗ xuống dòng mới sẽ bị cắt thẳng.
- Mỗi dòng dùng khoá / hoá biểu của ô nhịp đầu dòng đó; đổi hoá biểu đúng chỗ bị ghép vào giữa dòng thì chỉ có ký hiệu báo trước (nếu ảnh gốc có).
- Ảnh chụp từ các thiết bị khác nhau (cỡ khuông khác nhau) trong cùng một PDF không được co về cùng tỉ lệ.
- Đổi thứ tự ảnh sẽ làm mất các chỉnh sửa vạch nhịp — hãy sửa vạch nhịp sau cùng.
