/*
 * Copyright (c) 2021-2025 Huawei Device Co., Ltd.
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
 * The **AccessibilityExtensionContext** module, inherited from **ExtensionContext**, provides context for
 * **AccessibilityExtensionAbility**.
 *
 * You can use the APIs of this module to configure the concerned information, obtain root information, and inject
 * gestures.
 *
 * @file Provides accessibility extension context
 * @kit AccessibilityKit
 */
import type { AsyncCallback } from '../@ohos.base';
import ExtensionContext from './ExtensionContext';
import type accessibility from '../@ohos.accessibility';
import type { GesturePath } from '../@ohos.accessibility.GesturePath';
/**
 * The accessibility extension context. Used to configure, query information, and inject gestures.
 *
 * @syscap SystemCapability.BarrierFree.Accessibility.Core
 * @since 9
 */
declare class AccessibilityExtensionContext extends ExtensionContext {
    /**
     * Sets the concerned target bundle. This API uses an asynchronous callback to return the result.
     *
     * @param { Array<string> } targetNames - Bundle name of the concerned target application. The service receives
     *     accessibility events of the concerned application. By default, accessibility events of all applications are
     *     received. Pass in an empty array if there is no concerned application.
     * @param { AsyncCallback<void> } callback - Callback used to return the result. If the operation fails, **err** that
     *     contains data is returned.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    setTargetBundleName(targetNames: Array<string>, callback: AsyncCallback<void>): void;
    /**
     * Sets the concerned target bundle. This API uses a promise to return the result.
     *
     * @param { Array<string> } targetNames - Bundle name of the concerned target application. The service receives
     *     accessibility events of the concerned application. By default, accessibility events of all applications are
     *     received. Pass in an empty array if there is no concerned application.
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    setTargetBundleName(targetNames: Array<string>): Promise<void>;
    /**
     * Obtains the focus element. This API uses an asynchronous callback to return the result.
     *
     * @param { boolean } isAccessibilityFocus - Whether the obtained focus element is an accessibility focus. The value
     *     **True** means that the obtained focus element is an accessibility focus, and **False** means the opposite.
     * @param { AsyncCallback<AccessibilityElement> } callback - Callback used to return the current focus element.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    getFocusElement(isAccessibilityFocus: boolean, callback: AsyncCallback<AccessibilityElement>): void;
    /**
     * Obtains the focus element. This API uses a promise to return the result.
     *
     * @param { boolean } isAccessibilityFocus - Whether the obtained element is an accessibility focus. The value
     *     **true** indicates that the element is an accessibility focus, and **false** indicates the opposite.<br>Default
     *     value: **false**.
     * @returns { Promise<AccessibilityElement> } Promise used to return the current focus element.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    getFocusElement(isAccessibilityFocus?: boolean): Promise<AccessibilityElement>;
    /**
     * Obtains the focus element. This API uses an asynchronous callback to return the result.
     *
     * @param { AsyncCallback<AccessibilityElement> } callback - Callback used to return the current focus element.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    getFocusElement(callback: AsyncCallback<AccessibilityElement>): void;
    /**
     * Obtains the root element of a window. This API uses an asynchronous callback to return the result.
     *
     * @param { number } windowId - ID of the window whose root element is to be obtained. If this parameter is not specified
     *     , it indicates the current active window.
     * @param { AsyncCallback<AccessibilityElement> } callback - Callback used to return the root element.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    getWindowRootElement(windowId: number, callback: AsyncCallback<AccessibilityElement>): void;
    /**
     * Obtains the root element of a window. This API uses a promise to return the result.
     *
     * @param { number } windowId - ID of the window whose root element is to be obtained. If this parameter is not specified
     *     , it indicates the current active window.
     * @returns { Promise<AccessibilityElement> } Promise used to return the root element of the specified window.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    getWindowRootElement(windowId?: number): Promise<AccessibilityElement>;
    /**
     * Obtains the root element of a window. This API uses an asynchronous callback to return the result.
     *
     * @param { AsyncCallback<AccessibilityElement> } callback - Callback used to return the root element.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    getWindowRootElement(callback: AsyncCallback<AccessibilityElement>): void;
    /**
     * Obtains the list of windows on a display. This API uses an asynchronous callback to return the result.
     *
     * @param { number } displayId - ID of the display from which the window information is obtained. If this parameter is
     *     not specified, it indicates the default main display.
     * @param { AsyncCallback<Array<AccessibilityElement>> } callback - Callback used to return the window list.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    getWindows(displayId: number, callback: AsyncCallback<Array<AccessibilityElement>>): void;
    /**
     * Obtains the list of windows on a display. This API uses a promise to return the result.
     *
     * @param { number } displayId - ID of the display from which the window information is obtained. If this parameter is
     *     not specified, it indicates the default main display.
     * @returns { Promise<Array<AccessibilityElement>> } Promise used to return the window list.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    getWindows(displayId?: number): Promise<Array<AccessibilityElement>>;
    /**
     * Obtains the list of windows on a display. This API uses an asynchronous callback to return the result.
     *
     * @param { AsyncCallback<Array<AccessibilityElement>> } callback - Callback used to return the window list.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    getWindows(callback: AsyncCallback<Array<AccessibilityElement>>): void;
    /**
     * Injects a gesture. This API uses an asynchronous callback to return the result.
     *
     * @param { GesturePath } gesturePath - Path of the gesture to inject.
     * @param { AsyncCallback<void> } callback - Callback used to return the result.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 10
     * @useinstead AccessibilityExtensionContext.injectGestureSync
     */
    injectGesture(gesturePath: GesturePath, callback: AsyncCallback<void>): void;
    /**
     * Injects a gesture. This API uses a promise to return the result.
     *
     * @param { GesturePath } gesturePath - Path of the gesture to inject.
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 10
     * @useinstead AccessibilityExtensionContext.injectGestureSync
     */
    injectGesture(gesturePath: GesturePath): Promise<void>;
    /**
     * Injects a gesture.
     *
     * @param { GesturePath } gesturePath - Path of the gesture to inject.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300003 -  No accessibility permission to perform the operation.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 10
     * @deprecated since 12
     */
    injectGestureSync(gesturePath: GesturePath): void;
}
export default AccessibilityExtensionContext;
/**
 * Defines the **AccessibilityElement**. Before calling APIs of **AccessibilityElement**, you must call
 * [AccessibilityExtensionContext.getFocusElement()]{@link AccessibilityExtensionContext#getFocusElement(isAccessibilityFocus?: boolean)}
 * or
 * [AccessibilityExtensionContext.getWindowRootElement()]{@link AccessibilityExtensionContext#getWindowRootElement(windowId?: number)}
 * to obtain an **AccessibilityElement** instance.
 *
 * @syscap SystemCapability.BarrierFree.Accessibility.Core
 * @stagemodelonly
 * @since 9
 */
