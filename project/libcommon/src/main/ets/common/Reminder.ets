import { notificationManager } from '@kit.NotificationKit';
import { reminderAgentManager, backgroundTaskManager } from '@kit.BackgroundTasksKit';
import { common, wantAgent } from '@kit.AbilityKit';
import { WantAgent } from '@kit.AbilityKit';

// 打卡提醒与后台任务：权限、发布、取消、超时自停，全部走系统 API，不自己造轮子

export interface ReminderBrief {
  hour: number;
  minute: number;
}

// 距下一次触发还有多少毫秒：当天已过就顺延 24 小时，边界不返回 0
// 纯函数，方便脱离设备做等价测试
export function nextTriggerDelay(hour: number, minute: number, nowMs: number): number {
  const target: Date = new Date(nowMs);
  target.setHours(hour, minute, 0, 0);
  let delta: number = target.getTime() - nowMs;
  if (delta <= 0) {
    delta = delta + 24 * 3600 * 1000;
  }
  return delta;
}

// 通知总开关：没授权时 publishReminder 会抛 1700001，必须先问
export async function noticeEnabled(): Promise<boolean> {
  try {
    return await notificationManager.isNotificationEnabled();
  } catch (e) {
    console.error('[Reminder] 查询通知状态失败：' + JSON.stringify(e));
    return false;
  }
}

// 申请通知授权。用户拒绝不是异常，返回 false 让调用方降级（页内提示，不弹系统框）
export async function askNoticePermission(context: common.UIAbilityContext): Promise<boolean> {
  const already: boolean = await noticeEnabled();
  if (already) {
    return true;
  }
  try {
    await notificationManager.requestEnableNotification(context);
  } catch (e) {
    console.error('[Reminder] 申请通知授权失败：' + JSON.stringify(e));
    return false;
  }
  return await noticeEnabled();
}

// 每天固定时间提醒：ALARM 类型 + 7 天全选。返回系统给的 reminderId，取消时要用
export async function scheduleDaily(hour: number, minute: number, title: string, content: string): Promise<number> {
  const req: reminderAgentManager.ReminderRequestAlarm = {
    reminderType: reminderAgentManager.ReminderType.REMINDER_TYPE_ALARM,
    hour: hour,
    minute: minute,
    daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
    title: title,
    content: content,
    notificationId: 1001
  };
  try {
    const id: number = await reminderAgentManager.publishReminder(req);
    console.info('[Reminder] 已登记提醒 id=' + id + '，' + hour + ':' + minute);
    return id;
  } catch (e) {
    // 1700002 是数量超限（单应用有上限），抛给调用方让它提示"先清旧的"
    console.error('[Reminder] 发布提醒失败：' + JSON.stringify(e));
    throw e as Error;
  }
}

// 当前还有效的提醒：用来判断"到底有没有登记上"，不靠内存里记没记
export async function validReminders(): Promise<number> {
  try {
    const list: Array<reminderAgentManager.ReminderRequest> = await reminderAgentManager.getValidReminders();
    return list.length;
  } catch (e) {
    console.error('[Reminder] 读取有效提醒失败：' + JSON.stringify(e));
    return 0;
  }
}

export async function cancelAllReminders(): Promise<boolean> {
  try {
    await reminderAgentManager.cancelAllReminders();
    return true;
  } catch (e) {
    console.error('[Reminder] 取消提醒失败：' + JSON.stringify(e));
    return false;
  }
}

// 后台任务：DATA_TRANSFER 型，系统限 10 分钟，所以自己设 TTL 到点主动停
// 不主动停的话，系统强停后本地 running 还是 true，下一次 start 会被自己挡住
export class SyncTask {
  private running: boolean = false;
  private timer: number = -1;

  isRunning(): boolean {
    return this.running;
  }

  async start(context: common.UIAbilityContext, ttlMs: number): Promise<boolean> {
    if (this.running) {
      return true;
    }
    try {
      const info: wantAgent.WantAgentInfo = {
        wants: [
          {
            bundleName: 'com.medianigray.harmonylearn',
            abilityName: 'EntryAbility'
          }
        ],
        actionType: wantAgent.OperationType.START_ABILITY,
        requestCode: 100,
        wantAgentFlags: [wantAgent.WantAgentFlags.CONSTANT_FLAG]
      };
      const agent: WantAgent = await wantAgent.getWantAgent(info);
      await backgroundTaskManager.startBackgroundRunning(
        context, backgroundTaskManager.BackgroundMode.DATA_TRANSFER, agent);
      this.running = true;
      // 到点主动收尾：既遵守系统时限，也避免状态留着骗自己
      this.timer = setTimeout(() => {
        this.stop(context);
      }, ttlMs);
      return true;
    } catch (e) {
      console.error('[Reminder] 申请后台任务失败：' + JSON.stringify(e));
      this.running = false;
      return false;
    }
  }

  async stop(context: common.UIAbilityContext): Promise<void> {
    if (this.timer >= 0) {
      clearTimeout(this.timer);
      this.timer = -1;
    }
    if (!this.running) {
      return;
    }
    try {
      await backgroundTaskManager.stopBackgroundRunning(context);
    } catch (e) {
      console.error('[Reminder] 停止后台任务失败：' + JSON.stringify(e));
    } finally {
      // 无论系统调用成败，本地状态都要落回"没在跑"
      this.running = false;
    }
  }
}
