/*
 * Copyright (c) 2021-2023 Huawei Device Co., Ltd.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * The module defines the information required for triggering the WantAgent.
 *
 * @file
 * @kit AbilityKit
 */
import type abilityWantAgent from '../@ohos.app.ability.wantAgent';
import Want from '../@ohos.app.ability.Want';
import wantAgent from '../@ohos.wantAgent';
/**
 * Defines the information required for triggering a WantAgent object. The information can be used as an input parameter
 * in [getWantAgent](docroot://reference/apis-ability-kit/js-apis-app-ability-wantAgent.md#wantagentgetwantagent) to
 * obtain a specified WantAgent object.
 *
 * @syscap SystemCapability.Ability.AbilityRuntime.Core
 * @atomicservice [since 12]
 * @since 7
 */
export interface WantAgentInfo {
    /**
     * Array of all Want objects. Currently, only one Want is supported. The array is reserved for future capability
     * expansion. If multiple values are passed in, only the first member in the array is used.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.Core
     * @atomicservice [since 12]
     * @since 7
     */
    wants: Array<Want>;
    /**
     * Operation type.
     *
     * This attribute is supported since API version 7 and deprecated since API version 11. You are advised to use
     * actionType<sup>11+</sup> instead.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.Core
     * @atomicservice [since 12]
     * @since 7
     * @deprecated since 11
     * @useinstead WantAgentInfo.actionType
     */
    operationType?: wantAgent.OperationType;
    /**
     * Operation type.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.Core
     * @atomicservice [since 12]
     * @since 11
     */
    actionType?: abilityWantAgent.OperationType;
    /**
     * Custom request code, which is used to identify the operation to execute.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.Core
     * @atomicservice [since 12]
     * @since 7
     */
    requestCode: number;
    /**
     * Array of flags for using the WantAgent object.
     *
     * This attribute is supported since API version 7 and deprecated since API version 11. You are advised to use
     * actionFlags<sup>11+</sup> instead.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.Core
     * @atomicservice [since 12]
     * @since 7
     * @deprecated since 11
     * @useinstead WantAgentInfo.actionFlags
     */
    wantAgentFlags?: Array<wantAgent.WantAgentFlags>;
    /**
     * Array of flags for using the WantAgent object.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.Core
     * @atomicservice [since 12]
     * @since 11
     */
    actionFlags?: Array<abilityWantAgent.WantAgentFlags>;
    /**
     * Extra information.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.Core
     * @atomicservice [since 12]
     * @since 7
     */
    extraInfo?: {
        [key: string]: any;
    };
    /**
     * Extra information. You are advised to use this property to replace **extraInfo**. When this property is set,
     * **extraInfo** does not take effect.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.Core
     * @atomicservice [since 12]
     * @since 11
     */
    extraInfos?: Record<string, Object>;
}
