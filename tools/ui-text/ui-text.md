# 界面文本纸面稿（中英对照 + 宽度估算）

资源 125 条；被界面引用的 113 处；单行控件按估算 px 超 300 的 0 处。

宽度单位是 em（CJK 一字记 1.0，ASCII 字母记 0.52），只用于排序与预警，不是像素。


## pages/DetailPage.ets

| key | 中文 | English | 宽(中/英) | 比 | 单行 | 估算px |
| --- | --- | --- | --- | --- | --- | --- |
| detail_est_minutes | 预计 %d 分钟 | About %d min | 5.56 / 5.72 | 1.03 | 否 | 101 |
| detail_done | 已打卡 | Checked in | 3 / 4.94 | 1.65 | 否 | 91 |
| detail_saving | 保存中… | Saving… | 3.9 / 4.02 | 1.03 | 是 | 88 |
| detail_uncheck | 取消打卡 | Undo check-in | 4 / 6.5 | 1.63 | 否 | 123 |
| common_retry | 重试一次 | Try again | 4 / 4.42 | 1.11 | 是 | 89 |
| detail_back | 返回上一页 | Back | 5 / 2.08 | 0.42 | 是 | 61 |

## pages/Index.ets

| key | 中文 | English | 宽(中/英) | 比 | 单行 | 估算px |
| --- | --- | --- | --- | --- | --- | --- |
| idx_store_unavailable | 本地存储不可用，打卡状态将不保存 | Local storage unavailable — check-ins will not be saved | 15.9 / 26.9 | 1.69 | 否 | 409 |
| idx_sync_ok | 同步成功，共 %d 条 | Sync succeeded, %d item(s) | 8.46 / 12.74 | 1.51 | 否 | 210 |
| idx_sync_fail_keep_local | 同步失败，已保留本地数据 | Sync failed — local data kept | 11.9 / 14.16 | 1.19 | 否 | 230 |
| idx_tip_revoked | 会话已被吊销，请重新登录 | Session revoked — sign in again | 11.9 / 15.2 | 1.28 | 否 | 245 |
| idx_tip_no_login | 还没登录，先点「账号」 | Not signed in — tap Account first | 10.7 / 15.98 | 1.49 | 否 | 256 |
| idx_merge_suffix | （合并本地 +%d） |  (merged %d local) | 7.62 / 8.58 | 1.13 | 否 | 152 |
| idx_synced_agc | AGC %d 课，已完成 %d / %d | AGC %d lesson(s), %d of %d done | 11.4 / 14.56 | 1.28 | 否 | 236 |
| idx_synced_cloud | 自建云 %d 课，已完成 %d / %d | Self-hosted cloud %d lesson(s), %d of %d done | 12.84 / 21.58 | 1.68 | 否 | 334 |
| idx_offline_cache | 云连接失败，已用离线课表（%d 课，缓存于 %s） | Cloud unreachable — using the offline list (%d lesson(s), cached %s) | 21.2 / 33.14 | 1.56 | 否 | 496 |
| idx_err_cloud | 云连接失败：%s | Cloud unreachable: %s | 6.94 / 10.4 | 1.5 | 否 | 178 |
| idx_title | 鸿蒙学习打卡 | HarmonyOS study log | 6 / 9.36 | 1.56 | 否 | 238 |
| idx_done_of | 已完成 %d / %d | %d of %d done | 6.38 / 5.98 | 0.94 | 否 | 104 |
| idx_btn_account | 账号 | Account | 2 / 3.64 | 1.82 | 是 | 76 |
| idx_btn_reminder | 提醒 | Reminders | 2 / 4.68 | 2.34 | 是 | 88 |
| idx_btn_devices | 设备 | Devices | 2 / 3.64 | 1.82 | 是 | 76 |
| idx_btn_cloud | 自建云 | Cloud | 3 / 2.6 | 0.87 | 是 | 63 |
| idx_btn_stats | 统计 | Stats | 2 / 2.6 | 1.3 | 是 | 63 |
| idx_btn_sync | 云端同步 | Sync | 4 / 2.08 | 0.52 | 是 | 57 |
| idx_search_ph | 搜索任务名或描述 | Search title or description | 8 / 13.26 | 1.66 | 是 | 218 |
| idx_no_match | 没有匹配“%s”的任务 | No task matches “%s” | 9.84 / 10.38 | 1.05 | 否 | 167 |
| idx_item_meta | %s · %d 分钟 | %s · %d min | 5.76 / 5.32 | 0.92 | 否 | 96 |
| idx_done | 已打卡 | Done | 3 / 2.08 | 0.69 | 否 | 61 |
| idx_page_title | 学习打卡 | Study log | 4 / 4.42 | 1.11 | 导航栏 | 94 |