export declare interface AccessibilityElement {
    /**
     * Obtains all attribute names of this element. This API uses an asynchronous callback to return the result.
     *
     * @param { AsyncCallback<Array<T>> } callback - Callback used to return all attribute names of the element.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    attributeNames<T extends keyof ElementAttributeValues>(callback: AsyncCallback<Array<T>>): void;
    /**
     * Obtains all attribute names of this element. This API uses a promise to return the result.
     *
     * @returns { Promise<Array<T>> } Promise used to return all attribute names of the element.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    attributeNames<T extends keyof ElementAttributeValues>(): Promise<Array<T>>;
    /**
     * Obtains the attribute value based on an attribute name. This API uses an asynchronous callback to return the
     * result.
     *
     * @param { T } attributeName - Attribute name.
     * @param { AsyncCallback<ElementAttributeValues[T]> } callback - Callback used to return the attribute value.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300004 - This property does not exist.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    attributeValue<T extends keyof ElementAttributeValues>(attributeName: T, callback: AsyncCallback<ElementAttributeValues[T]>): void;
    /**
     * Obtains the attribute value based on an attribute name. This API uses a promise to return the result.
     *
     * @param { T } attributeName - Attribute name.
     * @returns { Promise<ElementAttributeValues[T]> } Promise used to return the attribute value.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300004 - This property does not exist.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    attributeValue<T extends keyof ElementAttributeValues>(attributeName: T): Promise<ElementAttributeValues[T]>;
    /**
     * Obtains the names of all actions supported by this element. This API uses an asynchronous callback to return the
     * result.
     *
     * @param { AsyncCallback<Array<string>> } callback - Callback used to return the names of all actions supported by
     *     the element.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    actionNames(callback: AsyncCallback<Array<string>>): void;
    /**
     * Obtains the names of all actions supported by this element. This API uses a promise to return the result.
     *
     * @returns { Promise<Array<string>> } Promise used to return the names of all actions supported by the element.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    actionNames(): Promise<Array<string>>;
    /**
     * Performs an action based on the specified action name. This API uses an asynchronous callback to return the result.
     *
     * @param { string } actionName - Action name. For details, see
     *     [Action]{@link ./../@ohos.accessibility:accessibility.Action}.
     * @param { object } parameters - Parameters required for performing the target action. Empty by default.
     * @param { AsyncCallback<void> } callback - Callback used to return the result.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300005 - This action is not supported.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    performAction(actionName: string, parameters: object, callback: AsyncCallback<void>): void;
    /**
     * Performs an action based on the specified action name. This API uses a promise to return the result.
     *
     * @param { string } actionName - Action name. For details, see
     *     [Action]{@link ./../@ohos.accessibility:accessibility.Action}.
     * @param { object } parameters - Parameters required for performing the target action. Empty by default.
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300005 - This action is not supported.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    performAction(actionName: string, parameters?: object): Promise<void>;
    /**
     * Performs an action based on the specified action name. This API uses an asynchronous callback to return the result.
     *
     * @param { string } actionName - Action name. For details, see
     *     [Action]{@link ./../@ohos.accessibility:accessibility.Action}.
     * @param { AsyncCallback<void> } callback - Callback used to return the result.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @throws { BusinessError } 9300005 - This action is not supported.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    performAction(actionName: string, callback: AsyncCallback<void>): void;
    /**
     * Finds an element based on the content type. This API uses an asynchronous callback to return the result.
     *
     * @param { 'content' } type - Type of element finding. The value is fixed at **'content'**.
     * @param { string } condition - Search criteria.
     * @param { AsyncCallback<Array<AccessibilityElement>> } callback - Callback used to return the result.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    findElement(type: 'content', condition: string, callback: AsyncCallback<Array<AccessibilityElement>>): void;
    /**
     * Finds an element based on the content type. This API uses a promise to return the result.
     *
     * @param { 'content' } type - Type of element finding. The value is fixed at **'content'**.
     * @param { string } condition - Search criteria.
     * @returns { Promise<Array<AccessibilityElement>> } Promise used to return the result.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    findElement(type: 'content', condition: string): Promise<Array<AccessibilityElement>>;
    /**
     * Finds an element based on the focus type. This API uses an asynchronous callback to return the result.
     *
     * @param { 'focusType' } type - Type of element finding. The value is fixed at **'focusType'**.
     * @param { FocusType } condition - Focus type.
     * @param { AsyncCallback<AccessibilityElement> } callback - Callback used to return the result.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    findElement(type: 'focusType', condition: FocusType, callback: AsyncCallback<AccessibilityElement>): void;
    /**
     * Finds an element based on the focus type. This API uses a promise to return the result.
     *
     * @param { 'focusType' } type - Type of element finding. The value is fixed at **'focusType'**.
     * @param { FocusType } condition - Focus type.
     * @returns { Promise<AccessibilityElement> } Promise used to return the result.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    findElement(type: 'focusType', condition: FocusType): Promise<AccessibilityElement>;
    /**
     * Finds an element based on the focus direction. This API uses an asynchronous callback to return the result.
     *
     * @param { 'focusDirection' } type - Type of element finding. The value is fixed at **'focusDirection'**.
     * @param { FocusDirection } condition - Direction of the next focus element.
     * @param { AsyncCallback<AccessibilityElement> } callback - Callback used to return the result.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    findElement(type: 'focusDirection', condition: FocusDirection, callback: AsyncCallback<AccessibilityElement>): void;
    /**
     * Finds an element based on the focus direction. This API uses a promise to return the result.
     *
     * @param { 'focusDirection' } type - Type of element finding. The value is fixed at **'focusDirection'**.
     * @param { FocusDirection } condition - Focus direction.
     * @returns { Promise<AccessibilityElement> } Promise used to return the result.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     1. Mandatory parameters are left unspecified;
     *     2. Incorrect parameter types;
     *     3. Parameter verification failed.
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     * @deprecated since 12
     */
    findElement(type: 'focusDirection', condition: FocusDirection): Promise<AccessibilityElement>;
}
/**
 * Provides attribute names and value types of a node element.
 *
 * @syscap SystemCapability.BarrierFree.Accessibility.Core
 * @stagemodelonly
 * @since 9
 */
