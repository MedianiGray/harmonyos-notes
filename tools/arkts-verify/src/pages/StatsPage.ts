import { StudyItem } from 'libcommon';
import { ChapterStat, chapterStats, overallPercent } from 'libcommon';

// 统计页：也是 NavDestination，同样不用注册 main_pages.json

export class StatsPage {
  constructor(..._args: any[]) {}
  // ArkTS 组件基类自带的上下文入口，普通 class 里补一个同名桩
  getUIContext(): any { return null }
  stack: NavPathStack = new NavPathStack();
  items: StudyItem[] = [];
  doneIds: number[] = [];

  build() {
    __ui(NavDestination(), (() => {
      __ui(Column({ space: 18 }), (() => {
        // 总完成率
        __ui(Column({ space: 6 }), (() => {
          Text(String(overallPercent(this.items, this.doneIds)) + '%')
            .fontSize(40)
            .fontWeight(FontWeight.Bold)
            .fontColor('#1A1B1C')
          Text($r('app.string.stats_done', this.doneIds.length, this.items.length))
            .fontSize(12)
            .fontColor('#6B7280')
          __ui(Stack({ alignContent: Alignment.Start }), (() => {
            Row().width('100%').height(8).backgroundColor('#E4E3DD').borderRadius(4)
            Row()
              .width(overallPercent(this.items, this.doneIds) + '%')
              .height(8)
              .backgroundColor('#4A90D9')
              .borderRadius(4)
          }))
          .width('100%')
          .margin({ top: 6 })
        }))
        .width('100%')
        .alignItems(HorizontalAlign.Start)

        Divider().color('#E4E3DD')

        Text($r('app.string.stats_section'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .width('100%')

        if (this.items.length === 0) {
          Text($r('app.string.stats_empty'))
            .fontSize(13)
            .fontColor('#9CA3AF')
            .width('100%')
        } else {
          ForEach(chapterStats(this.items, this.doneIds), (s: ChapterStat) => {
            __ui(Column({ space: 6 }), (() => {
              __ui(Row(), (() => {
                Text(s.chapter)
                  .fontSize(13)
                  .fontColor('#4B5563')
                  .layoutWeight(1)
                Text(s.done + ' / ' + s.total + '  ·  ' + s.percent + '%')
                  .fontSize(12)
                  .fontColor('#6B7280')
              }))
              .width('100%')

              __ui(Stack({ alignContent: Alignment.Start }), (() => {
                Row().width('100%').height(6).backgroundColor('#F0EEE8').borderRadius(3)
                Row()
                  .width(s.percent + '%')
                  .height(6)
                  .backgroundColor(s.percent === 100 ? '#52C41A' : '#4A90D9')
                  .borderRadius(3)
              }))
              .width('100%')
            }))
            .width('100%')
          }, (s: ChapterStat) => s.chapter)
        }

        Button($r('app.string.common_back'))
          .width('100%')
          .height(44)
          .backgroundColor('#EEF3FA')
          .fontColor('#1A1B1C')
          .onClick(() => {
            this.stack.pop();
          })
      }))
      .width('100%')
      .height('100%')
      .padding(20)
      .alignItems(HorizontalAlign.Start)
    }))
    .title($r('app.string.stats_title'))
    .backgroundColor('#F4F3EE')
  }
}
