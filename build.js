// 사용법: node build.js  →  index.html (단일 파일, 더블클릭으로 실행)
const fs = require('fs'), esbuild = require('esbuild');
const r = esbuild.buildSync({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020' });
const js = r.outputFiles[0].text.replace(/<\/script>/g, '<\/script>');
const html = fs.readFileSync('src/template.html', 'utf8').replace('/*BUNDLE*/', () => js);
fs.writeFileSync('index.html', html);
console.log('완료: index.html', (html.length / 1024).toFixed(0) + 'KB');
