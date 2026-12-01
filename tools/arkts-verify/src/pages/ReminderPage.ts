import { common } from '@kit.AbilityKit';
import { askNoticePermission, cancelAllReminders, nextTriggerDelay, noticeEnabled, scheduleDaily, SyncTask, validReminders } from '../common/Reminder';

// 提醒页：权限 → 登记 → 取消 → 后台任务，一条链路全在界面上可点

export class ReminderPage {
  constructor(..._args: any[]) {}
  // ArkTS 组件基类自带的上下文入口，普通 class 里补一个同名桩
  getUIContext(): any { return null }
  stack: NavPathStack = new NavPathStack();
  hourText: string = '20';
  minuteText: string = '00';
  permText: string = '未检查';
  tip: string = '';
  registered: number = 0;
  taskRunning: boolean = false;
  busy: boolean = false;
  private task: SyncTask = new SyncTask();

  private ctx(): common.UIAbilityContext {
    return this.getUIContext().getHostContext() as common.UIAbilityContext;
  }

  async refresh(): Promise<void> {
    const ok: boolean = await noticeEnabled();
    this.permText = ok ? '已授权' : '未授权';
    this.registered = await validReminders();
  }

  async ask(): Promise<void> {
    this.busy = true;
    try {
      const ok: boolean = await askNoticePermission(this.ctx());
      this.permText = ok ? '已授权' : '未授权（已降级为页内提示）';
      this.tip = ok ? '通知已打开' : '你拒绝了通知，提醒只能显示在本页';
      this.registered = await validReminders();
    } catch (e) {
      this.tip = (e as Error).message;
    } finally {
      this.busy = false;
    }
  }

  async register(): Promise<void> {
    this.busy = true;
    this.tip = '';
    try {
      const h: number = parseInt(this.hourText, 10);
      const m: number = parseInt(this.minuteText, 10);
      if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
        this.tip = '时间要是 0-23 时、0-59 分';
        return;
      }
      const ok: boolean = await noticeEnabled();
      if (!ok) {
        this.permText = '未授权';
        this.tip = '通知没开，先点「申请通知权限」';
        return;
      }
      const id: number = await scheduleDaily(h, m, '该打卡了', '今天的学习任务还没完成');
      this.registered = await validReminders();
      const delay: number = nextTriggerDelay(h, m, Date.now());
      const hours: number = Math.round(delay / 3600000 * 10) / 10;
      this.tip = '已登记 #' + id + '，约 ' + hours + ' 小时后触发';
    } catch (e) {
      this.tip = '登记失败：' + (e as Error).message;
    } finally {
      this.busy = false;
    }
  }

  async clearAll(): Promise<void> {
    this.busy = true;
    const ok: boolean = await cancelAllReminders();
    this.registered = await validReminders();
    this.tip = ok ? '已清空全部提醒' : '清空失败';
    this.busy = false;
  }

  async toggleTask(): Promise<void> {
    this.busy = true;
    try {
      if (this.task.isRunning()) {
        await this.task.stop(this.ctx());
        this.taskRunning = false;
        this.tip = '后台任务已停';
      } else {
        // 10 分钟：与系统对 DATA_TRANSFER 的时限对齐，到点自己收
        const ok: boolean = await this.task.start(this.ctx(), 10 * 60 * 1000);
        this.taskRunning = ok;
        this.tip = ok ? '后台任务已起，10 分钟后自动停' : '申请失败，可能有别的任务在跑';
      }
    } catch (e) {
      this.tip = (e as Error).message;
    } finally {
      this.busy = false;
    }
  }

  build() {
    __ui(NavDestination(), (() => {
      __ui(Column({ space: 12 }), (() => {
        __ui(Row({ space: 8 }), (() => {
          Text('每天')
            .fontSize(13)
            .fontColor('#4B5563')
          TextInput({ text: this.hourText })
            .type(InputType.Number)
            .width(64)
            .height(38)
            .fontSize(14)
            .textAlign(TextAlign.Center)
            .onChange((v: string) => {
              this.hourText = v;
            })
          Text('时')
            .fontSize(13)
            .fontColor('#4B5563')
          TextInput({ text: this.minuteText })
            .type(InputType.Number)
            .width(64)
            .height(38)
            .fontSize(14)
            .textAlign(TextAlign.Center)
            .onChange((v: string) => {
              this.minuteText = v;
            })
          Text('分')
            .fontSize(13)
            .fontColor('#4B5563')
        }))
        .width('100%')

        __ui(Row({ space: 8 }), (() => {
          Text('通知权限：' + this.permText)
            .fontSize(13)
            .fontColor('#374151')
          Button('检查')
            .height(30)
            .fontSize(12)
            .backgroundColor('#EEF2F7')
            .fontColor('#2A6399')
            .onClick(() => {
              this.refresh();
            })
          Button('申请')
            .height(30)
            .fontSize(12)
            .backgroundColor('#2A6399')
            .enabled(!this.busy)
            .onClick(() => {
              this.ask();
            })
        }))
        .width('100%')

        Text('已登记提醒：' + this.registered + ' 条')
          .fontSize(13)
          .fontColor('#374151')
          .width('100%')

        Button('登记每日提醒')
          .width('100%')
          .height(40)
          .fontSize(14)
          .backgroundColor('#2A6399')
          .enabled(!this.busy)
          .onClick(() => {
            this.register();
          })

        Button('清空全部提醒')
          .width('100%')
          .height(36)
          .fontSize(13)
          .backgroundColor('#FFFFFF')
          .fontColor('#B42318')
          .enabled(!this.busy)
          .onClick(() => {
            this.clearAll();
          })

        Divider().strokeWidth(1).color('#E5E7EB')

        Button(this.taskRunning ? '停止后台任务' : '开始后台任务（10 分钟）')
          .width('100%')
          .height(38)
          .fontSize(13)
          .backgroundColor(this.taskRunning ? '#FDECEC' : '#EEF2F7')
          .fontColor(this.taskRunning ? '#B42318' : '#2A6399')
          .enabled(!this.busy)
          .onClick(() => {
            this.toggleTask();
          })

        if (this.tip !== '') {
          Text(this.tip)
            .fontSize(12)
            .fontColor('#B45309')
            .width('100%')
        }

        Text('提醒由系统代理托管，应用退到后台也会响；通知被拒后只剩页内提示')
          .fontSize(11)
          .fontColor('#9CA3AF')
          .width('100%')
      }))
      .width('100%')
      .height('100%')
      .padding(16)
      .alignItems(HorizontalAlign.Start)
    }))
    .title('打卡提醒')
    .hideTitleBar(false)
    .backgroundColor('#F4F3EE')
    .width('100%')
    .height('100%')
  }
}
