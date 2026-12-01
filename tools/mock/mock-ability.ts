// @kit.AbilityKit 的最小替身：Store.ets 只把 common.UIAbilityContext 当参数类型用，编译后即擦除。
// Want 只是卡片/自建云拉起时传的参数壳，测试里用空对象即可
export interface Want {
  bundleName?: string;
  abilityName?: string;
  parameters?: Record<string, Object>;
}

export namespace common {
  export type UIAbilityContext = object;
}
