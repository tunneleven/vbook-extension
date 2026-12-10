load('config.js');

function execute(url) {
    let path = chapterPath(url, '/');
    if (!path) return Response.error('URL chương Kanunu không hợp lệ');
    let result = siteDocument(path);
    if (result.error) return Response.error(result.error);
    let doc = result.doc;
    let content = first(doc, '#neirong') || first(doc, 'td[width="820"][align="left"]');
    if (!content) return Response.error('Không tìm thấy nội dung chương Kanunu');
    stripNoise(content);
    if (!content.text().trim()) return Response.error('Nội dung chương Kanunu trống');
    let title = text(doc, '.book-content h1') || text(doc, 'h1') || text(doc, 'h2') || text(doc, 'title').split('_')[0];
    return Response.success(content.html().trim(), title);
}
