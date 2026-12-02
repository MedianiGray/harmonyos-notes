import { StudyItem } from 'libcommon';
import { Store } from 'libcommon';
import { hintOf, ErrorHint } from 'libcommon';

// NavDestination 子页：不是 @Entry 页面，所以不用去 main_pages.json 注册

export class DetailPage {
  constructor(..._args: any[]) {}
  // ArkTS 组件基类自带的上下文入口，普通 class 里补一个同名桩
  getUIContext(): any { return null }
  // 页面栈由父页传进来，用于 pop 返回
  stack: NavPathStack = new NavPathStack();
  // 父页通过 pushPath 的 param 传过来的数据
  item: StudyItem = { id: 0, title: '', chapter: '', desc: '', minutes: 0 };
  // 复用父页的 Store 实例（同一个对象，已初始化）
  store: Store = new Store();
  // 父页当前已打卡列表的副本，用于计算新的全量列表
  doneIds: number[] = [];

  done: boolean = false;
  saving: boolean = false;
  // 写盘/同步失败不能只回滚状态就完事——用户得知道这次没存上
  errText: string = '';
  canRetry: boolean = false;

  aboutToAppear(): void {
    this.done = this.doneIds.includes(this.item.id);
  }

  async toggle(): Promise<void> {
    if (this.saving) {
      return;
    }
    this.saving = true;
    this.errText = '';
    this.canRetry = false;
    const prevDoneIds: number[] = this.doneIds.slice();
    const prevDone: boolean = this.done;

    // 先在本地算出完整新列表，再整体写盘
    const next: number[] = [];
    for (let i = 0; i < this.doneIds.length; i++) {
      if (this.doneIds[i] !== this.item.id) {
        next.push(this.doneIds[i]);
      }
    }
    if (!this.done) {
      next.push(this.item.id);
    }

    this.doneIds = next;
    this.done = !this.done;

    try {
      await this.store.saveDoneIds(next);
    } catch (e) {
      // 写盘失败就把界面状态回滚，避免"看起来成功了其实没存"
      this.done = prevDone;
      this.doneIds = prevDoneIds;
      const h: ErrorHint = hintOf(e as Error);
      this.errText = h.text;
      this.canRetry = h.retryable;
    } finally {
      this.saving = false;
    }
  }

  build() {
    __ui(NavDestination(), (() => {
      __ui(Column({ space: 14 }), (() => {
        Text(this.item.chapter)
          .fontSize(12)
          .fontColor($r('app.color.text_muted'))
          .width('100%')

        Text(this.item.title)
          .fontSize(20)
          .fontWeight(FontWeight.Bold)
          .width('100%')

        Text(this.item.desc)
          .fontSize(14)
          .fontColor($r('app.color.text_soft'))
          .lineHeight(22)
          .width('100%')

        __ui(Row({ space: 10 }), (() => {
          Text($r('app.string.detail_est_minutes', this.item.minutes))
            .fontSize(12)
            .fontColor($r('app.color.text_muted'))
          Text(this.done ? $r('app.string.detail_done') : $r('app.string.detail_undone'))
            .fontSize(12)
            .fontColor(this.done ? $r('app.color.ok') : $r('app.color.warn_strong'))
        }))
        .width('100%')

        Button(this.saving
          ? $r('app.string.detail_saving')
          : (this.done ? $r('app.string.detail_uncheck') : $r('app.string.detail_check')))
          .width('100%')
          .height(44)
          .backgroundColor($r('app.color.accent'))
          .onClick(() => {
            this.toggle();
          })

        if (this.errText !== '') {
          Text(this.errText)
            .fontSize(12)
            .fontColor($r('app.color.warn'))
            .width('100%')
        }

        if (this.canRetry) {
          Button($r('app.string.common_retry'))
            .width('100%')
            .height(44)
            .fontSize(13)
            .backgroundColor($r('app.color.card_bg'))
            .fontColor($r('app.color.brand_text'))
            .onClick(() => {
              this.toggle();
            })
        }

        Button($r('app.string.detail_back'))
          .width('100%')
          .height(44)
          .backgroundColor($r('app.color.brand_soft'))
          .fontColor($r('app.color.text_primary'))
          .onClick(() => {
            // 出栈，触发首页的 onPop 回调
            this.stack.pop();
          })
      }))
      .width('100%')
      .height('100%')
      .padding(20)
      .alignItems(HorizontalAlign.Start)
    }))
    .title(this.item.title)
    .backgroundColor($r('app.color.page_bg'))
  }
}
