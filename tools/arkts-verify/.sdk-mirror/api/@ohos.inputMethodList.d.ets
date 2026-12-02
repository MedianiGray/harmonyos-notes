/*
 * Copyright (c) 2023 Huawei Device Co., Ltd.
 * Licensed under the Apache License, Version 2.0 (the "License");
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
  * The **inputMethodList** module is oriented to system applications and input method applications. It provides APIs
  * for implementing an input method list. This list displays the default input method subtypes and third-party input
  * methods. Users can use this list to switch from the default input method to another input method.
  *
  * > **NOTE**
  * >
  * > This component is supported since API version 11. Updates will be marked with a superscript to indicate their
  * > earliest API version.
  *
  * @file
  * @kit IMEKit
  */
/**
 * Define pattern options of keyboard.
 *
 * @syscap SystemCapability.MiscServices.InputMethodFramework
 * @since 11
 */
export interface PatternOptions {
    /**
     * Optional. Default selected pattern.
     *
     * @syscap SystemCapability.MiscServices.InputMethodFramework
     * @since 11
     */
    defaultSelected?: number;
    /**
     * Mandatory. Resource of the pattern option.
     *
     * @syscap SystemCapability.MiscServices.InputMethodFramework
     * @since 11
     */
    patterns: Array<Pattern>;
    /**
     * Mandatory. Callback invoked when the pattern option changes.
     *
     * @syscap SystemCapability.MiscServices.InputMethodFramework
     * @since 11
     */
    action: (index: number) => void;
}
/**
 * Define pattern of keyboard. The caller must be the current inputmethod.
 *
 * @syscap SystemCapability.MiscServices.InputMethodFramework
 * @since 11
 */
export interface Pattern {
    /**
     * Mandatory. Default icon.
     *
     * @syscap SystemCapability.MiscServices.InputMethodFramework
     * @since 11
     */
    icon: Resource;
    /**
     * Mandatory. Icon for the selected option.
     *
     * @syscap SystemCapability.MiscServices.InputMethodFramework
     * @since 11
     */
    selectedIcon: Resource;
}
/**
 * InputMethodListDialog({controller: CustomDialogController, patternOptions?: PatternOptions})
 * Implements a dialog box showing the input method list.
 *
 * @syscap SystemCapability.MiscServices.InputMethodFramework
 * @since 11
 */
@CustomDialog
export declare struct InputMethodListDialog {
    /**
     * Sets the controller.
     *
     * @syscap SystemCapability.MiscServices.InputMethodFramework
     * @since 11
     */
    controller: CustomDialogController;
    /**
     * Sets the pattern options. This parameter can be left blank when it is not default input method.
     *
     * @syscap SystemCapability.MiscServices.InputMethodFramework
     * @since 11
     */
    patternOptions?: PatternOptions;
}
