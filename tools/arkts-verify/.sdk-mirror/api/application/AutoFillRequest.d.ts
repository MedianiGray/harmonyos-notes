/*
 * Copyright (c) 2023-2026 Huawei Device Co., Ltd.
 * Licensed under the Apache License, Version 2.0 (the "License"),
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * The module provides page data and callbacks when a callback is triggered for the AutoFillExtensionAbility.
 *
 * @file
 * @kit AbilityKit
 */
import type { AutoFillType } from './AutoFillType';
import type ViewData from './ViewData';
import type { AutoFillTriggerType } from './AutoFillTriggerType';
/**
 * Defines the information about an auto-fill request.
 *
 * @syscap SystemCapability.Ability.AbilityRuntime.AbilityCore
 * @stagemodelonly
 * @atomicservice
 * @since 26.0.0
 */
export interface FillRequest {
    /**
     * Type of the element to be automatically filled in.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.AbilityCore
     * @stagemodelonly
     * @atomicservice
     * @since 26.0.0
     */
    type: AutoFillType;
    /**
     * Page data.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.AbilityCore
     * @stagemodelonly
     * @atomicservice
     * @since 26.0.0
     */
    viewData: ViewData;
    /**
     * Trigger type for the autofill service.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.AbilityCore
     * @stagemodelonly
     * @atomicservice
     * @since 26.0.0
     */
    triggerType?: AutoFillTriggerType;
}
/**
 * Defines the information about an auto-saving request.
 *
 * @syscap SystemCapability.Ability.AbilityRuntime.AbilityCore
 * @stagemodelonly
 * @atomicservice
 * @since 26.0.0
 */
export interface SaveRequest {
    /**
     * Page data.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.AbilityCore
     * @stagemodelonly
     * @atomicservice
     * @since 26.0.0
     */
    viewData: ViewData;
}
/**
 * Fill fail result.
 *
 * @syscap SystemCapability.Ability.AbilityRuntime.AbilityCore
 * @stagemodelonly
 * @atomicservice
 * @since 26.0.0
 */
export interface FillFailureResult {
    /**
     * errcode.
     * The value should be an integer.
     *
     * @syscap SystemCapability.Ability.AbilityRuntime.AbilityCore
     * @stagemodelonly
     * @atomicservice
     * @since 26.0.0
     */
    errCode: number;
}
