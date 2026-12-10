function catalogItems(doc, path, selector) {
    let items = [];
    let seen = {};
    doc.select(selector).forEach(function (link) {
        let book = bookPath(link.attr('href'), path, false);
        if (!book || seen[book]) return;
        let title = text(link, 'h3') || link.text().trim();
        let author = text(link, 'p.common-ellipsis');
        let label = title.match(/^([^：:]{1,30})[：:]\s*(\S.+)$/);
        if (label && !author) {
            author = label[1].trim();
            title = label[2].trim();
        }
        title = title.replace(/^《(.+)》$/, '$1');
        if (!title) return;
        let image = first(link, 'img[src]');
        let cover = image ? sitePath(image.attr('src'), path) : '';
        items.push({ name: title, link: BASE_URL + book, cover: cover ? BASE_URL + cover : '', description: author, tag: author });
        seen[book] = true;
    });
    return items;
}

function readCatalog(path) {
    let result = siteDocument(path);
    if (result.error) return result;
    let doc = result.doc;
    let items = catalogItems(doc, path, '.catalog .mulu-list a[href], .book-content td a[href], td.p10-24 strong a[href]');
    if (!items.length) return { error: 'Không tìm thấy sách trong danh mục Kanunu' };
    let next = '';
    doc.select('.book-nav a[href]').forEach(function (link) {
        if (link.text().trim() === '下一页') next = sitePath(link.attr('href'), path);
    });
    return { items: items, next: next !== path ? next : '' };
}
