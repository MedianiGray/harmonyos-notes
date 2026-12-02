/*
 * Copyright (c) 2024-2024 Huawei Device Co., Ltd.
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
 * @file Defines 3D resource related interfaces
 * @kit ArkGraphics3D
 */
import { Vec2, Vec3, Vec4, Aabb, Quaternion } from './SceneTypes';
import { Callback } from '../@ohos.base';
/**
 * The enum of SceneResource type.
 *
 * @enum { number }
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export enum SceneResourceType {
    /**
     * The resource is an Unknown.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    UNKNOWN = 0,
    /**
     * The resource is a Node.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    NODE = 1,
    /**
     * The resource is an Environment.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    ENVIRONMENT = 2,
    /**
     * The resource is a Material.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    MATERIAL = 3,
    /**
     * The resource is a Mesh.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    MESH = 4,
    /**
     * The resource is an Animation.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    ANIMATION = 5,
    /**
     * The resource is a Shader.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    SHADER = 6,
    /**
     * The resource is an Image.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    IMAGE = 7,
    /**
     * The resource is a mesh resource
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 18
     */
    MESH_RESOURCE = 8,
    /**
     * The resource is an Effect.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 21
     */
    EFFECT = 9
}
/**
 * Define scene resource extended by other 3d resource.
 *
 * @interface SceneResource
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export interface SceneResource {
    /**
     * Scene resource name.
     *
     * @type { string }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    name: string;
    /**
     * Scene resource type.
     *
     * @type { SceneResourceType }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly resourceType: SceneResourceType;
    /**
     * Scene resource uri.
     *
     * @type { ?ResourceStr }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly uri?: ResourceStr;
    /**
     * Release scene resource.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    destroy(): void;
}
/**
 * Shader resource, which inherits from [SceneResource]{@link SceneResource}.
 *
 * @extends SceneResource
 * @interface Shader
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export interface Shader extends SceneResource {
    /**
     * Inputs of the shader.
     *
     * @type { Record<string, number | Vec2 | Vec3 | Vec4 | Image> }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly inputs: Record<string, number | Vec2 | Vec3 | Vec4 | Image>;
    /**
     * Sets the inputs for the shader. This API delivers better performance than directly setting the inputs property.
     *
     * @param { Record<string, number | Vec2 | Vec3 | Vec4 | Image> } inputs - A mapping of strings to values for setting shader inputs.
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @stagemodelonly
     * @since 23
     */
    setShaderInputs(inputs: Record<string, number | Vec2 | Vec3 | Vec4 | Image>): void;
}
/**
 * Enumerates the material types in a scene. The material type defines how materials in a scene are rendered.
 *
 * @enum { number }
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export enum MaterialType {
    /**
     * Shader-defined.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    SHADER = 1,
    /**
     * Metallic-Roughness model based on Physically Based Rendering (PBR), simulating realistic material lighting effects
     * through metallicity and roughness parameters.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    METALLIC_ROUGHNESS = 2,
    /**
     * Material that is not affected by lighting.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 23
     */
    UNLIT = 3,
    /**
     * Occlusion material: occludes other objects in the scene but does not occlude the environment.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 23
     */
    OCCLUSION = 4
}
/**
 * Enumerates the culling modes of PBR materials. You can improve rendering performance and visual quality by determining
 * whether the front or back faces of objects are culled.
 *
 * @enum { number }
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 20
 */
