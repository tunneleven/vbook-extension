load('config.js');
load('book.js');
load('catalog.js');

const CSE_ROOT = 'https://cse.google.com';
const CSE_ID = 'a43482e20bba245fa';
const CSE_HEADERS = { 'User-Agent': KANUNU_AGENT, Referer: BASE_URL + '/' };

function searchIndex(query, start) {
    let options = { headers: CSE_HEADERS, timeout: 10000 };
    let bootstrap = fetch(CSE_ROOT + '/cse.js?cx=' + CSE_ID, options);
    if (!bootstrap.ok) return { error: 'Không mở được tìm kiếm Kanunu (HTTP ' + bootstrap.status + ')' };
    let setup = String(bootstrap.text());
    let token = setup.match(/"cse_token"\s*:\s*"([^"]+)"/);
    let version = setup.match(/"cselibVersion"\s*:\s*"([^"]+)"/);
    if (!token || !version) return { error: 'Không đọc được cấu hình tìm kiếm Kanunu' };

    let url = CSE_ROOT + '/cse/element/v1?cx=' + CSE_ID + '&q=' + encodeURIComponent(query) +
        '&num=10&rsz=filtered_cse&source=gcsc&hl=zh-CN&cselibv=' + encodeURIComponent(version[1]) +
        '&safe=off&cse_tok=' + encodeURIComponent(token[1]) + '&callback=kanunuSearch&rurl=' +
        encodeURIComponent(BASE_URL + '/') + (start ? '&start=' + start : '');
    let response = fetch(url, options);
    if (!response.ok) return { error: 'Tìm kiếm Kanunu gặp lỗi HTTP ' + response.status };
    // The source uses Google Programmable Search; parse its JSONP as data only.
    let wrapper = String(response.text()).match(/^\s*(?:\/\*[\s\S]*?\*\/\s*)?kanunuSearch\(\s*([\s\S]*?)\s*\)\s*;?\s*$/);
    if (!wrapper) return { error: 'Không đọc được kết quả tìm kiếm Kanunu' };
    let data = JSON.parse(wrapper[1]);
    if (data.error) return { error: 'Dịch vụ tìm kiếm Kanunu tạm thời không khả dụng (' + (Number(data.error.code) || 'lỗi') + ')' };
    let exact = [];
    let other = [];
    let seen = {};
    let failed = false;
    (data.results || []).forEach(function (hit) {
        let path = bookPath(hit.url, '/', true);
        if (!path || seen[path]) return;
        seen[path] = true;
        let result = siteDocument(path);
        if (result.error) { failed = true; return; }
        let book = bookInfo(result.doc, path);
        if (!book) return;
        let item = { name: book.name, link: BASE_URL + path, cover: book.cover, description: book.author, tag: book.author };
        (book.name.toLowerCase() === query.toLowerCase() ? exact : other).push(item);
    });
    let items = exact.concat(other);
    let next = '';
    if (data.cursor && Array.isArray(data.cursor.pages)) {
        let page = data.cursor.pages[Number(data.cursor.currentPageIndex) + 1];
        if (page && /^\d+$/.test(String(page.start)) && Number(page.start) > Number(start || 0)) next = String(page.start);
    }
    if (!items.length && failed && !next) return { error: 'Không tải được sách trong kết quả tìm kiếm Kanunu' };
    return { items: items, next: next };
}

function searchCatalog(query) {
    // This is the first page of selected source catalogs, not a full-site index.
    let catalogs = ['/files/11.html', '/files/yuanchuang/', '/files/chinese/', '/book8/', '/wuxia/', '/files/world/'];
    let keyword = query.toLowerCase();
    let matches = [];
    let seen = {};
    for (let i = 0; i < catalogs.length; i++) {
        let catalog;
        try { catalog = readCatalog(catalogs[i]); } catch (ignore) { continue; }
        if (catalog.error) continue;
        let exact = false;
        catalog.items.forEach(function (item) {
            let name = item.name.toLowerCase();
            if (seen[item.link] || (name.indexOf(keyword) === -1 && item.tag.toLowerCase().indexOf(keyword) === -1)) return;
            seen[item.link] = true;
            if (name === keyword) {
                exact = true;
                matches.unshift(item);
            } else {
                matches.push(item);
            }
        });
        if (exact || matches.length >= 20) break;
    }
    if (matches.length && !matches[0].tag) {
        try {
            let path = bookPath(matches[0].link, '/', false);
            let result = siteDocument(path);
            let book = result.error ? null : bookInfo(result.doc, path);
            if (book) {
                matches[0].tag = book.author;
                matches[0].description = book.author;
                matches[0].cover = book.cover || matches[0].cover;
            }
        } catch (ignore) {}
    }
    return matches.slice(0, 20);
}

function execute(query, page) {
    query = String(query || '').trim();
    page = String(page || '').trim();
    if (!query) return Response.success([], '');
    try {
        if (/^(?:\/|https?:\/\/|(?:www\.)?kanunu8\.com\/)/i.test(query)) {
            let path = bookPath(query, '/', true);
            if (path) {
                let result = siteDocument(path);
                if (result.error) return Response.error(result.error);
                let book = bookInfo(result.doc, path);
                if (!book) return Response.error('Không tìm thấy thông tin sách Kanunu');
                return Response.success([{ name: book.name, link: BASE_URL + path, cover: book.cover, description: book.author, tag: book.author }], '');
            }
            let input = sitePath(query);
            let current = page && /^\//.test(page) ? sitePath(page, input) : input;
            if (!current) return Response.error('URL danh mục Kanunu không hợp lệ');
            let catalog = readCatalog(current);
            return catalog.error ? Response.error(catalog.error) : Response.success(catalog.items, catalog.next);
        }
        let start = /^[1-9]\d{0,2}$/.test(page) ? page : '';
        let result;
        try { result = searchIndex(query, start); }
        catch (ignore) { result = { error: 'Dịch vụ tìm kiếm Kanunu tạm thời không khả dụng' }; }
        if (!start && (result.error || !result.items.length)) {
            let items = searchCatalog(query);
            if (items.length) return Response.success(items, result.next || '');
        }
        return result.error ? Response.error(result.error) : Response.success(result.items, result.next);
    } catch (error) {
        return Response.error('Kanunu: ' + error.message);
    }
}
