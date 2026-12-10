load('config.js');
load('book.js');

function execute(url) {
    let path = bookPath(url, '/', true);
    if (!path) return Response.error('URL sách Kanunu không hợp lệ');
    let result = siteDocument(path);
    if (result.error) return Response.error(result.error);
    let book = bookInfo(result.doc, path);
    if (!book) return Response.error('Không tìm thấy thông tin sách Kanunu');
    let data = {
        name: book.name, author: book.author, cover: book.cover, description: book.description,
        detail: book.updated ? 'Ngày đăng: ' + htmlText(book.updated) : '',
        url: BASE_URL + path, type: 'novel', format: 'novel', locale: 'zh-CN', nsfw: false,
        suggests: [], genres: [], tags: [], comments: []
    };
    if (/\/(?:files\/writer\/|zj\/)\d+\.html$/i.test(book.authorPath)) {
        data.genres.push({ title: 'Cùng tác giả', input: book.authorPath, script: 'search.js' });
    }
    if (/连载|連載/.test(book.name)) data.ongoing = true;
    else if (/完本|完结|完結|全集/.test(book.name)) data.ongoing = false;
    return Response.success(data);
}
