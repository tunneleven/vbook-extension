load('navigation.js');

function execute() {
    return Response.success([
        kanunuTab('Mới cập nhật', '/book8/'),
        kanunuTab('Được đọc nhiều', '/hot.html'),
        kanunuTab(KANUNU_GENRES[0][0], KANUNU_GENRES[0][1]),
        kanunuTab('Văn học Trung Quốc', '/files/chinese/'),
        kanunuTab('Truyện mạng', '/files/yuanchuang/')
    ]);
}
