function chapterLinks(doc, path) {
    let seen = {};
    let chapters = [];
    let links = doc.select('.catalog .mulu-list a[href]');
    if (links.isEmpty()) links = doc.select('a[href]');
    links.forEach(function (link) {
        let chapter = chapterPath(link.attr('href'), path);
        let name = link.text().trim();
        if (!chapter || bookPath(chapter, '/', true) !== path || !name || seen[chapter]) return;
        chapters.push({ name: name, url: BASE_URL + chapter, description: '', lock: false, pay: false });
        seen[chapter] = true;
    });
    return chapters;
}

function bookInfo(doc, path) {
    let name = text(doc, '.catalog h1') || text(doc, 'h1') || text(doc, 'h2');
    if (!name || !chapterLinks(doc, path).length) return null;
    let author = '';
    let authorLink = first(doc, '.catalog .author a[href], td.p10-24 a[href*="/files/writer/"]');
    let meta = text(doc, 'td[height="30"][valign="middle"]');
    doc.select('td[height="30"][valign="middle"], td.l15').forEach(function (el) {
        if (/作者\s*[：:]/.test(el.text())) meta = el.text();
    });
    let byline = meta.match(/作者\s*[：:]\s*(.+?)(?=\s*(?:发布时间|更新日期)\s*[：:]|$)/);
    if (byline) author = byline[1].trim();
    else if (authorLink) author = authorLink.text().replace(/(?:的)?(?:作品集|小说全集|全集)\s*$/, '').trim();
    let summary = first(doc, '.catalog .summary .intro');
    let description = '';
    if (summary) {
        stripNoise(summary);
        description = summary.html().trim();
    } else {
        doc.select('td.p10-24').forEach(function (cell) {
            if (description || !/^(?:内容简介\s*[：:]|[^·\s])/i.test(cell.text()) || !cell.select('a[href]').isEmpty()) return;
            stripNoise(cell);
            description = cell.html().replace(/^\s*(?:<strong[^>]*>\s*)?内容简介\s*[：:]\s*(?:<\/strong>\s*)?(?:<br\s*\/?\s*>\s*)?/i, '').trim();
        });
    }
    if (!description) {
        let metaDescription = first(doc, 'meta[name="description"]');
        if (metaDescription) description = htmlText(metaDescription.attr('content'));
    }
    let image = first(doc, 'meta[property="og:image"]') || first(doc, '.catalog img[src*="/fm/"]');
    let cover = image ? sitePath(image.attr('content') || image.attr('src'), path) : '';
    return {
        name: name, author: author, description: description,
        cover: cover ? BASE_URL + cover : '',
        updated: (meta.match(/(?:发布时间|更新日期)\s*[：:]\s*([\d-]+)/) || [])[1] || '',
        authorPath: authorLink ? sitePath(authorLink.attr('href'), path) : ''
    };
}
