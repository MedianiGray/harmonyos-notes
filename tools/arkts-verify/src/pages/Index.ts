import { common } from '@kit.AbilityKit';
import { StudyItem } from 'libcommon';
import { Store } from 'libcommon';
import { fetchLessons, RemoteLesson } from 'libcommon';
import { cloudLessons, cloudProgress, CloudLesson, putProgress, pushProgressMerged } from 'libcommon';
import { initAgc, agcLessons, agcProgress } from 'libcommon';
import { DetailPage } from './DetailPage';
import { StatsPage } from './StatsPage';
import { SessionsPage } from './SessionsPage';
import { LoginPage } from './LoginPage';
import { ReminderPage } from './ReminderPage';
import { isLoggedIn, loggedUser, isRevoked } from 'libcommon';
import { mergeDoneIds, MergeResult, judgeCache, cacheAgeText, CacheState, CachedLessons } from 'libcommon';



class Index {
  constructor(..._args: any[]) {}
  // ArkTS 组件基类自带的上下文入口，普通 class 里补一个同名桩
  getUIContext(): any { return null }
  pageStack: NavPathStack = new NavPathStack();
  // 全应用只用一个 Store 实例，子页直接复用
  store: Store = new Store();

  items: StudyItem[] = [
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

  doneIds: number[] = [];
  syncing: boolean = false;
  tip: string = '';
  // 第 5 课新增：搜索关键词
  keyword: string = '';

  async aboutToAppear(): Promise<void> {
    await this.initStore();
  }

  async initStore(): Promise<void> {
    try {
      // API 20 起 getContext 已废弃，改走 UIContext 取宿主上下文
      const ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
      await this.store.init(ctx);
      this.doneIds = await this.store.loadDoneIds();
    } catch (e) {
      this.tip = '本地存储不可用，打卡状态将不保存';
    }
  }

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
      this.tip = '同步失败，已保留本地数据';
    } finally {
      this.syncing = false;
    }
  }

  // 第 5 课：按标题或描述过滤。空关键词返回原列表
  private visible(): StudyItem[] {
    const kw: string = this.keyword.trim().toLowerCase();
    if (kw.length === 0) {
      return this.items;
    }
    const out: StudyItem[] = [];
    for (let i = 0; i < this.items.length; i++) {
      const it: StudyItem = this.items[i];
      if (it.title.toLowerCase().indexOf(kw) >= 0 || it.desc.toLowerCase().indexOf(kw) >= 0) {
        out.push(it);
      }
    }
    return out;
  }

  
  PageMap(name: string, param: object) {
    if (name === 'detail') {
      new DetailPage({
        stack: this.pageStack,
        item: param as StudyItem,
        store: this.store,
        doneIds: this.doneIds
      })
    } else if (name === 'stats') {
      new StatsPage({
        stack: this.pageStack,
        items: this.items,
        doneIds: this.doneIds
      })
    } else if (name === 'sessions') {
      new SessionsPage({ stack: this.pageStack })
    } else if (name === 'login') {
      new LoginPage({ stack: this.pageStack })
    } else if (name === 'reminder') {
      new ReminderPage({ stack: this.pageStack })
    }
  }

  // 一条业务代码，两种托管：有 agconnect-services.json 走 AGC，没有走自建云
  async syncFromOwnCloud(): Promise<void> {
    if (!isLoggedIn()) {
      this.tip = isRevoked() ? '会话已被吊销，请重新登录' : '还没登录，先点「账号」';
      this.pageStack.pushPath({ name: 'login' });
      return;
    }
    this.syncing = true;
    this.tip = '';
    try {
      const ctx: common.Context = this.getUIContext().getHostContext() as common.Context;
      const useAgc: boolean = await initAgc(ctx);
      const list: CloudLesson[] = useAgc ? await agcLessons() : await cloudLessons();
      const mapped: StudyItem[] = [];
      for (let i = 0; i < list.length; i++) {
        mapped.push({
          id: list[i].id,
          title: list[i].title,
          chapter: list[i].chapter,
          desc: '云函数返回：' + list[i].title,
          minutes: list[i].minutes
        });
      }
      const progress = useAgc ? await agcProgress() : await cloudProgress();
      this.items = mapped;
      // 本地可能离线打过卡：直接覆盖云端会把本地进度吞掉，这里取并集再回推
      const merged: MergeResult = mergeDoneIds(this.doneIds, progress.done);
      this.doneIds = merged.done;
      await this.store.saveDoneIds(merged.done);
      await this.store.saveTotal(mapped.length);
      await this.store.saveLessonsCache(mapped);
      if (merged.addedFromRemote > 0 || merged.keptLocalOnly > 0) {
        await pushProgressMerged(merged.done);
        this.tip = this.tip + '（合并本地 +' + merged.keptLocalOnly.toString() + '）';
      }
      this.tip = (useAgc ? 'AGC ' : '自建云 ') + mapped.length + ' 课，已完成 ' + progress.done.length + ' / ' + progress.total;
    } catch (e) {
      // 弱网/断网：先看本地课表缓存，能用就让用户继续干活，别给一片空白
      const cache: CachedLessons = await this.store.loadLessonsCache();
      const state: CacheState = judgeCache(cache.items.length, cache.savedAt, Date.now(), 7 * 24 * 3600 * 1000);
      if (state.usable) {
        this.items = cache.items;
        this.tip = '云连接失败，已用离线课表（' + cache.items.length.toString() + ' 课，缓存于 ' + cacheAgeText(cache.savedAt, Date.now()) + '）';
      } else {
        this.tip = '云连接失败：' + (e as Error).message;
      }
    } finally {
      this.syncing = false;
    }
  }

  build() {
    __ui(Navigation(this.pageStack), (() => {
      __ui(Column(), (() => {
        __ui(Row(), (() => {
          __ui(Column({ space: 2 }), (() => {
            Text('鸿蒙学习打卡')
              .fontSize(22)
              .fontWeight(FontWeight.Bold)
              .width('100%')
            Text('已完成 ' + this.doneIds.length + ' / ' + this.items.length)
              .fontSize(12)
              .fontColor('#6B7280')
              .width('100%')
          }))
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          Button(isLoggedIn() ? loggedUser() : '账号')
            .height(32)
            .fontSize(12)
            .backgroundColor('#FFFFFF')
            .fontColor('#2A6399')
            .margin({ right: 8 })
            .onClick(() => {
              this.pageStack.pushPath({ name: 'login' });
            })

          Button('提醒')
            .height(32)
            .fontSize(12)
            .backgroundColor('#FFFFFF')
            .fontColor('#2A6399')
            .margin({ right: 8 })
            .onClick(() => {
              this.pageStack.pushPath({ name: 'reminder' });
            })

          Button('设备')
            .height(32)
            .fontSize(12)
            .backgroundColor('#FFFFFF')
            .fontColor('#2A6399')
            .margin({ right: 8 })
            .onClick(() => {
              this.pageStack.pushPath({ name: 'sessions' });
            })

          Button('自建云')
            .height(32)
            .fontSize(12)
            .backgroundColor('#FFFFFF')
            .fontColor('#2A6399')
            .margin({ right: 8 })
            .onClick(() => {
              this.syncFromOwnCloud();
            })

          Button('统计')
            .height(32)
            .fontSize(12)
            .backgroundColor('#FFFFFF')
            .fontColor('#2A6399')
            .margin({ right: 8 })
            .onClick(() => {
              this.pageStack.pushPath({ name: 'stats' });
            })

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
        }))
        .width('100%')
        .margin({ bottom: 8 })

        // 第 5 课：搜索框
        Search({ value: this.keyword, placeholder: '搜索任务名或描述' })
          .height(36)
          .placeholderColor('#9CA3AF')
          .backgroundColor('#FFFFFF')
          .onChange((v: string) => {
            this.keyword = v;
          })
          .margin({ bottom: 10 })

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

        if (this.visible().length === 0) {
          Text('没有匹配“' + this.keyword + '”的任务')
            .fontSize(13)
            .fontColor('#9CA3AF')
            .width('100%')
            .padding(24)
            .textAlign(TextAlign.Center)
        } else {
          __ui(List({ space: 10 }), (() => {
            ForEach(this.visible(), (it: StudyItem) => {
              __ui(ListItem(), (() => {
                __ui(Row(), (() => {
                  __ui(Column({ space: 4 }), (() => {
                    Text(it.title)
                      .fontSize(15)
                      .fontWeight(FontWeight.Medium)
                      .width('100%')
                    Text(it.chapter + ' · ' + it.minutes + ' 分钟')
                      .fontSize(12)
                      .fontColor('#6B7280')
                      .width('100%')
                  }))
                  .alignItems(HorizontalAlign.Start)
                  .layoutWeight(1)

                  Text(this.doneIds.includes(it.id) ? '已打卡' : '›')
                    .fontSize(this.doneIds.includes(it.id) ? 12 : 22)
                    .fontColor(this.doneIds.includes(it.id) ? '#52C41A' : '#9CA3AF')
                }))
                .width('100%')
                .padding(14)
                .backgroundColor(Color.White)
                .borderRadius(12)
                .onClick(() => {
                  this.pageStack.pushPath({
                    name: 'detail',
                    param: it,
                    onPop: () => {
                      this.refreshDone();
                    }
                  });
                })
              }))
            }, (it: StudyItem) => it.id.toString())
          }))
          .width('100%')
          .layoutWeight(1)
        }
      }))
      .width('100%')
      .height('100%')
      .padding(16)
      .alignItems(HorizontalAlign.Start)
    }))
    .navDestination(this.PageMap)
    .title('学习打卡')
    .titleMode(NavigationTitleMode.Mini)
    .mode(NavigationMode.Stack)
    .backgroundColor('#F4F3EE')
    .width('100%')
    .height('100%')
  }
}
