// ArkTS 卡片页面。注意卡片不是普通页面：
// 只支持声明式范式的部分组件/属性，不支持 setTimeout、不支持断点调试与热重载
// 卡片里的 @LocalStorageProp 需要有宿主存储；@Entry 必须带参才能把 storage 挂上去
const storage: LocalStorage = new LocalStorage();



class WidgetCard {
  constructor(..._args: any[]) {}
  // ArkTS 组件基类自带的上下文入口，普通 class 里补一个同名桩
  getUIContext(): any { return null }
  // 卡片数据靠这两个变量接收，由 FormExtensionAbility 通过 formBindingData 注入
  doneText: string = '0 / 4';
  percent: number = 0;

  build() {
    __ui(Column(), (() => {
      __ui(Row(), (() => {
        Text($r('app.string.widget_title'))
          .fontSize(12)
          .fontColor('#6B7280')
        Text(this.doneText)
          .fontSize(12)
          .fontColor('#2A6399')
      }))
      .width('100%')
      .justifyContent(FlexAlign.SpaceBetween)

      Text(this.percent + '%')
        .fontSize(30)
        .fontWeight(FontWeight.Bold)
        .fontColor('#1A1B1C')
        .margin({ top: 4 })

      // 进度条：灰底整条 + 蓝色按百分比铺
      __ui(Stack({ alignContent: Alignment.Start }), (() => {
        Row()
          .width('100%')
          .height(6)
          .backgroundColor('#E4E3DD')
          .borderRadius(3)
        Row()
          .width(this.percent + '%')
          .height(6)
          .backgroundColor('#4A90D9')
          .borderRadius(3)
      }))
      .width('100%')
      .margin({ top: 8 })

      __ui(Row({ space: 8 }), (() => {
        Button($r('app.string.widget_refresh'))
          .fontSize(12)
          .height(32)
          .layoutWeight(1)
          .backgroundColor('#EEF3FA')
          .fontColor('#2A6399')
          .onClick(() => {
            // 只有卡片里能调用 postCardAction，发给 FormExtensionAbility
            postCardAction(this, {
              action: 'message',
              params: { msg: 'refresh' }
            });
          })

        Button($r('app.string.widget_open'))
          .fontSize(12)
          .height(32)
          .layoutWeight(1)
          .backgroundColor('#4A90D9')
          .onClick(() => {
            // router 事件：拉起应用主入口
            postCardAction(this, {
              action: 'router',
              abilityName: 'EntryAbility',
              params: { from: 'widget' }
            });
          })
      }))
      .width('100%')
      .margin({ top: 10 })
    }))
    .width('100%')
    .height('100%')
    .padding(14)
    .alignItems(HorizontalAlign.Start)
    .backgroundColor('#FFFFFF')
    .borderRadius(16)
  }
}
