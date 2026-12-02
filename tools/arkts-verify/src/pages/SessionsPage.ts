import { common } from '@kit.AbilityKit';
import { cloudSessions, cloudRevokeSession, deleteAccount, SessionInfo, tr, trArgs } from 'libcommon';

// 登录设备页：列出所有会话，标出本机，可逐个踢掉。踢自己等于登出

export class SessionsPage {
  constructor(..._args: any[]) {}
  // ArkTS 组件基类自带的上下文入口，普通 class 里补一个同名桩
  getUIContext(): any { return null }
  stack: NavPathStack = new NavPathStack();
  list: SessionInfo[] = [];
  tip: ResourceStr = '';
  hasTip: boolean = false;
  loading: boolean = false;
  // 注销两步走：先展开危险区，再输口令确认。不做一步到位的红色按钮
  showDelete: boolean = false;
  pw: string = '';
  deleting: boolean = false;

  private ctx(): common.Context {
    return this.getUIContext().getHostContext() as common.Context;
  }

  aboutToAppear(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    this.hasTip = false;
    try {
      this.list = await cloudSessions();
    } catch (e) {
      this.tip = $r('app.string.sess_err_load', (e as Error).message);
      this.hasTip = true;
    } finally {
      this.loading = false;
    }
  }

  async kick(item: SessionInfo): Promise<void> {
    try {
      const ok: boolean = await cloudRevokeSession(item.sid);
      this.tip = ok
        ? $r('app.string.sess_kicked', item.device)
        : $r('app.string.sess_kick_fail');
      this.hasTip = true;
      await this.load();
    } catch (e) {
      this.tip = $r('app.string.sess_err_kick', (e as Error).message);
      this.hasTip = true;
    }
  }

  async doDelete(): Promise<void> {
    if (this.pw.length < 8) {
      this.tip = $r('app.string.sess_need_pw');
      this.hasTip = true;
      return;
    }
    this.deleting = true;
    this.tip = '';
    try {
      const d = await deleteAccount(this.pw);
      this.tip = $r('app.string.sess_deleted', d.sessions, d.blobs);
      this.hasTip = true;
      this.showDelete = false;
      this.pw = '';
      this.list = [];
    } catch (e) {
      this.tip = $r('app.string.sess_err_delete', (e as Error).message);
      this.hasTip = true;
    } finally {
      this.deleting = false;
    }
  }

  // 最近活跃时间：只做到"分钟/小时前"，不引额外格式化库
  ago(ms: number): string {
    const diff: number = Date.now() - ms;
    if (diff < 60000) {
      return tr(this.ctx(), $r('app.string.sess_ago_now'));
    }
    if (diff < 3600000) {
      return trArgs(this.ctx(), $r('app.string.sess_ago_min'), [Math.floor(diff / 60000)]);
    }
    if (diff < 86400000) {
      return trArgs(this.ctx(), $r('app.string.sess_ago_hour'), [Math.floor(diff / 3600000)]);
    }
    return trArgs(this.ctx(), $r('app.string.sess_ago_day'), [Math.floor(diff / 86400000)]);
  }

