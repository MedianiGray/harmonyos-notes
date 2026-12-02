#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""RDB 迁移语义等价验：OpenHarmony 的 relationalStore 内核是 SQLite（推论，非本机实测），
所以把 Store.ets 里的建表/加列/事务语句搬到 sqlite3 上跑，验语义是否成立。

测的是"纸面想当然"最容易漏的三件事：
  1. ALTER TABLE ADD COLUMN 不幂等——版本号写失败后重跑会撞 duplicate column。
  2. 事务里出错不 rollback，连接会带着未提交的删除继续干活。
  3. INSERT OR REPLACE 的覆盖顺序与 ORDER BY id 的稳定性。
"""
import sqlite3
import sys

pass_n = fail_n = 0
def check(name, cond, detail=""):
    global pass_n, fail_n
    if cond:
        pass_n += 1
        print("PASS  " + name)
    else:
        fail_n += 1
        print("FAIL  " + name + ("  → " + detail if detail else ""))

SQL_V1 = "CREATE TABLE t_checkin (id INTEGER PRIMARY KEY, done_at INTEGER NOT NULL)"
SQL_ADD_SOURCE = "ALTER TABLE t_checkin ADD COLUMN source TEXT NOT NULL DEFAULT 'local'"
SQL_V2 = ("CREATE TABLE IF NOT EXISTS t_checkin (id INTEGER PRIMARY KEY, done_at INTEGER NOT NULL, "
          "source TEXT NOT NULL DEFAULT 'local')")


def columns(conn, table="t_checkin"):
    return [r[1] for r in conn.execute("PRAGMA table_info(%s)" % table).fetchall()]


# 1) v1 老库补列：第一次成功，第二次撞 duplicate column（证明迁移不幂等）
c = sqlite3.connect(":memory:", isolation_level=None)
c.execute(SQL_V1)
c.execute(SQL_ADD_SOURCE)
first = columns(c)
check("v1 补列后结构为 id/done_at/source", first == ["id", "done_at", "source"], str(first))
try:
    c.execute(SQL_ADD_SOURCE)
    dup = None
except sqlite3.OperationalError as e:
    dup = str(e)
check("重复补列会撞 duplicate column（当前代码没有拦）",
      dup is not None and "duplicate column" in dup.lower(), str(dup))

# 2) 修复路径：先查列再补，跑两次都到 v2 且不抛
c2 = sqlite3.connect(":memory:", isolation_level=None)
c2.execute(SQL_V1)
for round_no in (1, 2):
    if "source" not in columns(c2):
        c2.execute(SQL_ADD_SOURCE)
check("先查列再补 → 两次迁移都过", columns(c2) == ["id", "done_at", "source"], str(columns(c2)))

# 3) 事务内抛错不回滚：删除已经生效，同一连接继续写就会把旧数据覆盖掉
c3 = sqlite3.connect(":memory:", isolation_level=None)
c3.execute(SQL_V2)
c3.execute("INSERT INTO t_checkin (id, done_at) VALUES (1, 100)")
c3.execute("INSERT INTO t_checkin (id, done_at) VALUES (2, 200)")
c3.execute("BEGIN")
c3.execute("DELETE FROM t_checkin")
try:
    c3.execute("INSERT INTO t_checkin (id, done_at) VALUES ('x', 1)")  # 非法主键类型，模拟写入失败
except sqlite3.IntegrityError:
    pass
# 没有 rollback，仍然 COMMIT：旧数据已经没了
c3.execute("COMMIT")
rows = c3.execute("SELECT id FROM t_checkin ORDER BY id").fetchall()
check("不回滚就提交 → 旧数据被删光（这就是缺陷的后果）", rows == [], str(rows))

# 4) 正确做法：出错 rollback，旧数据还在
c4 = sqlite3.connect(":memory:", isolation_level=None)
c4.execute(SQL_V2)
c4.executemany("INSERT INTO t_checkin (id, done_at) VALUES (?, ?)", [(1, 100), (2, 200)])
c4.execute("BEGIN")
c4.execute("DELETE FROM t_checkin")
try:
    c4.execute("INSERT INTO t_checkin (id, done_at) VALUES ('x', 1)")
except sqlite3.IntegrityError:
    c4.execute("ROLLBACK")
rows = c4.execute("SELECT id FROM t_checkin ORDER BY id").fetchall()
check("出错 rollback → 旧数据完整保留", [r[0] for r in rows] == [1, 2], str(rows))

# 5) REPLACE 语义：同 id 覆盖 done_at，且不丢别的行
c5 = sqlite3.connect(":memory:", isolation_level=None)
c5.execute(SQL_V2)
c5.execute("INSERT OR REPLACE INTO t_checkin (id, done_at, source) VALUES (2, 300, 'local')")
c5.execute("INSERT OR REPLACE INTO t_checkin (id, done_at, source) VALUES (1, 400, 'local')")
c5.execute("INSERT OR REPLACE INTO t_checkin (id, done_at, source) VALUES (2, 500, 'local')")
rows = c5.execute("SELECT id, done_at, source FROM t_checkin ORDER BY id").fetchall()
check("REPLACE 覆盖同 id 且 ORDER BY id 稳定", rows == [(1, 400, "local"), (2, 500, "local")], str(rows))

# 6) source 默认值：不写 source 时填 'local'（迁移来的旧行不该被当成云数据）
c6 = sqlite3.connect(":memory:", isolation_level=None)
c6.execute(SQL_V2)
c6.execute("INSERT INTO t_checkin (id, done_at) VALUES (7, 700)")
row = c6.execute("SELECT source FROM t_checkin WHERE id = 7").fetchone()
check("source 默认 'local'", row == ("local",), str(row))

# 7) 空表读 id：querySql 返回空集，不该当异常
c7 = sqlite3.connect(":memory:", isolation_level=None)
c7.execute(SQL_V2)
rows = c7.execute("SELECT id FROM t_checkin ORDER BY id").fetchall()
check("空表 SELECT 返回空集", rows == [], str(rows))

# 8) 时间戳：毫秒 int 在 INTEGER 里 2038 之后仍然成立（64 位）
c8 = sqlite3.connect(":memory:", isolation_level=None)
c8.execute(SQL_V2)
c8.execute("INSERT INTO t_checkin (id, done_at) VALUES (1, ?)", (4102444800123,))
check("毫秒时间戳 2100 年可存", c8.execute("SELECT done_at FROM t_checkin").fetchone() == (4102444800123,))

print("\n%d PASS · %d FAIL" % (pass_n, fail_n))
sys.exit(1 if fail_n else 0)
