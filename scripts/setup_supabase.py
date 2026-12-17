#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""轻阅社区 · Supabase 后端一键装配 + 端到端联调

用法：
  SUPABASE_PAT=sbp_xxx python3 scripts/setup_supabase.py

流程：建表(schema.sql) -> 种子(seed.sql) -> 校验 -> 临时账号联调 -> 清场
"""
import base64, json, os, random, re, string, sys, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAT = os.environ.get('SUPABASE_PAT', '').strip()
PUB = os.environ.get('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_csJKpjMoN2IN4Vezf6wfTw_jtQiEUF9').strip()
REF = os.environ.get('SUPABASE_PROJECT_REF', 'dtqvmhknipzqbuflutob').strip()
MGMT = 'https://api.supabase.com/v1/projects/%s/database/query' % REF
REST = 'https://%s.supabase.co/rest/v1' % REF
AUTH = 'https://%s.supabase.co/auth/v1' % REF

def http(method, url, body=None, headers=None, timeout=90):
    hdrs = dict(headers or {})
    data = None
    if body is not None:
        data = body if isinstance(body, bytes) else json.dumps(body).encode('utf-8')
        hdrs.setdefault('Content-Type', 'application/json')
    req = urllib.request.Request(url, data=data, method=method)
    for k, v in hdrs.items():
        req.add_unredirected_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode('utf-8', 'replace')
    except Exception as e:
        return 0, 'EXC: %s: %s' % (type(e).__name__, e)

def mgmt(sql):
    return http('POST', MGMT, {'query': sql}, {'Authorization': 'Bearer ' + PAT})

def split_sql(sql):
    stmts, cur, i, n = [], '', 0, len(sql)
    while i < n:
        c, c2 = sql[i], sql[i+1] if i+1 < n else ''
        if c == '-' and c2 == '-':
            while i < n and sql[i] != chr(10): i += 1
            continue
        if c == '/' and c2 == '*':
            i += 2
            while i < n and not (sql[i] == '*' and sql[i+1:i+2] == '/'): i += 1
            i += 2; continue
        if c == chr(39):
            cur += c; i += 1
            while i < n:
                if sql[i] == chr(39):
                    cur += chr(39); i += 1
                    if i < n and sql[i] == chr(39): cur += chr(39); i += 1; continue
                    break
                cur += sql[i]; i += 1
            continue
        if c == chr(34):
            cur += c; i += 1
            while i < n:
                cur += sql[i]
                if sql[i] == chr(34): i += 1; break
                i += 1
            continue
        if c == '$':
            m = re.match(r'\$[A-Za-z_][A-Za-z0-9_]*\$|\$\$', sql[i:])
            if m:
                tag = m.group(0); cur += tag; i += len(tag)
                end = sql.find(tag, i)
                if end == -1: cur += sql[i:]; i = n
                else: cur += sql[i:end+len(tag)]; i = end + len(tag)
                continue
        if c == ';':
            stmts.append(cur); cur = ''; i += 1; continue
        cur += c; i += 1
    if cur.strip(): stmts.append(cur)
    return [s.strip() for s in stmts if s.strip()]

def run(stmts, label):
    ok = fail = 0
    for i, s in enumerate(stmts, 1):
        st, body = mgmt(s)
        head = (s.splitlines() or [''])[0][:88]
        if 200 <= st < 300:
            ok += 1
            if ok <= 3 or 'policy' in head.lower() or 'trigger' in head.lower():
                print('  [%s %d/%d] %s OK   %s' % (label, i, len(stmts), st, head))
        else:
            fail += 1
            print('  [%s %d/%d] %s FAIL %s\n      resp: %s' % (label, i, len(stmts), st, head, body[:280]))
    print('  %s -> 成功 %d / 失败 %d' % (label, ok, fail))
    return fail

COUNTS = ("select 'writing_profiles' t, count(*) c from public.writing_profiles "
          "union all select 'stories', count(*) from public.stories "
          "union all select 'story_chapters', count(*) from public.story_chapters "
          "union all select 'story_follows', count(*) from public.story_follows "
          "union all select 'story_likes', count(*) from public.story_likes "
          "union all select 'story_comments', count(*) from public.story_comments;")

def main():
    if not PAT:
        print('缺少 SUPABASE_PAT'); return 1
    print('== 项目 %s ==' % REF)
    print('== 1 建表 ==')
    schema = open(os.path.join(ROOT, 'supabase', 'schema.sql'), encoding='utf-8').read()
    f = run(split_sql(schema), 'schema')
    if f:
        print('  schema 有失败语句，继续执行后续步骤')
    print('== 2 种子 ==')
    seed = open(os.path.join(ROOT, 'supabase', 'seed.sql'), encoding='utf-8').read()
    run(split_sql(seed), 'seed')
    print('== 3 校验 ==')
    st, body = mgmt(COUNTS); print('  counts %s %s' % (st, body[:600]))
    st, body = http('GET', REST + '/stories?select=id,title,status,follow_count,cur_chapters,total_chapters&limit=3&apikey=' + PUB)
    print('  anon GET stories %s %s' % (st, body[:400]))
    st, body = http('GET', REST + '/story_chapters?select=story_id,idx,title&limit=3&apikey=' + PUB)
    print('  anon GET chapters %s %s' % (st, body[:300]))

    print('== 4 端到端联调 ==')
    rnd = lambda n: ''.join(random.choice(string.ascii_lowercase + string.digits) for _ in range(n))
    email = 'qzw_test_%s@test.local' % rnd(8)
    password = 'QzwTest!%s' % rnd(6)
    st, body = http('POST', AUTH + '/signup?apikey=' + PUB, {'apikey': PUB}, {'email': email, 'password': password})
    tok = uid = ''
    try:
        j = json.loads(body); tok = j.get('access_token') or ''; uid = (j.get('user') or {}).get('id') or ''
    except Exception: pass
    if not tok:
        st, body = http('POST', AUTH + '/token?grant_type=password&apikey=' + PUB, {'apikey': PUB}, {'email': email, 'password': password})
        try:
            j = json.loads(body); tok = j.get('access_token') or ''; uid = j.get('user', {}).get('id') or ''
        except Exception: pass
    print('  signup %s uid=%s' % (st, uid[:8] if uid else '?'))
    AH = {'apikey': PUB, 'Authorization': 'Bearer ' + tok, 'Prefer': 'return=representation'}
    sid = ''
    if tok and uid:
        for tbl, payload in [
            ('writing_profiles', {'auth_id': uid, 'nickname': '联调机器人'}),
            ('stories', {'author_auth_id': uid, 'author_name': '联调机器人', 'title': '联调测试稿',
                         'excerpt': '联调用', 'tags': ['测试'], 'status': 'live', 'total_chapters': 2,
                         'cur_chapters': 1, 'next_chapter': '第 2 章', 'words': 1}),
            ('story_chapters', None),
            ('story_follows', None),
            ('story_likes', None),
            ('story_comments', None)]:
            if tbl == 'story_chapters':
                payload = {'story_id': sid, 'idx': 1, 'title': '联调第一章', 'content': '正文', 'words': 1}
            elif tbl == 'story_follows':
                payload = {'story_id': sid, 'user_auth_id': uid}
            elif tbl == 'story_likes':
                payload = {'story_id': sid, 'user_auth_id': uid}
            elif tbl == 'story_comments':
                payload = {'story_id': sid, 'author_auth_id': uid, 'author_name': '联调机器人', 'content': '联调留言'}
            st, body = http('POST', REST + '/' + tbl, AH, payload)
            print('  POST %s -> %s %s' % (tbl, st, body[:150]))
            if tbl == 'stories':
                try: sid = json.loads(body)[0]['id']
                except Exception: sid = ''
    if sid:
        st, body = mgmt("select follow_count, like_count, comment_count, cur_chapters, total_chapters from public.stories where id='%s'" % sid)
        print('  触发器计数 %s %s' % (st, body[:300]))
        for tbl, q in [('story_follows', 'story_id=eq.%s&user_auth_id=eq.%s' % (sid, uid)),
                       ('story_likes', 'story_id=eq.%s&user_auth_id=eq.%s' % (sid, uid)),
                       ('story_comments', 'story_id=eq.%s&author_auth_id=eq.%s' % (sid, uid)),
                       ('story_chapters', 'story_id=eq.%s' % sid),
                       ('stories', 'id=eq.%s' % sid),
                       ('writing_profiles', 'auth_id=eq.%s' % uid)]:
            st, body = http('DELETE', REST + '/' + tbl + '?' + q, AH)
            print('  DELETE %s -> %s' % (tbl, st))
    st, body = http('DELETE', AUTH + '/admin/users/' + uid + '?apikey=' + PUB, {'apikey': PUB, 'Authorization': 'Bearer ' + PUB})
    print('  DELETE auth user -> %s %s' % (st, body[:160]))
    st, body = mgmt(COUNTS); print('  最终行数 %s %s' % (st, body[:600]))
    print('LEFTOVER_AUTH_EMAIL=%s' % email)
    print('LEFTOVER_AUTH_UID=%s' % uid)
    return 0

sys.exit(main())
