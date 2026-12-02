/*
 * Copyright (c) 2021 Huawei Device Co., Ltd.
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
 * > **NOTE**
 * >
 * > This API has been supported since API version 7 and deprecated since API version 9. You are advised to use
 * > [bundleManager-ShortcutInfo]{@link shortcutInfo:ShortcutInfo} instead.
 *
 * @syscap SystemCapability.BundleManager.BundleFramework
 * @since 7
 * @deprecated since 9
 * @useinstead shortcutInfo:ShortcutInfo
 */
export interface ShortcutInfo {
    /**
     * ID of the application to which the shortcut belongs.
     *
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#id
     */
    readonly id: string;
    /**
     * Name of the bundle that contains the shortcut.
     *
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#bundleName
     */
    readonly bundleName: string;
    /**
     * Local ability information of the shortcut.
     *
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#hostAbility
     */
    readonly hostAbility: string;
    /**
     * Icon of the shortcut.
     *
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#icon
     */
    readonly icon: string;
    /**
     * Icon ID of the shortcut.
     *
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 8
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#iconId
     */
    readonly iconId: number;
    /**
     * Name of the shortcut.
     *
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#label
     */
    readonly label: string;
    /**
     * Name ID of the shortcut.
     *
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 8
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#labelId
     */
    readonly labelId: number;
    /**
     * Message displayed when the shortcut is disabled.
     *
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     */
    readonly disableMessage: string;
    /**
     * Want list for the shortcut.
     *
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#wants
     */
    readonly wants: Array<ShortcutWant>;
    /**
     * Whether the shortcut is static. **true** if static, **false** otherwise.
     *
     * @default false
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#sourceType
     */
    readonly isStatic?: boolean;
    /**
     * Whether the shortcut is static. **true** if static, **false** otherwise.
     *
     * @default false
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#sourceType
     */
    readonly isHomeShortcut?: boolean;
    /**
     * Whether the shortcut is enabled. **true** if enabled, **false** otherwise.
     *
     * @default false
     * @syscap SystemCapability.BundleManager.BundleFramework
     * @since 7
     * @deprecated since 9
     * @useinstead ohos.bundle.launcherBundleManager/launcherBundleManager.ShortcutInfo#visible
     */
    readonly isEnabled?: boolean;
}
