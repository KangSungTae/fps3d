// exe 진입점: 내장된 게임(HTML)을 로컬 서버로 띄우고 기본 브라우저로 연다.
const http = require('http');
const { exec } = require('child_process');
const HTML = typeof EMBED_HTML !== 'undefined' ? EMBED_HTML : require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8');

const server = http.createServer((req, res) => {
  if (req.url === '/favicon.ico') { res.writeHead(204); return res.end(); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(HTML);
});
let port = +process.env.PORT || 3030, tries = 0;
server.on('error', e => {
  if (e.code === 'EADDRINUSE' && tries++ < 20) { server.listen(++port, '127.0.0.1'); return; }
  console.error('서버를 시작할 수 없습니다:', e.message); setTimeout(() => process.exit(1), 15000);
});
server.on('listening', () => {
  const url = 'http://localhost:' + port;
  console.log('\n  FPS 로우폴리 실행 중\n  ' + url + '\n\n  브라우저가 자동으로 열립니다. (열리지 않으면 위 주소를 직접 입력하세요)\n  게임을 끝내려면 이 창을 닫으세요.\n');
  if (!process.env.NO_OPEN) exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`);
});
server.listen(port, '127.0.0.1');
