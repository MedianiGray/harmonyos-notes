/*
 * Copyright (c) 2022-2023 Huawei Device Co., Ltd.
 * Licensed under the Apache License, Version 2.0 (the "License"),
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
 * The **NotificationFlags** module describes the notification flags. An application can use **NotificationFlags**
 * to reduce the notification reminder types as needed.
 *
 * @file Some states and flags for notifications
 * @kit NotificationKit
 */
/**
 * Enumerates the notification flag states.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 11
 */
export enum NotificationFlagStatus {
    /**
     * Default flag when no flag is set. It has the same effect as **TYPE_OPEN**.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    TYPE_NONE = 0,
    /**
     * The notification flag is opened.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    TYPE_OPEN = 1,
    /**
     * The notification flag is closed.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    TYPE_CLOSE = 2
}
/**
 * Defines the notification flags.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 8
 */
export interface NotificationFlags {
    /**
     * Settings of sound for the notification. The default value is **TYPE_NONE**. This parameter becomes writable
     * starting from API version 23. Only TYPE_CLOSE takes effect.
     *
     * @readonly [since 8 - 22]
     * @syscap SystemCapability.Notification.Notification
     * @since 8
     */
    soundEnabled?: NotificationFlagStatus;
    /**
     * Settings of vibration for the notification. The default value is **TYPE_NONE**. This parameter becomes writable
     * starting from API version 23. Only TYPE_CLOSE takes effect.
     *
     * @readonly [since 8 - 22]
     * @syscap SystemCapability.Notification.Notification
     * @since 8
     */
    vibrationEnabled?: NotificationFlagStatus;
    /**
     * Settings of banner for the notification. The default value is **TYPE_NONE**. Only TYPE_CLOSE takes effect.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 23
     */
    bannerEnabled?: NotificationFlagStatus;
    /**
     * Settings of screen lock for the notification. The default value is **TYPE_NONE**. Only TYPE_CLOSE takes effect.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 23
     */
    lockScreenEnabled?: NotificationFlagStatus;
}
