load('config.js');
load('book.js');

function execute(url) {
    let path = bookPath(url, '/', true);
    if (!path) return Response.error('URL sách Kanunu không hợp lệ');
    let result = siteDocument(path);
    if (result.error) return Response.error(result.error);
    let chapters = chapterLinks(result.doc, path);
    if (!chapters.length) return Response.error('Không tìm thấy mục lục Kanunu');
    return Response.success(chapters);
}
