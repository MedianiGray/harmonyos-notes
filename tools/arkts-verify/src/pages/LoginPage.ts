import { common } from '@kit.AbilityKit';
import { login, register, logout, changePassword, isLoggedIn, loggedUser, isRevoked, tr, hintOf, ErrorHint } from 'libcommon';

// 账号页：登录 / 注册 / 改密三态合一。包体里不再有任何硬编码密码

export class LoginPage {
  constructor(..._args: any[]) {}
  // ArkTS 组件基类自带的上下文入口，普通 class 里补一个同名桩
  getUIContext(): any { return null }
  stack: NavPathStack = new NavPathStack();
  mode: string = 'login';
  user: string = '';
  password: string = '';
  invite: string = '';
  tip: ResourceStr = '';
  hasTip: boolean = false;
  busy: boolean = false;
  who: string = '';
  logged: boolean = false;
  // 网络类错误才给重试按钮：密码错了重试只是让人重复犯错
  canRetry: boolean = false;

  aboutToAppear(): void {
    this.who = loggedUser();
    this.logged = isLoggedIn();
    const ctx: common.Context = this.getUIContext().getHostContext() as common.Context;
    if (isRevoked()) {
      this.tip = $r('app.string.login_tip_revoked');
      this.hasTip = true;
    }
  }

  async submit(): Promise<void> {
    this.busy = true;
    this.hasTip = false;
    this.canRetry = false;
    try {
      if (this.mode === 'register') {
        await register(this.user, this.password, this.invite);
        this.tip = $r('app.string.login_tip_registered');
        this.hasTip = true;
        this.mode = 'login';
      } else if (this.mode === 'change') {
        await changePassword(this.password, this.invite);
        this.tip = $r('app.string.login_tip_changed');
        this.hasTip = true;
        this.mode = 'login';
      } else {
        await login(this.user, this.password);
        this.logged = true;
        this.who = loggedUser();
        this.tip = $r('app.string.login_tip_ok');
        this.hasTip = true;
        this.stack.pop();
      }
    } catch (e) {
      const h: ErrorHint = hintOf(e as Error);
      this.tip = h.text;
      this.canRetry = h.retryable;
      this.hasTip = true;
    } finally {
      this.busy = false;
    }
  }

  async doLogout(): Promise<void> {
    await logout();
    this.logged = false;
    this.who = '';
    const ctx: common.Context = this.getUIContext().getHostContext() as common.Context;
    this.tip = $r('app.string.login_tip_logout');
    this.hasTip = true;
  }

  
  ModeChip(label: ResourceStr, value: string) {
    // 这三个 chip 挂的是 onClick，不是 Button：同样吃手指，所以同样要 44 的可点区
    Text(label)
      .fontSize(12)
      .height(44)
      .textAlign(TextAlign.Center)
      .fontColor(this.mode === value ? $r('app.color.text_on_brand') : $r('app.color.brand_text'))
      .backgroundColor(this.mode === value ? $r('app.color.brand') : $r('app.color.card_bg'))
      .borderRadius(14)
      .padding({ left: 12, right: 12 })
      .onClick(() => {
        this.mode = value;
        this.hasTip = false;
      })
  }

  build() {
    __ui(NavDestination(), (() => {
      __ui(Column({ space: 14 }), (() => {
        __ui(Row({ space: 8 }), (() => {
          this.ModeChip($r('app.string.login_tab_login'), 'login')
          this.ModeChip($r('app.string.login_tab_register'), 'register')
          this.ModeChip($r('app.string.login_tab_change'), 'change')
        }))
        .width('100%')

        if (this.logged) {
          __ui(Column({ space: 8 }), (() => {
            Text($r('app.string.login_current_who', this.who))
              .fontSize(14)
              .fontWeight(FontWeight.Medium)
              .width('100%')
            Text($r('app.string.login_memory_only'))
              .fontSize(12)
              .fontColor($r('app.color.text_muted'))
              .width('100%')
            Button($r('app.string.login_logout'))
              .height(44)
              .fontSize(12)
              .backgroundColor($r('app.color.danger_bg'))
              .fontColor($r('app.color.danger_text'))
              .onClick(() => {
                this.doLogout();
              })
          }))
          .width('100%')
          .alignItems(HorizontalAlign.Start)
          .padding(12)
          .backgroundColor($r('app.color.card_bg'))
          .borderRadius(10)
        }

        if (this.mode !== 'change') {
          TextInput({ placeholder: $r('app.string.login_ph_user'), text: this.user })
            .height(44)
            .fontSize(14)
            .backgroundColor($r('app.color.card_bg'))
            .borderRadius(8)
            .onChange((v: string) => {
              this.user = v;
            })
        }

        TextInput({ placeholder: this.mode === 'change' ? $r('app.string.login_ph_oldpass') : $r('app.string.login_ph_pass'), text: this.password })
          .type(InputType.Password)
          .height(44)
          .fontSize(14)
          .backgroundColor($r('app.color.card_bg'))
          .borderRadius(8)
          .onChange((v: string) => {
            this.password = v;
          })

        if (this.mode === 'register') {
          TextInput({ placeholder: $r('app.string.login_ph_invite'), text: this.invite })
            .height(44)
            .fontSize(14)
            .backgroundColor($r('app.color.card_bg'))
            .borderRadius(8)
            .onChange((v: string) => {
              this.invite = v;
            })
          Text($r('app.string.login_invite_hint'))
            .fontSize(11)
            .fontColor($r('app.color.text_muted'))
            .width('100%')
        }

        if (this.mode === 'change') {
          TextInput({ placeholder: $r('app.string.login_ph_newpass'), text: this.invite })
            .type(InputType.Password)
            .height(44)
            .fontSize(14)
            .backgroundColor($r('app.color.card_bg'))
            .borderRadius(8)
            .onChange((v: string) => {
              this.invite = v;
            })
          Text($r('app.string.login_change_hint'))
            .fontSize(11)
            .fontColor($r('app.color.text_muted'))
            .width('100%')
        }

        if (this.hasTip) {
          Text(this.tip)
            .fontSize(12)
            .fontColor($r('app.color.warn'))
            .width('100%')
        }

        if (this.canRetry) {
          Button($r('app.string.common_retry'))
            .height(44)
            .fontSize(12)
            .backgroundColor($r('app.color.card_bg'))
            .fontColor($r('app.color.brand_text'))
            .width('100%')
            .onClick(() => {
              this.submit();
            })
        }

        Button(this.busy
          ? $r('app.string.login_btn_busy')
          : (this.mode === 'register'
            ? $r('app.string.login_btn_register')
            : (this.mode === 'change' ? $r('app.string.login_btn_change') : $r('app.string.login_btn_login'))))
          .width('100%')
          .height(44)
          .fontSize(14)
          .backgroundColor($r('app.color.brand'))
          .enabled(!this.busy)
          .onClick(() => {
            this.submit();
          })

        Text($r('app.string.login_ca_hint'))
          .fontSize(11)
          .fontColor($r('app.color.text_faint'))
          .width('100%')
      }))
      .width('100%')
      .height('100%')
      .padding(16)
      .alignItems(HorizontalAlign.Start)
    }))
    .title($r('app.string.login_title'))
    .hideTitleBar(false)
    .backgroundColor($r('app.color.page_bg'))
    .width('100%')
    .height('100%')
  }
}
