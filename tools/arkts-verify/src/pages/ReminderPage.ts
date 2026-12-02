import { common } from '@kit.AbilityKit';
import { askNoticePermission, cancelAllReminders, nextTriggerDelay, noticeEnabled, scheduleDaily, SyncTask, validReminders, tr, trArgs } from 'libcommon';

// 提醒页：权限 → 登记 → 取消 → 后台任务，一条链路全在界面上可点

export class ReminderPage {
  constructor(..._args: any[]) {}
  // ArkTS 组件基类自带的上下文入口，普通 class 里补一个同名桩
  getUIContext(): any { return null }
  stack: NavPathStack = new NavPathStack();
  hourText: string = '20';
  minuteText: string = '00';
  // 存"权限状态"而不是"翻译好的字符串"：语言切换后由 permLabel() 重新取当前语言
  perm: string = 'unchecked';
  tip: ResourceStr = '';
  hasTip: boolean = false;
  registered: number = 0;
  taskRunning: boolean = false;
  busy: boolean = false;
  private task: SyncTask = new SyncTask();

  private ctx(): common.UIAbilityContext {
    return this.getUIContext().getHostContext() as common.UIAbilityContext;
  }

  aboutToAppear(): void {
    this.perm = 'unchecked';
  }

  // 渲染时才取文案，保证语言切换后重建立刻跟上
  private permLabel(): string {
    if (this.perm === 'ok') {
      return tr(this.ctx(), $r('app.string.rem_perm_ok'));
    }
    if (this.perm === 'degraded') {
      return tr(this.ctx(), $r('app.string.rem_perm_no_degraded'));
    }
    if (this.perm === 'no') {
      return tr(this.ctx(), $r('app.string.rem_perm_no'));
    }
    return tr(this.ctx(), $r('app.string.rem_perm_unchecked'));
  }

  async refresh(): Promise<void> {
    const ok: boolean = await noticeEnabled();
    this.perm = ok ? 'ok' : 'no';
    this.registered = await validReminders();
  }

  async ask(): Promise<void> {
    this.busy = true;
    try {
      const ok: boolean = await askNoticePermission(this.ctx());
      this.perm = ok ? 'ok' : 'degraded';
      this.tip = ok
        ? $r('app.string.rem_tip_note_on')
        : $r('app.string.rem_tip_note_off');
      this.hasTip = true;
      this.registered = await validReminders();
    } catch (e) {
      this.tip = (e as Error).message;
      this.hasTip = true;
    } finally {
      this.busy = false;
    }
  }

