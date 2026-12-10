const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { parseHTML } = require('linkedom');
const { test } = require('node:test');

const src = process.env.KANUNU_SRC || path.join(__dirname, '../kanunu/src');
const host = 'https://www.kanunu8.com';
const legacy = host + '/book3/7958/';
const modern = host + '/book5/zhuxian/';
const dated = host + '/files/yuanchuang/200806/623.html';
const agent = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const live = process.env.KANUNU_LIVE === '1';

function elements(raw) {
    const node = el => ({
        select: selector => elements(el.querySelectorAll(selector)),
        attr: key => el.getAttribute(key) || '',
        text: () => el.textContent.replace(/\s+/g, ' ').trim(),
        html: () => el.innerHTML,
        remove: () => el.remove(),
    });
    return {
        isEmpty: () => raw.length === 0,
        first: () => node(raw[0]),
        forEach: fn => Array.from(raw, node).forEach(fn),
    };
}

function run(file, args, fixtures = {}) {
    const calls = [];
    const context = vm.createContext({
        fetch(url, options = {}) {
            calls.push(url);
            let raw;
            if (live) {
                const headers = Object.entries(options.headers || {}).flatMap(([key, val]) => ['-H', key + ': ' + val]);
                raw = execFileSync('curl', ['-fsSL', '--max-time', '12', '-A', agent, ...headers, url], { maxBuffer: 4 << 20 });
            } else {
                const fixture = typeof fixtures === 'function' ? fixtures(url) : fixtures[url];
                assert.notEqual(fixture, undefined, 'Unexpected fetch ' + url);
                if (typeof fixture === 'number') return { ok: false, status: fixture };
                raw = Buffer.from(fixture);
            }
            return {
                ok: true,
                text: () => raw.toString('utf8'),
                html: charset => {
                    const decoded = live ? new TextDecoder(charset || 'utf-8').decode(raw) : raw.toString('utf8');
                    const { document } = parseHTML(decoded);
                    return { select: selector => elements(document.querySelectorAll(selector)) };
                },
            };
        },
        Response: {
            success: (data, next) => ({ code: 0, data, next }),
            error: message => ({ code: 1, message }),
        },
    });
    const source = fs.readFileSync(path.join(src, file), 'utf8').replace(
        /\bload\(['"]([^'"]+)['"]\);?/g, (_, name) => fs.readFileSync(path.join(src, name), 'utf8'),
    );
    vm.runInContext(source, context, { filename: file });
    return { ...context.execute(...args), calls };
}

const details = {
    [legacy]: '<meta name="description" content="简介备用"><title>西游日记 - 今何在</title><table><tr><td><h1>西游日记</h1></td></tr><tr><td height="30" align="center" valign="middle">作者：今何在 发布时间：2012-07-25</td></tr><tr><td class="p10-24"><strong>内容简介：</strong> <br />漫漫西行路，第一段。<br>末段。</td></tr><tr><td><a href="176861.html">第一天</a></td></tr></table>',
    [modern]: '<div class="catalog"><h1>诛仙</h1><div class="summary"><b>内容简介：</b><div class="intro"><p>故事是从一个少年开始的。</p><p>后来他拜入青云门。</p></div></div><div class="author"><a href="/files/writer/1529.html">萧鼎作品集</a></div><div class="mulu-list"><a href="3828.html">序章</a><a href="3829.html">第一章 青云</a></div></div>',
    [dated]: '<title>现代奇门遁甲 - 小说在线阅读 - 李无名</title><table><tr><td><h2>现代奇门遁甲[完本、文字版]</h2></td></tr><tr><td class="l15">来源：　作者：李无名 发布时间：2008-06-02</td></tr><tr><td class="p10-24">李玄一次在无意中买了一本书。</td></tr><tr><td><a href="623/18239.html">第一章 一元钱的书</a></td></tr></table>',
};

test('book details normalize both catalog layouts and keep the synopsis separate', () => {
    for (const [input, name, author, summary] of [
        ['http://kanunu8.com/book3/7958/index.html?x=1', '西游日记', '今何在', /漫漫西行路/],
        [modern, '诛仙', '萧鼎', /故事是从一个/],
        [dated, /现代奇门遁甲/, '李无名', /李玄一次/],
    ]) {
        const result = run('detail.js', [input], details);
        assert.equal(result.code, 0, result.message);
        assert.match(result.data.name, new RegExp(name));
        assert.equal(result.data.author, author);
        assert.match(result.data.description, summary);
        assert.doesNotMatch(result.data.description, /第一天|内容简介|青云<\/a>/);
        if (input.includes('7958')) assert.equal(result.data.url, legacy);
    }
});