  build() {
    __ui(NavDestination(), (() => {
      __ui(Column({ space: 14 }), (() => {
        __ui(Row(), (() => {
          Text(trArgs(this.ctx(), $r('app.string.sess_count'), [this.list.length]))
            .fontSize(13)
            .fontColor($r('app.color.text_muted'))
            .layoutWeight(1)
          Button($r('app.string.sess_refresh'))
            .height(44)
            .fontSize(12)
            .backgroundColor($r('app.color.card_bg'))
            .fontColor($r('app.color.brand_text'))
            .onClick(() => {
              this.load();
            })
        }))
        .width('100%')

        if (this.hasTip) {
          Text(this.tip)
            .fontSize(12)
            .fontColor($r('app.color.warn'))
            .width('100%')
        }

        if (this.loading) {
          LoadingProgress().width(28).height(28).color($r('app.color.accent'))
        }

        __ui(List({ space: 10 }), (() => {
          ForEach(this.list, (item: SessionInfo) => {
            __ui(ListItem(), (() => {
              __ui(Column({ space: 6 }), (() => {
                __ui(Row(), (() => {
                  Text(item.device)
                    .fontSize(15)
                    .fontWeight(FontWeight.Medium)
                    .layoutWeight(1)
                  if (item.current) {
                    Text($r('app.string.sess_this'))
                      .fontSize(11)
                      .fontColor($r('app.color.brand_text'))
                      .backgroundColor($r('app.color.brand_soft'))
                      .borderRadius(4)
                      .padding({ left: 6, right: 6, top: 2, bottom: 2 })
                  }
                }))
                .width('100%')

                Text(item.ip !== ''
                    ? trArgs(this.ctx(), $r('app.string.sess_active_with_ip'), [item.ip, this.ago(item.lastSeen)])
                    : trArgs(this.ctx(), $r('app.string.sess_active'), [this.ago(item.lastSeen)]))
                  .fontSize(12)
                  .fontColor($r('app.color.text_muted'))
                  .width('100%')

                __ui(Row(), (() => {
                  Button(item.current ? $r('app.string.sess_btn_out_here') : $r('app.string.sess_btn_kick'))
                    .height(44)
                    .fontSize(12)
                    .backgroundColor(item.current ? $r('app.color.danger_bg') : $r('app.color.track'))
                    .fontColor(item.current ? $r('app.color.danger_text') : $r('app.color.text_body'))
                    .onClick(() => {
                      this.kick(item);
                    })
                }))
                .width('100%')
                .justifyContent(FlexAlign.End)
              }))
              .width('100%')
              .alignItems(HorizontalAlign.Start)
              .padding(12)
              .backgroundColor($r('app.color.card_bg'))
              .borderRadius(10)
            }))
          }, (item: SessionInfo) => item.sid)
        }))
        .width('100%')
        .layoutWeight(1)
        .scrollBar(BarState.Off)

        if (this.list.length === 0 && !this.loading) {
          Text($r('app.string.sess_empty'))
            .fontSize(12)
            .fontColor($r('app.color.text_muted'))
            .width('100%')
        }

        Divider().color($r('app.color.divider')).width('100%')

        Text($r('app.string.sess_danger'))
          .fontSize(13)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.danger_text'))
          .width('100%')

        if (!this.showDelete) {
          Button($r('app.string.sess_btn_delete'))
            .height(44)
            .fontSize(13)
            .backgroundColor($r('app.color.danger_bg'))
            .fontColor($r('app.color.danger_text'))
            .onClick(() => {
              this.showDelete = true;
              this.hasTip = false;
            })
        } else {
          Text($r('app.string.sess_delete_warn'))
            .fontSize(12)
            .fontColor($r('app.color.danger_text'))
            .width('100%')
          TextInput({ placeholder: $r('app.string.sess_ph_pw'), text: this.pw })
            .type(InputType.Password)
            .height(40)
            .fontSize(13)
            .backgroundColor($r('app.color.card_bg'))
            .onChange((v: string) => {
              this.pw = v;
            })
          __ui(Row({ space: 10 }), (() => {
            Button($r('app.string.sess_btn_cancel'))
              .height(44)
              .fontSize(12)
              .backgroundColor($r('app.color.track'))
              .fontColor($r('app.color.text_body'))
              .onClick(() => {
                this.showDelete = false;
                this.pw = '';
              })
            Button(this.deleting ? $r('app.string.sess_btn_deleting') : $r('app.string.sess_btn_confirm'))
              .height(44)
              .fontSize(12)
              .enabled(!this.deleting)
              .backgroundColor($r('app.color.danger'))
              .fontColor($r('app.color.text_on_brand'))
              .onClick(() => {
                this.doDelete();
              })
          }))
          .width('100%')
          .justifyContent(FlexAlign.End)
        }
      }))
      .width('100%')
      .height('100%')
      .padding(16)
      .alignItems(HorizontalAlign.Start)
    }))
    .title($r('app.string.sess_title'))
    .hideTitleBar(false)
    .backgroundColor($r('app.color.page_bg'))
    .width('100%')
    .height('100%')
  }
}
