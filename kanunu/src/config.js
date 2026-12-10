const BASE_URL = 'https://www.kanunu8.com';
const KANUNU_AGENT = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

function sitePath(value, base) {
    let href = String(value || '').trim().split(/[?#]/)[0];
    if (!href || href.indexOf('\\') !== -1) return '';
    let host = href.match(/^(?:(?:https?:)?\/\/)?(?:www\.)?kanunu8\.com(?=\/|$)/i);
    if (host) href = '/' + href.substring(host[0].length).replace(/^\/+/, '');
    else if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return '';
    if (href.charAt(0) !== '/') href = (base || '/').replace(/[^/]*$/, '') + href;
    let parts = [];
    href.split('/').forEach(function (part) {
        if (part === '..') parts.pop();
        else if (part && part !== '.') parts.push(part);
    });
    return '/' + parts.join('/') + (parts.length && /\/$/.test(href) ? '/' : '');
}

function bookPath(value, base, fromChapter) {
    let href = sitePath(value, base);
    let standard = href.match(/^(\/(?:book\d*|101)\/[a-z0-9_-]+)(?:\/(index\.html|\d+\.html)?)?$/i);
    if (standard && (fromChapter || !standard[2] || standard[2] === 'index.html')) return standard[1] + '/';
    let dated = href.match(/^(\/(?:files\/[a-z0-9_-]+|wuxia|tuili)\/\d{6}\/\d+)(\.html|\/\d+\.html)$/i);
    if (dated && (fromChapter || dated[2] === '.html')) return dated[1] + '.html';
    return '';
}

function chapterPath(value, base) {
    let href = sitePath(value, base);
    let book = bookPath(href, '/', true);
    return book && /\/\d+\.html$/i.test(href) && href !== book ? href : '';
}

function siteDocument(path) {
    let response = fetch(BASE_URL + path, { headers: { 'User-Agent': KANUNU_AGENT } });
    if (!response.ok) return { error: 'Kanunu HTTP ' + response.status };
    // Chrome decodes the site's GB2312 and GBK labels as the same encoding.
    return { doc: response.html('gbk') };
}

function first(doc, selector) {
    let items = doc.select(selector);
    return items.isEmpty() ? null : items.first();
}

function text(doc, selector) {
    let node = first(doc, selector);
    return node ? node.text().trim() : '';
}

function htmlText(value) {
    return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function stripNoise(container) {
    container.select('script, style, iframe, ins, .adsbygoogle, .google-auto-placed, .adstrip, .ad-insert, .adsbygoogle-noablate').forEach(function (el) { el.remove(); });
}