test('chapter lists preserve order and keep only chapters from the current book', () => {
    const mixed = details[legacy] + '<a href="/book3/6765/999.html">推荐章</a>' +
        '<a href="176861.html">重复</a><a href="176902.html">今何在创作年表</a>';
    const old = run('toc.js', [legacy], { [legacy]: mixed });
    assert.equal(old.code, 0, old.message);
    assert.equal(old.data.length, live ? 39 : 2);
    assert.ok(old.data.some(item => item.name === '第一天' && item.url === legacy + '176861.html'));
    assert.equal(old.data.at(-1).name, '今何在创作年表');
    const newBook = run('toc.js', [modern], details);
    assert.equal(newBook.code, 0, newBook.message);
    assert.equal(newBook.data[1].url, modern + '3829.html');
    assert.equal(newBook.data[1].name, '第一章 青云');
    const oldDated = run('toc.js', [dated], details);
    assert.equal(oldDated.code, 0, oldDated.message);
    assert.equal(oldDated.data[0].url, dated.replace('.html', '/18239.html'));
});

test('chapter reader returns the story and strips ads and navigation', () => {
    const urls = [legacy + '176861.html', modern + '3829.html', dated.replace('.html', '/18239.html')];
    const wrapped = '<p>今天终于决定了要做一件事。<br>不知道该做什么。</p><script>tracking()</script><ins class="adsbygoogle">广告</ins>';
    const fixtures = {
        [urls[0]]: '<title>第一本 第一天_西游日记_今何在 小说在线阅读</title><table><tr><td width="820" align="left">' + wrapped + '</td></tr></table><a>下一页</a>',
        [urls[1]]: '<h1>诛仙 第一章 青云</h1><div id="neirong"><p>青云山脉巍峨高耸。</p></div><div>看过此书的人还喜欢</div>',
        [urls[2]]: '<h2>正 文 第一章 一元钱的书</h2><table><tr><td width="820" align="left"><p>在四川成都有一个小镇叫龙王镇。</p></td></tr></table>',
    };
    for (const [index, title, snippet] of [[0, /第一天/, /今天终于决定了/], [1, /青云/, /青云山脉/], [2, /一元钱的书/, /小镇叫龙王镇/]]) {
        const result = run('chap.js', [urls[index]], fixtures);
        assert.equal(result.code, 0, result.message);
        assert.match(result.next, title);
        assert.match(result.data, snippet);
        assert.doesNotMatch(result.data, /<script|adsbygoogle|>下一页<|看过此书的人还喜欢/);
    }
});

test('search groups chapter hits under the book and returns the real title and author', () => {
    for (const [query, expected, author] of [['西游日记', legacy, '今何在'], ['诛仙', modern, '萧鼎']]) {
        const result = run('search.js', [query, ''], url => {
            if (url.startsWith('https://cse.google.com/cse.js?')) {
                return 'window.__gcse={"cse_token":"fixture-token","cselibVersion":"fixture-version"};';
            }
            if (url.startsWith('https://cse.google.com/cse/element/v1?')) {
                const params = new URL(url).searchParams;
                assert.equal(params.get('q'), query);
                assert.equal(params.get('cse_tok'), 'fixture-token');
                assert.equal(params.get('cselibv'), 'fixture-version');
                const prefix = expected === legacy ? '176861' : '3829';
                return '/*O_o*/\nkanunuSearch(' + JSON.stringify({
                    cursor: { currentPageIndex: 0, pages: [{ start: '0' }, { start: '10' }] },
                    results: [{ url: expected + prefix + '.html' }, { url: expected + 'index.html' },
                        { url: 'https://outside.example/book3/7958/' }, { url: host + '/files/writer/6752.html' }],
                }) + ');';
            }
            return details[url];
        });
        assert.equal(result.code, 0, result.message);
        const matches = result.data.filter(book => book.link === expected);
        assert.equal(matches.length, 1, query + ': ' + JSON.stringify(result.data.map(book => [book.name, book.link])));
        assert.equal(matches[0].name, query);
        assert.equal(matches[0].tag, author);
        if (!live) {
            assert.equal(result.calls.filter(url => url === expected).length, 1);
            assert.equal(result.next, '10');
        }
    }
});