## pages/LoginPage.ets

| key | 中文 | English | 宽(中/英) | 比 | 单行 | 估算px |
| --- | --- | --- | --- | --- | --- | --- |
| login_tip_revoked | 会话已被吊销（被踢下线或改了密码），请重新登录 | Session revoked (signed out elsewhere or password changed) — sign in again | 22.7 / 36 | 1.59 | 否 | 536 |
| login_tip_registered | 注册成功，用同一组账号密码登录 | Account created — sign in with the same credentials | 14.9 / 24.82 | 1.67 | 否 | 379 |
| login_tip_changed | 密码已改，所有设备已下线，请重新登录 | Password changed — every device signed out, sign in again | 17.8 / 27.68 | 1.56 | 否 | 420 |
| login_tip_ok | 登录成功 | Signed in | 4 / 4.42 | 1.11 | 否 | 94 |
| login_tip_logout | 已登出本机 | Signed out on this device | 5 / 11.96 | 2.39 | 否 | 199 |
| login_tab_login | 登录 | Sign in | 2 / 3.38 | 1.69 | 是 | 79 |
| login_tab_register | 注册 | Sign up | 2 / 3.38 | 1.69 | 是 | 79 |
| login_tab_change | 改密 | Password | 2 / 4.16 | 2.08 | 是 | 90 |
| login_current_who | 当前登录：%s | Signed in as %s | 5.94 / 7.02 | 1.18 | 否 | 130 |
| login_memory_only | 凭据只存在本次运行的内存里，退出应用即失效 | Credentials live in memory only and expire when the app closes | 20.9 / 29.64 | 1.42 | 否 | 388 |
| login_logout | 登出本机 | Sign out | 4 / 3.9 | 0.98 | 是 | 79 |
| login_ph_user | 账号（3-24 位字母数字） | Account (3-24 letters or digits) | 11.14 / 15.6 | 1.4 | 是 | 250 |
| login_ph_oldpass | 旧密码 | Old password | 3 / 5.98 | 1.99 | 是 | 116 |
| login_ph_invite | 邀请码 | Invite code | 3 / 5.46 | 1.82 | 是 | 108 |
| login_invite_hint | 注册需要管理员发的邀请码，没有码就没有账号 | Registration needs an invite code from the admin | 20.9 / 23.14 | 1.11 | 否 | 287 |
| login_ph_newpass | 新密码（至少 8 位） | New password (8+ chars) | 8.84 / 11.18 | 1.26 | 是 | 189 |
| login_change_hint | 改密成功后所有设备的 token 立即作废（版本号 +1） | After a password change every device token is revoked (version +1) | 23.22 / 31.72 | 1.37 | 否 | 381 |
| common_retry | 重试一次 | Try again | 4 / 4.42 | 1.11 | 是 | 85 |
| login_btn_busy | 处理中… | Working… | 3.9 / 4.54 | 1.16 | 是 | 96 |
| login_btn_register | 注册 | Create account | 2 / 7.02 | 3.51 | 否 | 130 |
| login_btn_change | 确认改密 | Change password | 4 / 7.54 | 1.89 | 否 | 138 |
| login_ca_hint | 服务端地址已固定在包内，证书只信本地 CA | Server address is baked into the package; only the local CA is trusted | 19.2 / 33.28 | 1.73 | 否 | 398 |
| login_title | 账号 | Account | 2 / 3.64 | 1.82 | 导航栏 | 83 |

## pages/ReminderPage.ets

