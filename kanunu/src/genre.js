load('navigation.js');

function execute() {
    return Response.success(KANUNU_GENRES.map(function (genre) {
        return kanunuTab(genre[0], genre[1]);
    }));
}
