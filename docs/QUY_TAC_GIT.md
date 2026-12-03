# Quy tắc Git nhóm

- Repo **Private**; `main` chỉ nhận thay đổi qua Pull Request.
- Nhánh: `feature/ho-so`, `feature/mb01`, `feature/bao-cao`, `fix/...`, `docs/...`.
- Commit: `feat: add registration endpoint`, `fix: prevent duplicate absence`, `docs: update ERD mapping`.
- Trước khi code: `git pull origin main`; tạo branch riêng `git switch -c feature/ten`.
- Sau khi code: `git add . && git commit -m "feat: ..." && git push -u origin feature/ten` rồi mở PR.
- Reviewer kiểm tra: build, test, CSDL khớp từ điển dữ liệu, không có secret/PII.
- Nếu thay tên bảng/cột phải sửa báo cáo, script SQL và code trong cùng PR.