| key | 中文 | English | 宽(中/英) | 比 | 单行 | 估算px |
| --- | --- | --- | --- | --- | --- | --- |
| rem_perm_ok | 已授权 | Granted | 3 / 3.64 | 1.21 | 否 | 83 |
| rem_perm_no_degraded | 未授权（已降级为页内提示） | Not granted (falls back to an in-page note) | 12.8 / 20.54 | 1.6 | 否 | 320 |
| rem_perm_no | 未授权 | Not granted | 3 / 5.46 | 1.82 | 否 | 108 |
| rem_perm_unchecked | 未检查 | Not checked | 3 / 5.46 | 1.82 | 否 | 108 |
| rem_tip_note_on | 通知已打开 | Notifications enabled | 5 / 10.66 | 2.13 | 否 | 181 |
| rem_tip_note_off | 你拒绝了通知，提醒只能显示在本页 | You declined notifications; reminders stay on this page | 15.9 / 26.78 | 1.68 | 否 | 407 |
| rem_tip_bad_time | 时间要是 0-23 时、0-59 分 | Hour must be 0-23 and minute 0-59 | 11.84 / 15.6 | 1.32 | 否 | 250 |
| rem_tip_need_perm | 通知没开，先点「申请通知权限」 | Notifications are off — tap “Request permission” first | 14.7 / 27.4 | 1.86 | 否 | 416 |
| rem_notice_title | 该打卡了 | Time to check in | 4 / 7.54 | 1.89 | 否 | 138 |
| rem_tip_registered | 已登记 #%d，约 %d 小时后触发 | Registered #%d, fires in about %d h | 13.28 / 16.64 | 1.25 | 否 | 265 |
| rem_tip_reg_fail | 登记失败：%s | Registration failed: %s | 5.94 / 11.44 | 1.93 | 否 | 192 |
| rem_tip_cleared | 已清空全部提醒 | All reminders cleared | 7 / 10.4 | 1.49 | 否 | 178 |
| rem_tip_task_stopped | 后台任务已停 | Background task stopped | 6 / 11.44 | 1.91 | 否 | 192 |
| rem_tip_task_started | 后台任务已起，10 分钟后自动停 | Background task started, stops itself in 10 min | 14.2 / 22.62 | 1.59 | 否 | 349 |
| rem_tip_task_fail | 申请失败，可能有别的任务在跑 | Request failed — another task may be running | 13.9 / 21.44 | 1.54 | 否 | 332 |
| rem_label_daily | 每天 | Daily at | 2 / 3.9 | 1.95 | 否 | 83 |
| rem_label_hour | 时 | h | 1 / 0.52 | 0.52 | 否 | 39 |
| rem_label_minute | 分 | m | 1 / 0.52 | 0.52 | 否 | 39 |
| rem_perm_line | 通知权限：%s | Notification permission: %s | 5.94 / 13.52 | 2.28 | 否 | 208 |
| rem_btn_check | 检查 | Check | 2 / 2.6 | 1.3 | 是 | 63 |
| rem_btn_ask | 申请 | Request | 2 / 3.64 | 1.82 | 是 | 76 |
| rem_registered_line | 已登记提醒：%d 条 | Registered reminders: %d | 8.2 / 11.96 | 1.46 | 否 | 187 |
| rem_btn_register | 登记每日提醒 | Register daily reminder | 6 / 11.44 | 1.91 | 是 | 192 |
| rem_btn_clear | 清空全部提醒 | Clear all reminders | 6 / 9.36 | 1.56 | 是 | 154 |
| rem_btn_task_stop | 停止后台任务 | Stop background task | 6 / 9.88 | 1.65 | 是 | 170 |
| rem_btn_task_start | 开始后台任务（10 分钟） | Start background task (10 min) | 11.1 / 14.56 | 1.31 | 否 | 221 |
| rem_hint_agent | 提醒由系统代理托管，应用退到后台也会响；通知被拒后只剩页内提示 | Reminders are hosted by the system agent and still fire in background; if notifications are denied only the in-page note remains | 30.8 / 61.36 | 1.99 | 否 | 707 |
| rem_title | 打卡提醒 | Check-in reminder | 4 / 8.58 | 2.15 | 导航栏 | 152 |

## pages/SessionsPage.ets

