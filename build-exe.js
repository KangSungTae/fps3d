// 사용법: node build-exe.js  →  dist/FPS3D.exe (단일 실행 파일)
// 실행 중인 exe가 있어서 덮어쓸 수 없으면:  OUT=dist/release/FPS3D.exe node build-exe.js
const fs = require('fs'), { execSync } = require('child_process'), esbuild = require('esbuild');
execSync('node build.js', { stdio: 'inherit' });                    // index.html 최신화
fs.mkdirSync('dist', { recursive: true });
const html = fs.readFileSync('index.html', 'utf8'), out = process.env.OUT || 'dist/FPS3D.exe';
fs.mkdirSync(require('path').dirname(out), { recursive: true });
esbuild.buildSync({ entryPoints: ['launcher.js'], bundle: true, platform: 'node', format: 'cjs', outfile: 'dist/launcher.js', define: { EMBED_HTML: JSON.stringify(html) } });
fs.writeFileSync('dist/sea-config.json', JSON.stringify({ main: 'dist/launcher.js', output: out, disableExperimentalSEAWarning: true }));
execSync('node --build-sea dist/sea-config.json', { stdio: 'inherit' });
console.log('완료:', out, (fs.statSync(out).size / 1048576).toFixed(0) + 'MB');
