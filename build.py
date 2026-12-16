#!/usr/bin/env python3
# 把 supabase SDK + app.js 内联进单文件 index.html
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
src = (ROOT / 'src' / 'index.src.html').read_text(encoding='utf-8')
sdk = (ROOT / 'src' / 'vendor' / 'supabase-sdk.js').read_text(encoding='utf-8')
app = (ROOT / 'src' / 'app.js').read_text(encoding='utf-8')

assert '</script>' not in sdk and '</script>' not in app

out = src.replace('<script>/*__SUPABASE_SDK__*/</script>', '<script>/* Supabase JS v2 (取自恒擎云项目同款 SDK，内联以便离线可用) */\n' + sdk + '</script>')
out = out.replace('<script src="app.js"></script>', '<script>/* 趣作文应用逻辑 */\n' + app + '</script>')
(ROOT / 'index.html').write_text(out, encoding='utf-8')
print('built index.html', len(out), 'bytes')
