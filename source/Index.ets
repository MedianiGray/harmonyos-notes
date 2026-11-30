import { common } from '@kit.AbilityKit';
import { StudyItem } from '../model/StudyItem';
import { Store } from '../common/Store';
import { fetchLessons, RemoteLesson } from '../common/RemoteLessons';
import { DetailPage } from './DetailPage';

@Entry
@Component
struct Index {
  pageStack: NavPathStack = new NavPathStack();
  // 全应用只用一个 Store 实例，子页直接复用
  store: Store = new Store();

  @State items: StudyItem[] = [
    {
      id: 1,
      title: 'ArkTS 语言基础',
      chapter: '第 1 章',
      desc: 'ArkTS 在 TypeScript 上做了强约束：禁止 any、对象字面量必须有明确类型。先把约束跑顺，后面少踩一半坑。',
      minutes: 45
    },
    {
      id: 2,
      title: 'ArkUI 布局与组件',
      chapter: '第 2 章',
      desc: 'Row / Column / Stack / Flex / RelativeContainer 五套布局，重点是 layoutWeight 与主轴交叉轴。',
      minutes: 60
    },
    {
      id: 3,
      title: '状态管理 @State',
      chapter: '第 3 章',
      desc: '状态一变 UI 自动重绘。本课再加一层：状态要能落盘，杀进程重开还在。',
      minutes: 40
    },
    {
      id: 4,
      title: 'Navigation 页面跳转',
      chapter: '第 4 章',
      desc: 'NavPathStack 管栈、pushPath 入栈带参、NavDestination 承接子页，官方推荐替代 router。',
      minutes: 30
    }
  ];

  @State doneIds: number[] = [];
  @State syncing: boolean = false;
  @State tip: string = '';

  async aboutToAppear(): Promise<void> {
    await this.initStore();
  }

  // 本地存储初始化 + 读回已打卡列表
  async initStore(): Promise<void> {
    try {
      const ctx = getContext(this) as common.UIAbilityContext;
      await this.store.init(ctx);
      this.doneIds = await this.store.loadDoneIds();
    } catch (e) {
      this.tip = '本地存储不可用，打卡状态将不保存';
    }
  }

  // 子页返回后重新读一遍，保证首页和详情页一致
  async refreshDone(): Promise<void> {
    try {
      this.doneIds = await this.store.loadDoneIds();
    } catch (e) {
      console.error('refresh done failed');
    }
  }

  async syncFromCloud(): Promise<void> {
    if (this.syncing) {
      return;
    }
    this.syncing = true;
    this.tip = '';
    try {
      const remote: RemoteLesson[] = await fetchLessons();
      const mapped: StudyItem[] = [];
      for (let i = 0; i < remote.length; i++) {
        mapped.push({
          id: remote[i].id,
          title: remote[i].title,
          chapter: '云端',
          desc: '来自云端接口：' + remote[i].title,
          minutes: remote[i].minutes
        });
      }
      this.items = mapped;
      this.tip = '同步成功，共 ' + mapped.length + ' 条';
    } catch (e) {
      // 失败不清空、不回滚，本地数据原样保留
      this.tip = '同步失败，已保留本地数据';
    } finally {
      this.syncing = false;
    }
  }

  @Builder
  PageMap(name: string, param: object) {
    if (name === 'detail') {
      DetailPage({
        stack: this.pageStack,
        item: param as StudyItem,
        store: this.store,
        doneIds: this.doneIds
      })
    }
  }

  build() {
    Navigation(this.pageStack) {
      Column() {
        Row() {
          Column({ space: 2 }) {
            Text('鸿蒙学习打卡')
              .fontSize(22)
              .fontWeight(FontWeight.Bold)
              .width('100%')
            Text('已完成 ' + this.doneIds.length + ' / ' + this.items.length)
              .fontSize(12)
              .fontColor('#6B7280')
              .width('100%')
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          if (this.syncing) {
            LoadingProgress()
              .width(24)
              .height(24)
              .color('#4A90D9')
          } else {
            Button('云端同步')
              .height(32)
              .fontSize(12)
              .backgroundColor('#EEF3FA')
              .fontColor('#2A6399')
              .onClick(() => {
                this.syncFromCloud();
              })
          }
        }
        .width('100%')
        .margin({ bottom: 8 })

        if (this.tip.length > 0) {
          Text(this.tip)
            .fontSize(12)
            .fontColor('#6B7280')
            .width('100%')
            .padding(8)
            .backgroundColor('#FFFFFF')
            .borderRadius(8)
            .margin({ bottom: 8 })
        }

        List({ space: 10 }) {
          ForEach(this.items, (it: StudyItem) => {
            ListItem() {
              Row() {
                Column({ space: 4 }) {
                  Text(it.title)
                    .fontSize(15)
                    .fontWeight(FontWeight.Medium)
                    .width('100%')
                  Text(it.chapter + ' · ' + it.minutes + ' 分钟')
                    .fontSize(12)
                    .fontColor('#6B7280')
                    .width('100%')
                }
                .alignItems(HorizontalAlign.Start)
                .layoutWeight(1)

                Text(this.doneIds.includes(it.id) ? '已打卡' : '›')
                  .fontSize(this.doneIds.includes(it.id) ? 12 : 22)
                  .fontColor(this.doneIds.includes(it.id) ? '#52C41A' : '#9CA3AF')
              }
              .width('100%')
              .padding(14)
              .backgroundColor(Color.White)
              .borderRadius(12)
              .onClick(() => {
                this.pageStack.pushPath({
                  name: 'detail',
                  param: it,
                  // 子页出栈时回调，用来刷新打卡状态
                  onPop: () => {
                    this.refreshDone();
                  }
                });
              })
            }
          }, (it: StudyItem) => it.id.toString())
        }
        .width('100%')
        .layoutWeight(1)
      }
      .width('100%')
      .height('100%')
      .padding(16)
      .alignItems(HorizontalAlign.Start)
    }
    .navDestination(this.PageMap)
    .title('学习打卡')
    .titleMode(NavigationTitleMode.Mini)
    .mode(NavigationMode.Stack)
    .backgroundColor('#F4F3EE')
    .width('100%')
    .height('100%')
  }
}
