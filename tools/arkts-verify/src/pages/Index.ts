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
import { mergeDoneIds, MergeResult, judgeCache, cacheAgeText, CacheState, CachedLessons, tr, trArgs } from 'libcommon';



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

  private ctx(): common.Context {
    return this.getUIContext().getHostContext() as common.Context;
  }
  // tip 存资源引用而不是已格式化的字符串：语言切换时重新 build 会重新解析，
  // 不会留下"用旧语言取好的串"这种中英混排
  tip: ResourceStr = '';
  hasTip: boolean = false;
  tipExtra: ResourceStr = '';
  hasExtra: boolean = false;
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
      this.tip = $r('app.string.idx_store_unavailable');
      this.hasTip = true;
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
    this.hasTip = false;
    this.hasExtra = false;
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
      this.tip = $r('app.string.idx_sync_ok', mapped.length);
      this.hasTip = true;
    } catch (e) {
      this.tip = $r('app.string.idx_sync_fail_keep_local');
      this.hasTip = true;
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
      this.tip = isRevoked()
        ? $r('app.string.idx_tip_revoked')
        : $r('app.string.idx_tip_no_login');
      this.hasTip = true;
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
        // 追加行单独存：Resource 之间不能相加
        this.tipExtra = $r('app.string.idx_merge_suffix', merged.keptLocalOnly);
        this.hasExtra = true;
      }
      this.tip = useAgc
        ? $r('app.string.idx_synced_agc', mapped.length, progress.done.length, progress.total)
        : $r('app.string.idx_synced_cloud', mapped.length, progress.done.length, progress.total);
      this.hasTip = true;
    } catch (e) {
      // 弱网/断网：先看本地课表缓存，能用就让用户继续干活，别给一片空白
      const cache: CachedLessons = await this.store.loadLessonsCache();
      const state: CacheState = judgeCache(cache.items.length, cache.savedAt, Date.now(), 7 * 24 * 3600 * 1000);
      if (state.usable) {
        this.items = cache.items;
        this.tip = $r('app.string.idx_offline_cache',
          cache.items.length, cacheAgeText(cache.savedAt, Date.now()));
        this.hasTip = true;
      } else {
        this.tip = $r('app.string.idx_err_cloud', (e as Error).message);
        this.hasTip = true;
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
            Text($r('app.string.idx_title'))
              .fontSize(22)
              .fontWeight(FontWeight.Bold)
              .width('100%')
            Text(trArgs(this.ctx(), $r('app.string.idx_done_of'), [this.doneIds.length, this.items.length]))
              .fontSize(12)
              .fontColor($r('app.color.text_muted'))
              .width('100%')
          }))
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

        }))
        .width('100%')
        .margin({ bottom: 8 })

        // 头部操作区：窄屏必须能横滑，否则六个按钮会挤出屏幕
        __ui(Scroll(), (() => {
          __ui(Row({ space: 8 }), (() => {
              Button(isLoggedIn() ? loggedUser() : tr(this.ctx(), $r('app.string.idx_btn_account')))
                .height(44)
                .fontSize(12)
                .backgroundColor($r('app.color.card_bg'))
                .fontColor($r('app.color.brand_text'))
                .onClick(() => {
                  this.pageStack.pushPath({ name: 'login' });
                })

              Button($r('app.string.idx_btn_reminder'))
                .height(44)
                .fontSize(12)
                .backgroundColor($r('app.color.card_bg'))
                .fontColor($r('app.color.brand_text'))
                .onClick(() => {
                  this.pageStack.pushPath({ name: 'reminder' });
                })

              Button($r('app.string.idx_btn_devices'))
                .height(44)
                .fontSize(12)
                .backgroundColor($r('app.color.card_bg'))
                .fontColor($r('app.color.brand_text'))
                .onClick(() => {
                  this.pageStack.pushPath({ name: 'sessions' });
                })

              Button($r('app.string.idx_btn_cloud'))
                .height(44)
                .fontSize(12)
                .backgroundColor($r('app.color.card_bg'))
                .fontColor($r('app.color.brand_text'))
                .onClick(() => {
                  this.syncFromOwnCloud();
                })

              Button($r('app.string.idx_btn_stats'))
                .height(44)
                .fontSize(12)
                .backgroundColor($r('app.color.card_bg'))
                .fontColor($r('app.color.brand_text'))
                .onClick(() => {
                  this.pageStack.pushPath({ name: 'stats' });
                })

              if (this.syncing) {
                LoadingProgress()
                  .width(24)
                  .height(24)
                  .color($r('app.color.accent'))
              } else {
                Button($r('app.string.idx_btn_sync'))
                  .height(44)
                  .fontSize(12)
                  .backgroundColor($r('app.color.brand_soft'))
                  .fontColor($r('app.color.brand_text'))
                  .onClick(() => {
                    this.syncFromCloud();
                  })
              }
          }))
        }))
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .width('100%')
        .margin({ bottom: 8 })

        // 第 5 课：搜索框
        Search({ value: this.keyword, placeholder: tr(this.ctx(), $r('app.string.idx_search_ph')) })
          .height(36)
          .placeholderColor($r('app.color.text_faint'))
          .backgroundColor($r('app.color.card_bg'))
          .onChange((v: string) => {
            this.keyword = v;
          })
          .margin({ bottom: 10 })

        if (this.hasTip) {
          Text(this.tip)
            .fontSize(12)
            .fontColor($r('app.color.text_muted'))
            .width('100%')
            .padding(8)
            .backgroundColor($r('app.color.card_bg'))
            .borderRadius(8)
            .margin({ bottom: 8 })
        }

        if (this.hasExtra) {
          Text(this.tipExtra)
            .fontSize(11)
            .fontColor($r('app.color.text_muted'))
            .width('100%')
            .padding({ left: 8, right: 8, bottom: 8 })
        }

        if (this.visible().length === 0) {
          Text(trArgs(this.ctx(), $r('app.string.idx_no_match'), [this.keyword]))
            .fontSize(13)
            .fontColor($r('app.color.text_faint'))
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
                    Text(trArgs(this.ctx(), $r('app.string.idx_item_meta'), [it.chapter, it.minutes]))
                      .fontSize(12)
                      .fontColor($r('app.color.text_muted'))
                      .width('100%')
                  }))
                  .alignItems(HorizontalAlign.Start)
                  .layoutWeight(1)

                  Text(this.doneIds.includes(it.id) ? tr(this.ctx(), $r('app.string.idx_done')) : '›')
                    .fontSize(this.doneIds.includes(it.id) ? 12 : 22)
                    .fontColor(this.doneIds.includes(it.id) ? $r('app.color.ok') : $r('app.color.text_faint'))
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
    .title($r('app.string.idx_page_title'))
    .titleMode(NavigationTitleMode.Mini)
    .mode(NavigationMode.Stack)
    .backgroundColor($r('app.color.page_bg'))
    .width('100%')
    .height('100%')
  }
}
