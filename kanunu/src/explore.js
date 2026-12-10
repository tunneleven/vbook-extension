load('config.js');
load('catalog.js');
load('navigation.js');

function kanunuSection(id, title, input) {
    return {
        id: id, title: title, type: 'horizontal_list', shape: 'book', script: 'search.js', input: input,
        more: { type: 'list', name: title, script: 'search.js', input: input }
    };
}

function execute() {
    let result = siteDocument('/');
    if (result.error) return Response.error(result.error);
    let sections = [];
    let featured = catalogItems(result.doc, '/', '.hot-con a[href]');
    if (featured.length) sections.push({ id: 'featured', title: 'Sách nổi bật', type: 'horizontal_list', shape: 'book', items: featured });
    sections.push(kanunuSection('latest', 'Mới cập nhật', '/book8/'));
    sections.push(kanunuSection('xianxia', KANUNU_GENRES[0][0], KANUNU_GENRES[0][1]));
    sections.push(kanunuSection('chinese', 'Văn học Trung Quốc', '/files/chinese/'));
    return Response.success(sections);
}
