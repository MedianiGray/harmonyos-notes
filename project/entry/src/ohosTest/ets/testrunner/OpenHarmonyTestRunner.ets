import { abilityDelegatorRegistry, AbilityDelegator } from '@kit.TestKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { Hypium } from '@ohos/hypium';
import { testsuite } from '../test/List.test';

export default class OpenHarmonyTestRunner {
  onPrepare(): void {
    hilog.info(0x0000, 'testRunner', 'onPrepare');
  }

  onRun(): void {
    const abilityDelegator: AbilityDelegator = abilityDelegatorRegistry.getAbilityDelegator();
    const abilityStage = abilityDelegatorRegistry.getArguments();
    hilog.info(0x0000, 'testRunner', 'onRun, bundle=%{public}s', abilityStage.parameters);
    Hypium.hypiumTest(abilityDelegator, abilityStage, testsuite);
  }
}
