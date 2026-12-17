-- ============================================================
-- 轻阅社区 · 演示种子数据
-- 恒擎云 profiles 表的用户 uid 以实际为准，这里用示例 uid 占位
-- ============================================================

insert into public.stories
  (author_name, author_uid, author_grad, title, excerpt, body, tags, status, total_chapters, cur_chapters, next_chapter, next_update_at, words, like_count, comment_count, follow_count)
select * from (values
  ('林小星','100000013','linear-gradient(140deg,#2563eb,#a78bfa)','我的同桌是外星人',
   '她把橡皮借给我的时候说了一句「地球的引力系数其实是 0.7」。我以为她在背课文，直到她在月考数学卷上写下了三种解法……',
   '第一章正文占位。','{科幻,校园,连载}'::text[],'live',20,12,'第 13 章 · 教导主任的追令我',now() + interval '1 day',12480,486,97,862),
  ('周听雨','100000014','linear-gradient(140deg,#34d399,#6ee7b7)','奶奶的腌菜坛子',
   '坛口有一圈洗不掉的黄渍，奶奶说那是时间腌出来的味道。我每年冬天都会回来掀开盖子闻一闻，那是我最熟悉的季节。',
   '全文正文占位。','{散文,亲情,完结}'::text[],'done',8,8,null,null,3120,902,143,0),
  ('陈默','100000015','linear-gradient(140deg,#f59e0b,#fbbf24)','凌晨四点的煎饼摊',
   '摊主阿姨的围裙上永远有一块洗不掉的油渍。她说那是因为三点半和四点的火候不一样，得用两只手护着。',
   '第一章正文占位。','{写景,市井,连载}'::text[],'live',9,5,'第 6 章 · 夜班护士的加蛋',now() + interval '3 days',8905,377,64,531),
  ('许一一','100000016','linear-gradient(140deg,#a78bfa,#c4b5fd)','我们班的数学课代表',
   '她每次发卷子都会把最后一行留给写错的同学。有人说你偏心，她说：错题才是这一堂课真正的答案。',
   '全文正文占位。','{校园,人物,完结}'::text[],'done',6,6,null,null,2760,648,88,0),
  ('苏打','100000017','linear-gradient(140deg,#f87171,#fca5a5)','如果有一天我变成猫',
   '变成猫的第一天我就明白了一件事：人类的很多烦恼，是因为站得太高。趴下来的那一刻，作业本变成了一片温暖的毯子。',
   '第一章正文占位。','{脑洞,动物,连载}'::text[],'live',15,8,'第 9 章 · 楼下的橘猫大军',now() + interval '2 days',6210,521,76,744)
) as t(author_name, author_uid, author_grad, title, excerpt, body, tags, status, total_chapters, cur_chapters, next_chapter, next_update_at, words, like_count, comment_count, follow_count)
where not exists (select 1 from public.stories s where s.title = t.title);

insert into public.story_chapters (story_id, idx, title, content, words)
select s.id, c.idx, c.title, c.content, c.words
from (values
  ('我的同桌是外星人',11,'月考卷上的三种解法','章节内容占位。',32000),
  ('我的同桌是外星人',12,'值日表上的第九行','章节内容占位。',31000),
  ('我的同桌是外星人',13,'教导主任的追令我','章节内容占位。',0)
) as c(story_title, idx, title, content, words)
join public.stories s on s.title = c.story_title
where not exists (select 1 from public.story_chapters x where x.story_id = s.id and x.idx = c.idx);

insert into public.story_comments (story_id, author_name, author_grad, content, like_count)
select s.id, c.author_name, c.author_grad, c.content, c.like_count
from (values
  ('我的同桌是外星人','路过的秋叶','linear-gradient(140deg,#2563eb,#60a5fa)','第 12 章那句「她把地球当成一颗待勘测的行星」，我直接鸡皮疙瘩起来了，作者求速更！',64),
  ('我的同桌是外星人','顾晚','linear-gradient(140deg,#f59e0b,#fbbf24)','看到一半想起自己初二偷偷写的那本，被我妈当废品卖了，气。',21),
  ('我的同桌是外星人','一只柠檬精','linear-gradient(140deg,#34d399,#6ee7b7)','这周追更催了两遍，作者记得加更（小声但坚定地举牌）',48)
) as c(story_title, author_name, author_grad, content, like_count)
join public.stories s on s.title = c.story_title
where not exists (select 1 from public.story_comments x where x.story_id = s.id and x.content = c.content);

-- 章节触发器会把已更章节数改成实际章节数，这里还原成设定值（如 12/20 章）
update public.stories s set cur_chapters = v.cur, total_chapters = v.total,
  follow_count = v.f, like_count = v.l, comment_count = v.c
from (values
  ('我的同桌是外星人',12,20,862,486,97),
  ('奶奶的腌菜坛子',8,8,0,902,143),
  ('凌晨四点的煎饼摊',5,9,531,377,64),
  ('我们班的数学课代表',6,6,0,648,88),
  ('如果有一天我变成猫',8,15,744,521,76)
) as v(title, cur, total, f, l, c)
where s.title = v.title;