  async register(): Promise<void> {
    this.busy = true;
    this.hasTip = false;
    try {
      const h: number = parseInt(this.hourText, 10);
      const m: number = parseInt(this.minuteText, 10);
      if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
        this.tip = $r('app.string.rem_tip_bad_time');
        this.hasTip = true;
        return;
      }
      const ok: boolean = await noticeEnabled();
      if (!ok) {
        this.perm = 'no';
        this.tip = $r('app.string.rem_tip_need_perm');
        this.hasTip = true;
        return;
      }
      const id: number = await scheduleDaily(h, m, tr(this.ctx(), $r('app.string.rem_notice_title')), tr(this.ctx(), $r('app.string.rem_notice_body')));
      this.registered = await validReminders();
      const delay: number = nextTriggerDelay(h, m, Date.now());
      const hours: number = Math.round(delay / 3600000 * 10) / 10;
      this.tip = $r('app.string.rem_tip_registered', id, hours);
      this.hasTip = true;
    } catch (e) {
      this.tip = $r('app.string.rem_tip_reg_fail', (e as Error).message);
      this.hasTip = true;
    } finally {
      this.busy = false;
    }
  }

  async clearAll(): Promise<void> {
    this.busy = true;
    const ok: boolean = await cancelAllReminders();
    this.registered = await validReminders();
    this.tip = ok ? $r('app.string.rem_tip_cleared') : $r('app.string.rem_tip_clear_fail');
    this.hasTip = true;
    this.busy = false;
  }

  async toggleTask(): Promise<void> {
    this.busy = true;
    try {
      if (this.task.isRunning()) {
        await this.task.stop(this.ctx());
        this.taskRunning = false;
        this.tip = $r('app.string.rem_tip_task_stopped');
        this.hasTip = true;
      } else {
        // 10 分钟：与系统对 DATA_TRANSFER 的时限对齐，到点自己收
        const ok: boolean = await this.task.start(this.ctx(), 10 * 60 * 1000);
        this.taskRunning = ok;
        this.tip = ok
          ? $r('app.string.rem_tip_task_started')
          : $r('app.string.rem_tip_task_fail');
        this.hasTip = true;
      }
    } catch (e) {
      this.tip = (e as Error).message;
      this.hasTip = true;
    } finally {
      this.busy = false;
    }
  }

  build() {
    __ui(NavDestination(), (() => {
      __ui(Column({ space: 12 }), (() => {
        __ui(Row({ space: 8 }), (() => {
          Text($r('app.string.rem_label_daily'))
            .fontSize(13)
            .fontColor($r('app.color.text_soft'))
          TextInput({ text: this.hourText })
            .type(InputType.Number)
            .width(64)
            .height(38)
            .fontSize(14)
            .textAlign(TextAlign.Center)
            .onChange((v: string) => {
              this.hourText = v;
            })
          Text($r('app.string.rem_label_hour'))
            .fontSize(13)
            .fontColor($r('app.color.text_soft'))
          TextInput({ text: this.minuteText })
            .type(InputType.Number)
            .width(64)
            .height(38)
            .fontSize(14)
            .textAlign(TextAlign.Center)
            .onChange((v: string) => {
              this.minuteText = v;
            })
          Text($r('app.string.rem_label_minute'))
            .fontSize(13)
            .fontColor($r('app.color.text_soft'))
        }))
        .width('100%')

        __ui(Row({ space: 8 }), (() => {
          Text(trArgs(this.ctx(), $r('app.string.rem_perm_line'), [this.permLabel()]))
            .fontSize(13)
            .fontColor($r('app.color.text_body'))
          Button($r('app.string.rem_btn_check'))
            .height(44)
            .fontSize(12)
            .backgroundColor($r('app.color.tint_neutral'))
            .fontColor($r('app.color.brand_text'))
            .onClick(() => {
              this.refresh();
            })
          Button($r('app.string.rem_btn_ask'))
            .height(44)
            .fontSize(12)
            .backgroundColor($r('app.color.brand'))
            .enabled(!this.busy)
            .onClick(() => {
              this.ask();
            })
        }))
        .width('100%')

        Text(trArgs(this.ctx(), $r('app.string.rem_registered_line'), [this.registered]))
          .fontSize(13)
          .fontColor($r('app.color.text_body'))
          .width('100%')

        Button($r('app.string.rem_btn_register'))
          .width('100%')
          .height(44)
          .fontSize(14)
          .backgroundColor($r('app.color.brand'))
          .enabled(!this.busy)
          .onClick(() => {
            this.register();
          })

        Button($r('app.string.rem_btn_clear'))
          .width('100%')
          .height(44)
          .fontSize(13)
          .backgroundColor($r('app.color.card_bg'))
          .fontColor($r('app.color.danger_text'))
          .enabled(!this.busy)
          .onClick(() => {
            this.clearAll();
          })

        Divider().strokeWidth(1).color($r('app.color.divider'))

        Button(this.taskRunning
          ? $r('app.string.rem_btn_task_stop')
          : $r('app.string.rem_btn_task_start'))
          .width('100%')
          .height(44)
          .fontSize(13)
          .backgroundColor(this.taskRunning ? $r('app.color.danger_bg') : $r('app.color.tint_neutral'))
          .fontColor(this.taskRunning ? $r('app.color.danger_text') : $r('app.color.brand_text'))
          .enabled(!this.busy)
          .onClick(() => {
            this.toggleTask();
          })

        if (this.hasTip) {
          Text(this.tip)
            .fontSize(12)
            .fontColor($r('app.color.warn'))
            .width('100%')
        }

        Text($r('app.string.rem_hint_agent'))
          .fontSize(11)
          .fontColor($r('app.color.text_faint'))
          .width('100%')
      }))
      .width('100%')
      .height('100%')
      .padding(16)
      .alignItems(HorizontalAlign.Start)
    }))
    .title($r('app.string.rem_title'))
    .hideTitleBar(false)
    .backgroundColor($r('app.color.page_bg'))
    .width('100%')
    .height('100%')
  }
}