export enum CullMode {
    /**
     * Culling is disabled.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    NONE = 0,
    /**
     * Culls the front faces of geometric objects.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    FRONT = 1,
    /**
     * Culls the back faces of geometric objects.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    BACK = 2
}
/**
 * The enum of polygon mode.
 *
 * @enum { number }
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 23
 */
export enum PolygonMode {
    /**
     * Render the whole polygon
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 23
     */
    FILL = 0,
    /**
     * Render only edges(wireframe) of the polygon
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 23
     */
    LINE = 1,
    /**
     * Render only vertices of the polygon
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 23
     */
    POINT = 2
}
/**
 * Controls the transparency of materials.
 *
 * @interface Blend
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 20
 */
export interface Blend {
    /**
     * Whether the transparency of the material is enabled. true if enabled, false otherwise.
     *
     * @type { boolean }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    enabled: boolean;
}
/**
 * Describes the order in which materials are rendered, controlling the sequence of drawing in the rendering pipeline.
 *
 * @interface RenderSort
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 20
 */
export interface RenderSort {
    /**
     * Rendering layer ID. A smaller value indicates an earlier rendering order.
     * The value range is [0, 63]. The default layer ID is 32.
     *
     * @type { ?number }
     * @default 32 Default render sort layer id.
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    renderSortLayer?: number;
    /**
     * Rendering order of different objects within the same rendering layer. A smaller value indicates an earlier rendering order.
     * The value range is [0, 255]. The default value is 0.
     *
     * @type { ?number }
     * @default 0 Default render sort layer order.
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    renderSortLayerOrder?: number;
}
/**
 * Material resource, which inherits from [SceneResource]{@link SceneResource}.
 *
 * @extends SceneResource
 * @interface Material
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export interface Material extends SceneResource {
    /**
     * Material type.
     *
     * @type { MaterialType }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly materialType: MaterialType;
    /**
     * Whether the material receives shadows. true if the material receives shadows, false otherwise.
     * The default is false.
     *
     * @type { ?boolean }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    shadowReceiver?: boolean;
    /**
     * Culling mode of the material, which can be used to determine whether to cull front or back faces.
     * The default value is BACK.
     *
     * @type { ?CullMode }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    cullMode?: CullMode;
    /**
     * Whether the material is transparent.
     * The default value is false.
     *
     * @type { ?Blend }
     * @default undefined, which means that blending is disabled.
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    blend?: Blend;
    /**
     * Threshold of the alpha channel. If the alpha of a pixel is greater than or equal to this threshold, the pixel is rendered;
     * otherwise, the pixel is not rendered. Setting a value less than 1 enables this mode. The value range is [0, 1].
     * The default value is 1.
     *
     * @type { ?number }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    alphaCutoff?: number;
    /**
     * Rendering order, which determines the rendering sequence of materials in the rendering pipeline.
     * The default layer ID is 32, and the default order within the layer is 0.
     *
     * @type { ?RenderSort }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    renderSort?: RenderSort;
    /**
     * Polygon drawing mode of the model.
     * The default value is FILL.
     *
     * @type { ?PolygonMode}
     * @default PolygonMode.FILL
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 23
     */
    polygonMode?: PolygonMode;
}
/**
 * Defines the textures, property factors, and texture samplers used by a material.
 *
 * @interface MaterialProperty
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 20
 */
export interface MaterialProperty {
    /**
     * Texture map based on PBR properties to convey the texture information of the material.
     *
     * @type { Image | null }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    image: Image | null;
    /**
     * PBR property factor, with different meanings for different properties.
     *
     * @type { Vec4 }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    factor: Vec4;
    /**
     * Texture sampler, with the default value set to LINEAR for magnification, minification, and mipmaps,
     * and to REPEAT for U, V, and W directions.
     *
     * @type { ?Sampler }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    sampler?: Sampler;
}
/**
 * Material resource for creating realistic appearances, using the Metallic-Roughness model based on PBR.
 * It simulates the surface lighting and reflection effects of different materials like metal and plastic
 * by adjusting metallicity and roughness parameters. It inherits from [Material]{@link Material}.
 *
 * @extends Material
 * @interface MetallicRoughnessMaterial
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 20
 */
export interface MetallicRoughnessMaterial extends Material {
    /**
     * Base color map, which is used to represent the material's color in the absence of lighting.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    baseColor: MaterialProperty;
    /**
     * Normal map, which is used to represent the surface structure details of an object to enhance lighting realism
     * without altering the geometric structure.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    normal: MaterialProperty;
    /**
     * Metal material parameters.
     * Roughness: strength of reflection caused by the fine surface structure details of the material.
     * Metallic: metallic properties of the material.
     * Reflectance: reflectivity of the material.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    material: MaterialProperty;
    /**
     * Ambient occlusion map, which is used to simulate the occlusion of ambient light in recesses or detailed parts of an object
     * to enhance local shadows and improve detail realism.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    ambientOcclusion: MaterialProperty;
    /**
     * Emissive color, which is the color of the material as a light source.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    emissive: MaterialProperty;
    /**
     * Clear coat, similar to car paint, carbon fiber, or a wet surface,
     * which requires an additional transparent layer with reflective properties.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    clearCoat: MaterialProperty;
    /**
     * Roughness of the clear coat.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    clearCoatRoughness: MaterialProperty;
    /**
     * Normal map of the clear coat.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    clearCoatNormal: MaterialProperty;
    /**
     * Gentle, widespread shine of microfiber materials, ideal for representing fabrics and textiles.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    sheen: MaterialProperty;
    /**
     * Specular reflection of non-metallic materials, showing the intensity of traditional mirror-like reflections.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    specular: MaterialProperty;
}
/**
 * Unlit material resource
 *
 * @extends Material
 * @interface UnlitMaterial
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 23
 */
export interface UnlitMaterial extends Material {
    /**
     * Base color factor of unlit material.
     * Value of factor.xyzw defines rgba color.
     *
     * @type { MaterialProperty }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 23
     */
    baseColor: MaterialProperty;
}
/**
 * Shader material resource.
 *
 * @extends Material
 * @interface ShaderMaterial
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export interface ShaderMaterial extends Material {
    /**
     * Color shader of material.
     *
     * @type { ?Shader }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    colorShader?: Shader;
}
/**
 * Occlusion material resource
 *
 * @extends Material
 * @interface OcclusionMaterial
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 23
 */
export interface OcclusionMaterial extends Material {
}
/**
 * Enumerates the filtering modes of a sampler.
 * The filtering mode determines the interpolation method used when sampling textures,
 * controlling how final pixel colors are calculated during texture scaling or deformation.
 *
 * @enum { number }
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 20
 */
export enum SamplerFilter {
    /**
     * Uses nearest-neighbor interpolation, which is fast but can result in jagged edges.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    NEAREST = 0,
    /**
     * Uses linear interpolation, providing a smoother appearance but with a slight performance cost.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    LINEAR = 1
}
/**
 * Enumerates the sampler addressing modes, which are used to control how texture coordinates are handled
 * when they go beyond the [0, 1] range.
 *
 * @enum { number }
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 20
 */
export enum SamplerAddressMode {
    /**
     * The texture repeats when the coordinates exceed the range.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    REPEAT = 0,
    /**
     * The texture mirrors and repeats when the coordinates exceed the range.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    MIRRORED_REPEAT = 1,
    /**
     * The edge pixels of the texture are stretched when the coordinates exceed the range.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    CLAMP_TO_EDGE = 2
}
/**
 * Describes the sampling modes used during texture sampling.
 *
 * @interface { Sampler }
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 20
 */
export interface Sampler {
    /**
     * Sampling mode when the texture is enlarged. The default value is LINEAR.
     *
     * @type { ?SamplerFilter }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    magFilter?: SamplerFilter;
    /**
     * Sampling mode when the texture is reduced. The default value is LINEAR.
     *
     * @type { ?SamplerFilter }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    minFilter?: SamplerFilter;
    /**
     * Sampling modes between different texture resolutions. The default value is LINEAR.
     *
     * @type { ?SamplerFilter }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    mipMapMode?: SamplerFilter;
    /**
     * Sampling mode of the texture in the U (horizontal) direction. The default value is REPEAT.
     *
     * @type { ?SamplerAddressMode }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    addressModeU?: SamplerAddressMode;
    /**
     * Sampling mode of the texture in the V (vertical) direction. The default value is REPEAT.
     *
     * @type { ?SamplerAddressMode }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    addressModeV?: SamplerAddressMode;
}
/**
 * Sub mesh resource.
 *
 * @interface SubMesh
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export interface SubMesh {
    /**
     * The name of the sub mesh.
     *
     * @type { string }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    name: string;
    /**
     * The material of the sub mesh.
     *
     * @type { Material }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    material: Material;
    /**
     * The axis aligned bounding box of the sub mesh.
     *
     * @type { Aabb }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly aabb: Aabb;
}
/**
 * Defines the deformation of 3D models by adjusting the weights of different deformation targets to create dynamic effects.
 *
 * @interface Morpher
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 20
 */
export interface Morpher {
    /**
     * Used to store the names and weights of deformation targets.
     * The weight value is usually within the range of [0.0, 1.0].
     *
     * @type { Record<string, number> }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    readonly targets: Record<string, number>;
}
/**
 * The mesh instance owned by the mesh node
 *
 * @extends SceneResource
 * @interface Mesh
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export interface Mesh extends SceneResource {
    /**
     * The sub meshes of the mesh.
     *
     * @type { SubMesh[] }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly subMeshes: SubMesh[];
    /**
     * The axis aligned bounding box of the mesh.
     *
     * @type { Aabb }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly aabb: Aabb;
    /**
     * The material override sub mesh's material.
     *
     * @type { ?Material }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    materialOverride?: Material;
}
/**
 * The mesh data description resource for the geometry node
 *
 *
 * @extends SceneResource
 * @interface MeshResource
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 18
 */
export interface MeshResource extends SceneResource {
}
/**
 * Animation resource, which inherits from [SceneResource]{@link SceneResource}.
 *
 * @extends SceneResource
 * @interface Animation
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export interface Animation extends SceneResource {
    /**
     * Whether the animation is enabled. true if enabled, false otherwise.
     *
     * @type { boolean }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    enabled: boolean;
    /**
     * Playback speed factor of the animation. The default value is 1.0, indicating that the animation is played at normal speed.
     * If the value is negative, the animation plays in reverse.
     *
     * @type { ?number }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 20
     */
    speed?: number;
    /**
     * Animation duration, in seconds. The value must be greater than or equal to 0.
     *
     * @type { number }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly duration: number;
    /**
     * Whether the animation is running. true if running, false otherwise.
     *
     * @type { boolean }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly running: boolean;
    /**
     * Playing progress of the animation. The value range is [0, 1].
     *
     * @type { number }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly progress: number;
    /**
     * Called when the animation playback is complete or the finish API is called.
     *
     * @param { Callback<void> } callback - Callback function. The return value is null.
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    onFinished(callback: Callback<void>): void;
    /**
     * Called when the animation starts to play. The start operation is triggered by calling start or restart.
     *
     * @param { Callback<void> } callback - Callback function. The return value is null.
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    onStarted(callback: Callback<void>): void;
    /**
     * Pauses the animation. The animation remains in the current playing progress.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    pause(): void;
    /**
     * Plays the animation from the beginning.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    restart(): void;
    /**
     * Plays the animation from the specified position.
     *
     * @param { number } position - Position from which the animation playback starts. The value range is [0, 1].
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    seek(position: number): void;
    /**
     * Plays the animation based on the current progress.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    start(): void;
    /**
     * Stops playing the animation and sets its progress to 0 (not started).
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    stop(): void;
    /**
     * Finishes the playing of the animation and sets its progress of 1 (finished).
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    finish(): void;
}
/**
 * The enum of environment background type.
 * @enum { number }
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export enum EnvironmentBackgroundType {
    /**
     * The background is none.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    BACKGROUND_NONE = 0,
    /**
     * The background is image.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    BACKGROUND_IMAGE = 1,
    /**
     * The background is cubemap.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    BACKGROUND_CUBEMAP = 2,
    /**
     * The background is equirectangular.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    BACKGROUND_EQUIRECTANGULAR = 3
}
/**
 * Environment resource, which inherits from [SceneResource]{@link SceneResource}.
 *
 * @extends SceneResource
 * @interface Environment
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export interface Environment extends SceneResource {
    /**
     * Environment background type.
     *
     * @type { EnvironmentBackgroundType }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    backgroundType: EnvironmentBackgroundType;
    /**
     * Indirect diffuse factor.
     *
     * @type { Vec4 }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    indirectDiffuseFactor: Vec4;
    /**
     * Indirect specular factor.
     *
     * @type { Vec4 }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    indirectSpecularFactor: Vec4;
    /**
     * Environment map factor.
     *
     * @type { Vec4 }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    environmentMapFactor: Vec4;
    /**
     * Environment image. The default value is undefined.
     *
     * @type { ?(Image | null) }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    environmentImage?: Image | null;
    /**
     * Radiance image. The default value is undefined.
     *
     * @type { ?(Image | null) }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    radianceImage?: Image | null;
    /**
     * Irradiance coefficients. The default value is undefined.
     *
     * @type { ?Vec3[] }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    irradianceCoefficients?: Vec3[];
    /**
     * Rotation of the ambient light. The default value is undefined. The parameter must be a normalized quaternion.
     *
     * @default Quaternion {x:0, y:0, z:0, w:1}
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @stagemodelonly
     * @since 23
     */
    environmentRotation?: Quaternion;
}
/**
 * Image resource.
 *
 * @extends SceneResource
 * @interface Image
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 12
 */
export interface Image extends SceneResource {
    /**
     * The width of the image, the unit is pixel.
     *
     * @type { number }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly width: number;
    /**
     * The height of the image, the unit is pixel.
     *
     * @type { number }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 12
     */
    readonly height: number;
}
/**
 * ImageStream resource.
 *
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @stagemodelonly
 * @since 26.0.0
 */
export interface ImageStream extends Image {
    /**
     * The surfaceId of the imageStream.
     *
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @stagemodelonly
     * @since 26.0.0
     */
    readonly surfaceId: string;
}
/**
 * Effect resource.
 *
 * @extends SceneResource
 * @interface Effect
 * @syscap SystemCapability.ArkUi.Graphics3D
 * @since 21
 */
export interface Effect extends SceneResource {
    /**
     * Controls whether the effect is enabled or not.
     *
     * @type { boolean }
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 21
     */
    enabled: boolean;
    /**
     * The id of the effect.
     * This is the id that was used to create the effect.
     *
     * @type { string }
     * @readonly
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @since 21
     */
    readonly effectId: string;
    /**
     * Get the value of a specific effect property.
     *
     * @param { string } propertyName - the name of specific property
     * @returns { Object | null | undefined } effect property value, return null if the "get" operation failed.
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @stagemodelonly
     * @since 23
     */
    getPropertyValue(propertyName: string): Object | null | undefined;
    /**
     * Set the value of a specific effect property
     *
     * @param { string } propertyName - the name of specific property
     * @param { Object | undefined } value - property value to be set
     * @returns { boolean } return false if the "set" operation is failed
     * @syscap SystemCapability.ArkUi.Graphics3D
     * @stagemodelonly
     * @since 23
     */
    setPropertyValue(propertyName: string, value: Object | undefined): boolean;
}
