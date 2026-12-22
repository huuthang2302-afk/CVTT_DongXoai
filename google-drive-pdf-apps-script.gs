// =========================================================================
// GOOGLE APPS SCRIPT — TỰ ĐỘNG ĐỒNG BỘ HỒ SƠ PDF TỪ GOOGLE DRIVE SANG WEB GPMB
// -------------------------------------------------------------------------
// Cách cài đặt (làm 1 lần duy nhất):
//   1. Mở https://script.google.com → bấm "Dự án mới" (New project).
//   2. Xóa code mặc định, dán toàn bộ đoạn code này vào.
//   3. Thay 'DIEN_FOLDER_ID_CUA_BAN_VAO_DAY' bằng ID thư mục Google Drive
//      (ID là chuỗi ký tự sau "/folders/" trên thanh địa chỉ khi mở thư mục Drive).
//   4. Đặt quyền chia sẻ thư mục Google Drive là:
//      "Bất kỳ ai có đường liên kết đều có thể xem" (Anyone with the link - Viewer)
//      để mọi người mở web xem được trực tiếp PDF.
//   5. Bấm "Triển khai" (Deploy) → "Tùy chọn triển khai mới" (New deployment)
//      → Loại: "Ứng dụng web" (Web app)
//      → Thực thi dưới dạng: "Tôi" (Me)
//      → Người có quyền truy cập: "Bất kỳ ai" (Anyone)
//      → Bấm "Triển khai" → Cấp quyền truy cập Google Drive → Copy đường link Web App.
//   6. Dán đường link Web App đó vào mục "☁️ Đồng bộ Google Drive" trên trang web GPMB.
//      Từ đó, mỗi khi bạn tải PDF mới lên thư mục Drive, trang web sẽ tự cập nhật!
// =========================================================================

var DEFAULT_FOLDER_ID = '11sFaPruJxzPFoxANQykivR-I2MGoTcmL';

function doGet(e) {
  try {
    var folderId = (e && e.parameter && e.parameter.folderId) ? String(e.parameter.folderId).trim() : DEFAULT_FOLDER_ID;
    if (!folderId || folderId === 'DIEN_FOLDER_ID_CUA_BAN_VAO_DAY') {
      return jsonOut({ ok: false, error: 'Chưa cấu hình DEFAULT_FOLDER_ID trong Apps Script.' });
    }
    var root = DriveApp.getFolderById(folderId);
    var files = [];
    collectPdfsRecursive_(root, root.getName(), files);
    return jsonOut({
      ok: true,
      folderId: folderId,
      folderName: root.getName(),
      syncedAt: new Date().toISOString(),
      count: files.length,
      files: files
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function collectPdfsRecursive_(folder, prefix, out) {
  var fit = folder.getFiles();
  while (fit.hasNext()) {
    var f = fit.next();
    var name = f.getName();
    var mime = f.getMimeType() || '';
    var isPdf = (mime === MimeType.PDF || /\.pdf$/i.test(name));
    var isImg = (!isPdf && (/^image\//i.test(mime) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(name)));
    if (isPdf || isImg) {
      var id = f.getId();
      out.push({
        id: id,
        name: name,
        path: prefix ? (prefix + '/' + name) : name,
        mediaType: isImg ? 'image' : 'pdf',
        size: f.getSize(),
        updatedAt: f.getLastUpdated() ? f.getLastUpdated().toISOString() : '',
        previewUrl: 'https://drive.google.com/file/d/' + id + '/preview',
        thumbUrl: isImg ? ('https://drive.google.com/thumbnail?id=' + id + '&sz=w2000') : '',
        viewUrl: 'https://drive.google.com/file/d/' + id + '/view'
      });
    }
  }
  var sub = folder.getFolders();
  while (sub.hasNext()) {
    var sf = sub.next();
    var nextPrefix = prefix ? (prefix + '/' + sf.getName()) : sf.getName();
    collectPdfsRecursive_(sf, nextPrefix, out);
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
