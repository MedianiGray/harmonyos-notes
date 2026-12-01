#!/usr/bin/env python3
"""RDB 迁移与事务的 SQL 级验证：用 sqlite3 复刻 ArkTS 里的建表/迁移/覆盖写，
证明三件事：v1 老库补列不丢数据、新库直接建 v2、事务回滚不留半截。"""
import sqlite3, tempfile, os, sys

ok = lambda t, c: print(("PASS " if c else "FAIL ") + t)
TMP = tempfile.mkdtemp()

# —— 1. v1 老库（只有 id/done_at），塞 3 条，模拟升级前
p1 = os.path.join(TMP, "v1.db")
c = sqlite3.connect(p1)
c.execute("CREATE TABLE t_checkin (id INTEGER PRIMARY KEY, done_at INTEGER NOT NULL)")
c.executemany("INSERT INTO t_checkin VALUES (?,?)", [(1, 1000), (2, 2000), (3, 3000)])
c.commit()
rows_before = c.execute("SELECT count(*) FROM t_checkin").fetchone()[0]

# 迁移：补 source 列（与 ArkTS 里 SQL_ADD_SOURCE 一字不差）
c.execute("ALTER TABLE t_checkin ADD COLUMN source TEXT NOT NULL DEFAULT 'local'")
rows_after = c.execute("SELECT count(*) FROM t_checkin").fetchone()[0]
ok("v1→v2 补列后行数不变（%d→%d）" % (rows_before, rows_after), rows_before == rows_after == 3)
srcs = [r[0] for r in c.execute("SELECT source FROM t_checkin").fetchall()]
ok("老行补列后默认值 local", srcs == ["local", "local", "local"])
c.close()

# —— 2. 全新库：version=0 直接建 v2
p2 = os.path.join(TMP, "fresh.db")
c = sqlite3.connect(p2, isolation_level=None)
c.execute("CREATE TABLE IF NOT EXISTS t_checkin (id INTEGER PRIMARY KEY, done_at INTEGER NOT NULL, "
          "source TEXT NOT NULL DEFAULT 'local')")
cols = [r[1] for r in c.execute("PRAGMA table_info(t_checkin)").fetchall()]
ok("新库直接建出 v2 三列 %s" % cols, cols == ["id", "done_at", "source"])

# —— 3. 迁移旧数据：ON CONFLICT IGNORE，重复插不报错也不重复
c.executemany("INSERT OR IGNORE INTO t_checkin (id, done_at, source) VALUES (?,?,?)",
              [(1, 9000, "pref-migrate"), (2, 9000, "pref-migrate"), (1, 9000, "pref-migrate")])
n = c.execute("SELECT count(*) FROM t_checkin").fetchone()[0]
ok("OR IGNORE 重复迁移仍只有 2 条", n == 2)

# —— 4. 覆盖写放事务里：中途抛错要回滚成原样
before = c.execute("SELECT id FROM t_checkin ORDER BY id").fetchall()
try:
    c.execute("BEGIN")
    c.execute("DELETE FROM t_checkin")
    c.executemany("INSERT INTO t_checkin (id,done_at,source) VALUES (?,?,?)", [(5, 1, "local")])
    raise RuntimeError("模拟写一半失败")
except RuntimeError:
    c.rollback()
after = c.execute("SELECT id FROM t_checkin ORDER BY id").fetchall()
ok("事务回滚后数据与写前一致 %s" % (after,), before == after)

# —— 5. 正常覆盖写：整表换成新集合
c.execute("BEGIN")
c.execute("DELETE FROM t_checkin")
c.executemany("INSERT INTO t_checkin (id,done_at,source) VALUES (?,?,?)", [(3, 5000, "local"), (4, 5000, "local")])
c.commit()
ids = [r[0] for r in c.execute("SELECT id FROM t_checkin ORDER BY id").fetchall()]
ok("覆盖写后为 [3,4]", ids == [3, 4])
ok("主键唯一：重复 id 插入被 REPLACE 吃掉",
   (c.execute("INSERT OR REPLACE INTO t_checkin (id,done_at,source) VALUES (3,1,'local')") and
    c.execute("SELECT count(*) FROM t_checkin").fetchone()[0] == 2))
c.close()
print("临时库：", TMP)
