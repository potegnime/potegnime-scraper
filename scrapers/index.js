// Order matters: when several providers have the same torrent, the first one keeps it
module.exports = [
    require('./yts'),
    require('./tpb'),
    require('./eztv'),
    require('./torrentscsv'),
    require('./nyaa'),
    require('./limetorrents')
];