| key | 中文 | English | 宽(中/英) | 比 | 单行 | 估算px |
| --- | --- | --- | --- | --- | --- | --- |
| sess_err_load | 读取失败：%s | Load failed: %s | 5.94 / 7.28 | 1.23 | 否 | 134 |
| sess_kicked | 已退出 %s | Signed out %s | 4.3 / 6.24 | 1.45 | 否 | 119 |
| sess_kick_fail | 退出失败 | Failed to sign out | 4 / 8.58 | 2.15 | 否 | 152 |
| sess_err_kick | 退出失败：%s | Sign-out failed: %s | 5.94 / 9.36 | 1.58 | 否 | 163 |
| sess_need_pw | 请输入登录密码再确认 | Enter the login password to confirm | 10 / 16.9 | 1.69 | 否 | 269 |
| sess_deleted | 账号已注销：清掉 %d 个会话、%d 个对象，请重新登录或注册 | Account deleted: %d session(s) and %d object(s) removed — sign in or register again | 26.56 / 40.16 | 1.51 | 否 | 594 |
| sess_err_delete | 注销失败：%s | Delete failed: %s | 5.94 / 8.32 | 1.4 | 否 | 148 |
| sess_ago_now | 刚刚 | just now | 2 / 3.9 | 1.95 | 否 | 87 |
| sess_ago_min | %d 分钟前 | %d min ago | 4.3 / 4.68 | 1.09 | 否 | 98 |
| sess_ago_hour | %d 小时前 | %d h ago | 4.3 / 3.64 | 0.85 | 否 | 83 |
| sess_ago_day | %d 天前 | %d d ago | 3.3 / 3.64 | 1.1 | 否 | 83 |
| sess_count | 共 %d 台设备 | %d device(s) | 5.56 / 5.98 | 1.08 | 否 | 110 |
| sess_refresh | 刷新 | Refresh | 2 / 3.64 | 1.82 | 是 | 76 |
| sess_this | 本机 | This device | 2 / 5.46 | 2.73 | 否 | 92 |
| sess_active_with_ip | %s · %s活跃 | %s · active %s | 5.5 / 6.88 | 1.25 | 否 | 115 |
| sess_active | %s活跃 | active %s | 3.04 / 4.42 | 1.45 | 否 | 85 |
| sess_btn_out_here | 退出本机 | Sign out here | 4 / 6.24 | 1.56 | 是 | 107 |
| sess_empty | 没有活跃会话，先点首页「云端同步」登录一次 | No active sessions — sign in once from the home page sync | 20.7 / 27.16 | 1.31 | 否 | 358 |
| sess_danger | 危险区 | Danger zone | 3 / 5.46 | 1.82 | 否 | 103 |
| sess_btn_delete | 注销账号 | Delete account | 4 / 7.02 | 1.76 | 是 | 123 |
| sess_delete_warn | 注销后账号、全部会话、学习进度与上传对象会立即删除，且无法恢复。同名可重新注册，但旧数据不会回来。 | Deleting removes the account, every session, all progress and uploaded objects immediately and irreversibly. You may register the same name again, but the old data will not come back. | 48.4 / 87.88 | 1.82 | 否 | 1087 |
| sess_ph_pw | 输入登录密码确认 | Enter your password to confirm | 8 / 14.56 | 1.82 | 是 | 221 |
| sess_btn_cancel | 取消 | Cancel | 2 / 3.12 | 1.56 | 是 | 69 |
| sess_btn_deleting | 注销中… | Deleting… | 3.9 / 5.06 | 1.3 | 是 | 93 |
| sess_title | 登录设备 | Signed-in devices | 4 / 8.58 | 2.15 | 导航栏 | 152 |

## pages/StatsPage.ets

| key | 中文 | English | 宽(中/英) | 比 | 单行 | 估算px |
| --- | --- | --- | --- | --- | --- | --- |
| stats_done | 已完成 %d / %d 节 | %d of %d lesson(s) done | 7.64 / 10.92 | 1.43 | 否 | 163 |
| stats_section | 按章节 | By chapter | 3 / 4.94 | 1.65 | 否 | 101 |
| stats_empty | 还没有任务，先去首页同步或新建一条 | No tasks yet — sync or add one from the home page | 16.9 / 23 | 1.36 | 否 | 331 |
| common_back | 返回 | Back | 2 / 2.08 | 1.04 | 是 | 61 |
| stats_title | 学习统计 | Study stats | 4 / 5.46 | 1.37 | 导航栏 | 108 |

## widget/pages/WidgetCard.ets