export interface ElementAttributeValues {
    /**
     * Whether the element is focused for accessibility purposes. The value **true** indicates that the element is focused
     * , and **false** indicates the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    accessibilityFocused: boolean;
    /**
     * Bundle name.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    bundleName: string;
    /**
     * Whether the element is checkable. The value **true** indicates that the element is checkable, and **false**
     * indicates the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    checkable: boolean;
    /**
     * Whether the element is checked. The value **true** indicates that the element is checked, and **false** indicates
     * the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    checked: boolean;
    /**
     * All child elements.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    children: Array<AccessibilityElement>;
    /**
     * Whether the element is clickable. The value **true** indicates that the element is clickable, and **false**
     * indicates the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    clickable: boolean;
    /**
     * ID of the component to which the element belongs.
     *
     * Default value: **-1**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    componentId: number;
    /**
     * Type of the component to which the element belongs, for example, **Button** for the button component and **Image**
     * for the image component.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    componentType: string;
    /**
     * List of contents. Set this parameter based on site requirements. No special restrictions.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    contents: Array<string>;
    /**
     * Index of the current item.
     *
     * Default value: **0**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    currentIndex: number;
    /**
     * Description of the element. Set this parameter based on site requirements. No special restrictions.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    description: string;
    /**
     * Whether the element is editable. The value **true** indicates that the element is editable, and **false** indicates
     * the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    editable: boolean;
    /**
     * Index of the last list item displayed on the screen.
     *
     * Default value: **0**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    endIndex: number;
    /**
     * Error status.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    error: string;
    /**
     * Whether the element is focusable. The value **true** indicates that the element is focusable, and **false**
     * indicates the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    focusable: boolean;
    /**
     * Hint text.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    hintText: string;
    /**
     * Type of the input text.
     *
     * Default value: **0**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    inputType: number;
    /**
     * Alias of the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    inspectorKey: string;
    /**
     * Whether the element is active. The value **true** indicates that the element is active and **false** indicates the
     * opposite.
     *
     * Default value: **true**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    isActive: boolean;
    /**
     * Whether the element is enabled. The value **true** indicates that the element is enabled, and **false** indicates
     * the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    isEnable: boolean;
    /**
     * Whether the element is a hint. The value **true** indicates that the element is a hint, and **false** indicates the
     * opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    isHint: boolean;
    /**
     * Whether the element is focused. The value **true** indicates that the element is focused, and **false** indicates
     * the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    isFocused: boolean;
    /**
     * Whether the element is a password. The value **true** indicates that the element is a password, and **false**
     * indicates the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    isPassword: boolean;
    /**
     * Whether the element is visible. The value **true** indicates that the element is visible, and **false** indicates
     * the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    isVisible: boolean;
    /**
     * Total number of items.
     *
     * Default value: **0**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    itemCount: number;
    /**
     * Last content.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    lastContent: string;
    /**
     * Display layer of the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    layer: number;
    /**
     * Whether the element is long-clickable. The value **true** indicates that the element is long-clickable, and
     * **false** indicates the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    longClickable: boolean;
    /**
     * Page ID.
     *
     * Default value: **-1**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    pageId: number;
    /**
     * Parent element of the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    parent: AccessibilityElement;
    /**
     * Whether the element supports multiple lines of text. The value **true** indicates that the element supports
     * multiple lines of text, and **false** indicates the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    pluralLineSupported: boolean;
    /**
     * Area of the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    rect: Rect;
    /**
     * Resource name of the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    resourceName: string;
    /**
     * Root element of the window element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    rootElement: AccessibilityElement;
    /**
     * Display area of the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    screenRect: Rect;
    /**
     * Whether the element is scrollable. The value **true** indicates that the element is scrollable, and **false**
     * indicates the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    scrollable: boolean;
    /**
     * Whether the element is selected. The value **true** indicates that the element is selected, and **false** indicates
     * the opposite.
     *
     * Default value: **false**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    selected: boolean;
    /**
     * Index of the first list item on the screen.
     *
     * Default value: **0**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    startIndex: number;
    /**
     * Text of the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    text: string;
    /**
     * Maximum text length of the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    textLengthLimit: number;
    /**
     * Granularity of movement when the text is read.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    textMoveUnit: accessibility.TextMoveUnit;
    /**
     * Action that triggers the element event.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    triggerAction: accessibility.Action;
    /**
     * Window type of the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    type: WindowType;
    /**
     * Maximum value.
     *
     * Default value: **0**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    valueMax: number;
    /**
     * Minimum value.
     *
     * Default value: **0**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    valueMin: number;
    /**
     * Current value.
     *
     * Default value: **0**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    valueNow: number;
    /**
     * Window ID.
     *
     * Default value: **-1**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    windowId: number;
    /**
     * For scrollable components such as **List** and **Grid**, this attribute indicates the pixel offset of the content
     * area relative to the top coordinate of the component. The unit is pixel (px).
     *
     * Default value: **0**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 12
     */
    offset: number;
    /**
     * Accessibility text type of an element, which is configured by the **accessibilityTextHint** attribute of the
     * component.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 12
     */
    textType: string;
    /**
     * Accessibility text information of an element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 12
     */
    accessibilityText: string;
    /**
     * Touchable area of an element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 12
     */
    hotArea: Rect;
    /**
     * ID of the next component to be focused on. You can use **findElement('elementId')** to obtain the value of this
     * attribute set on the component from the **AccessibilityElementInfo** object.
     *
     * Default value: **-1**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 18
     */
    accessibilityNextFocusId?: number;
    /**
     * Custom component type. It corresponds to
     * [AccessibilityRoleType Enumeration Description]{@link ./../@internal/component/ets/common:AccessibilityRoleType} of
     * the element.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 18
     */
    customComponentType?: string;
    /**
     * Extended attributes, which are used to define the attributes of specific components, including:
     *
     * - **CheckboxGroupSelectedStatus**: selection status of the **CheckboxGroup** component. The options are as follows:
     *
     * **0**: selected
     *
     * **1**: partially selected
     *
     * **2**: not selected
     *
     * - **Row**: row where a focused item is located in **Grid**.
     * - **Column**: column where a focused item is located in **Grid**.
     * - **ListItemIndex**: row where a focused item is located in **List**.
     * - **SideBarContainerStates**: expansion state of the expandable components (such as **SideBarContainer** and
     * **Select**). The options are as follows:
     *
     * **0**: collapsed
     *
     * **1**: expanded
     *
     * - **ToggleType**: type of the **Toggle** component. The options are as follows:
     *
     * **0**: checkbox
     *
     * **1**: switch
     *
     * **2**: button
     *
     * - **BindSheet**: position of the **BindSheet** component on the screen. The options are as follows:
     *
     * **0**: high
     *
     * **1**: middle
     *
     * **2**: low
     *
     * - **hasRegisteredHover**: whether the component has registered the **onAccessibilityHover** event callback. The
     * value **1** indicates that the component has registered the event callback; otherwise, this field is not used.
     * - **direction**: layout direction of the **List** component. The value can be **vertical** or **horizontal**.
     * - **expandedState**: expanded state of list items in the **List** component. The value can be **expanded** or
     * **collapsed**.
     * - **componentTypeDescription**: detailed information about the component type.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 18
     */
    extraInfo?: string;
    /**
     * ID of the previous component to be focused on. You can use **findElement('elementId')** to obtain the value of this
     * attribute set on the component from the **AccessibilityElementInfo** object.
     *
     * Default value: **-1**.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 18
     */
    accessibilityPreviousFocusId?: number;
    /**
     * Whether an element is scrollable for accessibility. This attribute has a higher priority than **scrollable**.
     *
     * - **true** (default): the element is scrollable.
     * - **false**: the element is not scrollable.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 18
     */
    accessibilityScrollable?: boolean;
}
/**
 * Enumerates the focus directions.
 *
 * @unionmember { 'up' } Search for the next focusable item above the current item in focus.
 * @unionmember { 'down' } Search for the next focusable item below the current item in focus.
 * @unionmember { 'left' } Search for the next focusable item on the left of the current item in focus.
 * @unionmember { 'right' } Search for the next focusable item on the right of the current item in focus.
 * @unionmember { 'forward' } Search for the next focusable item before the current item in focus.
 * @unionmember { 'backward' } Search for the next focusable item after the current item in focus.
 * @syscap SystemCapability.BarrierFree.Accessibility.Core
 * @since 9
 */
export type FocusDirection = 'up' | 'down' | 'left' | 'right' | 'forward' | 'backward';
/**
 * Enumerates the focus types.
 *
 * @unionmember { 'accessibility' } Accessibility focus.
 * @unionmember { 'normal' } Normal focus.
 * @syscap SystemCapability.BarrierFree.Accessibility.Core
 * @since 9
 */
export type FocusType = 'accessibility' | 'normal';
/**
 * Enumerates the window types.
 *
 * @unionmember { 'application' } Application window.
 * @unionmember { 'system' } System window.
 * @syscap SystemCapability.BarrierFree.Accessibility.Core
 * @since 9
 */
export type WindowType = 'application' | 'system';
/**
 * Defines a rectangle.
 *
 * @syscap SystemCapability.BarrierFree.Accessibility.Core
 * @since 9
 */
export interface Rect {
    /**
     * Left boundary of the rectangle, in pixels.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    left: number;
    /**
     * Top boundary of the rectangle, in pixels.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    top: number;
    /**
     * Width of the rectangle, in pixels.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    width: number;
    /**
     * Height of the rectangle, in pixels.
     *
     * @syscap SystemCapability.BarrierFree.Accessibility.Core
     * @since 9
     */
    height: number;
}
