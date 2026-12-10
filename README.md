# vBook extensions

Kho extension vBook cho các nguồn tiểu thuyết tiếng Trung.

## Cài đặt

Thêm URL nguồn sau vào vBook:

```text
https://raw.githubusercontent.com/tunneleven/vbook-extension/main/plugin.json
```

## Extensions

- `xiaoshuo-tw` — Xiaoshuo TW (`xiaoshuo.com.tw`)
- `piaotia-com` — Piaotia (`piaotia.com`)
- `ttkan` — TTKan / 天天看小说 (`ttkan.co`)
- `kanunu` — Kanunu / 努努书坊 (`kanunu8.com`): tìm sách qua công cụ tìm kiếm của trang, duyệt thể loại, xem mục lục và đọc chương.

## Kiểm thử Kanunu

```sh
npm install --no-save --no-package-lock linkedom@0.18.15
node --test tests/kanunu_test.js
KANUNU_LIVE=1 node --test tests/kanunu_test.js
```

Chế độ `KANUNU_LIVE=1` cần `curl` và kiểm tra trực tiếp Kanunu cùng Google Programmable Search của trang. Khi Google không trả kết quả hoặc giới hạn truy cập, extension thử tìm trong trang đầu của một số danh mục Kanunu; kết quả dự phòng không bao phủ toàn bộ kho.