| key | 中文 | English | 宽(中/英) | 比 | 单行 | 估算px |
| --- | --- | --- | --- | --- | --- | --- |
| widget_title | 今日打卡 | Today's check-in | 4 / 8.06 | 2.02 | 否 | 129 |
| widget_refresh | 刷新 | Refresh | 2 / 3.64 | 1.82 | 是 | 76 |
| widget_open | 打开 | Open | 2 / 2.08 | 1.04 | 是 | 57 |

## 最宽的英文（前 10）

- 87.88 em · sess_delete_warn · Deleting removes the account, every session, all progress and uploaded objects immediately and irreversibly. You may register the same name again, but the old data will not come back.
- 61.36 em · rem_hint_agent · Reminders are hosted by the system agent and still fire in background; if notifications are denied only the in-page note remains
- 40.16 em · sess_deleted · Account deleted: %d session(s) and %d object(s) removed — sign in or register again
- 36 em · login_tip_revoked · Session revoked (signed out elsewhere or password changed) — sign in again
- 33.28 em · login_ca_hint · Server address is baked into the package; only the local CA is trusted
- 33.14 em · idx_offline_cache · Cloud unreachable — using the offline list (%d lesson(s), cached %s)
- 31.72 em · login_change_hint · After a password change every device token is revoked (version +1)
- 29.64 em · login_memory_only · Credentials live in memory only and expire when the app closes
- 27.68 em · login_tip_changed · Password changed — every device signed out, sign in again
- 27.4 em · rem_tip_need_perm · Notifications are off — tap “Request permission” first

## 占位符样句（用替身格式化，看真实句子的语序）

| key | 样参 | 中文渲染 | English 渲染 |
| --- | --- | --- | --- |
| stats_done | 1, 2 | 已完成 1 / 2 节 | 1 of 2 lesson(s) done |
| login_current_who | abc | 当前登录：abc | Signed in as abc |
| detail_est_minutes | 1 | 预计 1 分钟 | About 1 min |
| rem_perm_line | abc | 通知权限：abc | Notification permission: abc |
| rem_tip_registered | 1, 2 | 已登记 #1，约 2 小时后触发 | Registered #1, fires in about 2 h |
| rem_tip_reg_fail | abc | 登记失败：abc | Registration failed: abc |
| rem_registered_line | 1 | 已登记提醒：1 条 | Registered reminders: 1 |
| sess_count | 1 | 共 1 台设备 | 1 device(s) |
| sess_active | abc | abc活跃 | active abc |
| sess_active_with_ip | abc, abc | abc · abc活跃 | abc · active abc |
| sess_ago_min | 1 | 1 分钟前 | 1 min ago |
| sess_ago_hour | 1 | 1 小时前 | 1 h ago |
| sess_ago_day | 1 | 1 天前 | 1 d ago |
| sess_err_load | abc | 读取失败：abc | Load failed: abc |
| sess_kicked | abc | 已退出 abc | Signed out abc |
| sess_err_kick | abc | 退出失败：abc | Sign-out failed: abc |
| sess_deleted | 1, 2 | 账号已注销：清掉 1 个会话、2 个对象，请重新登录或注册 | Account deleted: 1 session(s) and 2 object(s) removed — sign in or register again |
| sess_err_delete | abc | 注销失败：abc | Delete failed: abc |
| idx_done_of | 1, 2 | 已完成 1 / 2 | 1 of 2 done |
| idx_no_match | abc | 没有匹配“abc”的任务 | No task matches “abc” |
| idx_item_meta | abc, 2 | abc · 2 分钟 | abc · 2 min |
| idx_merge_suffix | 1 | （合并本地 +1） |  (merged 1 local) |
| idx_synced_agc | 1, 2, 3 | AGC 1 课，已完成 2 / 3 | AGC 1 lesson(s), 2 of 3 done |
| idx_synced_cloud | 1, 2, 3 | 自建云 1 课，已完成 2 / 3 | Self-hosted cloud 1 lesson(s), 2 of 3 done |
| idx_offline_cache | 1, abc | 云连接失败，已用离线课表（1 课，缓存于 abc） | Cloud unreachable — using the offline list (1 lesson(s), cached abc) |
| idx_err_cloud | abc | 云连接失败：abc | Cloud unreachable: abc |
| idx_sync_ok | 1 | 同步成功，共 1 条 | Sync succeeded, 1 item(s) |