test('category browsing paginates without including chapter or author links', () => {
    const category = '/files/chinese/';
    const next = category + '29-2.html';
    const fixtures = {
        [host + category]: '<div class="book-content"><table><tr><td><a href="/book5/changxiangsi/">桐华：长相思(全集)</a><a href="/book5/changxiangsi/9810.html">章节</a><a href="/files/writer/6752.html">作者</a></td></tr></table><div class="book-nav"><a href="29-2.html">下一页</a></div></div>',
        [host + next]: '<div class="book-content"><table><tr><td><a href="/book3/7958/index.html">今何在: 西游日记</a></td></tr></table></div>',
    };
    const first = run('search.js', [category, ''], fixtures);
    assert.equal(first.code, 0, first.message);
    assert.equal(first.data[0].name, '长相思(全集)');
    assert.equal(first.data[0].tag, '桐华');
    assert.ok(first.data.every(item => !/writer|\/\d+\.html$/.test(item.link)));
    assert.equal(first.next, next);
    const second = run('search.js', [category, first.next], fixtures);
    assert.equal(second.code, 0, second.message);
    assert.notEqual(second.data[0].link, first.data[0].link);
    const genre = run('search.js', ['/files/11.html', ''], {
        [host + '/files/11.html']: '<div class="catalog"><div class="mulu-list"><a href="/book5/zhuxian/">诛仙</a></div></div>',
    });
    assert.equal(genre.code, 0, genre.message);
    assert.ok(genre.data.some(book => book.name === '诛仙' && book.link === modern));
});

test('home and genre tabs route to Kanunu lists, including tiên hiệp', () => {
    const home = run('home.js', []);
    const genres = run('genre.js', []);
    assert.equal(home.code, 0);
    assert.equal(genres.code, 0);
    assert.ok(home.data.some(tab => tab.input === '/book8/' && tab.script === 'search.js'));
    assert.ok(genres.data.some(tab => tab.title === 'Tiên hiệp – Tu chân' && tab.input === '/files/11.html' && tab.script === 'search.js'));
});

test('explore displays featured book cards and delegates catalog sections', () => {
    const fixtures = { [host + '/']: '<ul class="hot-con"><li><a href="/101/xjr88/"><img src="/images/fm/xjr88.jpg"><h3>嫁金钗</h3><p class="common-ellipsis">笑佳人</p></a></li></ul>' };
    const result = run('explore.js', [], fixtures);
    assert.equal(result.code, 0, result.message);
    const featured = result.data.find(section => section.id === 'featured');
    assert.ok(featured.items.length > 0);
    assert.ok(featured.items.every(book => book.name && book.cover.startsWith(host) && book.link.startsWith(host)));
    if (!live) assert.equal(featured.items[0].name, '嫁金钗');
    assert.ok(result.data.some(section => section.script === 'search.js' && section.input === '/files/11.html'));
});

test('all advertised categories and the author collection return books', { skip: !live }, () => {
    const tabs = [...run('home.js', []).data, ...run('genre.js', []).data];
    for (const input of new Set(tabs.map(tab => tab.input).concat('/files/writer/6752.html'))) {
        const result = run('search.js', [input, '']);
        assert.equal(result.code, 0, input + ': ' + result.message);
        assert.ok(result.data.length > 0, input);
    }
});

test('search uses Kanunu’s own catalog when the search provider is rate-limited', { skip: live }, () => {
    const result = run('search.js', ['西游日记', ''], url => {
        if (url.startsWith('https://cse.google.com/cse.js?')) return '{"cse_token":"fixture-token","cselibVersion":"fixture-version"}';
        if (url.startsWith('https://cse.google.com/cse/element/v1?')) return 'kanunuSearch({"error":{"code":429}});';
        if (url === host + '/files/yuanchuang/') return '<div class="book-content"><table><tr><td><a href="/book3/7958/index.html">今何在: 西游日记</a></td></tr></table></div>';
        if (url === legacy) return details[legacy];
        return 404;
    });
    assert.equal(result.code, 0, result.message);
    assert.equal(result.data.length, 1);
    assert.equal(result.data[0].link, legacy);
    assert.equal(result.data[0].tag, '今何在');
    assert.equal(result.next, '');
});

test('catalog fallback preserves a valid indexed continuation', { skip: live }, () => {
    function fixture(url) {
        if (url.startsWith('https://cse.google.com/cse.js?')) return '{"cse_token":"fixture-token","cselibVersion":"fixture-version"}';
        if (url.startsWith('https://cse.google.com/cse/element/v1?')) {
            const start = new URL(url).searchParams.get('start');
            return 'kanunuSearch(' + JSON.stringify(start === '10'
                ? { cursor: { currentPageIndex: 1 }, results: [{ url: modern }] }
                : { cursor: { currentPageIndex: 0, pages: [{ start: '0' }, { start: '10' }] },
                    results: [{ url: host + '/files/writer/6752.html' }] }) + ');';
        }
        if (url === host + '/files/yuanchuang/') return '<div class="book-content"><table><tr><td><a href="/book3/7958/">今何在: 西游日记</a></td></tr></table></div>';
        return details[url] || 404;
    }
    const first = run('search.js', ['西游日记', ''], fixture);
    assert.equal(first.data[0].link, legacy);
    assert.equal(first.next, '10');
    const next = run('search.js', ['西游日记', first.next], fixture);
    assert.equal(next.data[0].link, modern);
    assert.equal(next.next, '');
});
