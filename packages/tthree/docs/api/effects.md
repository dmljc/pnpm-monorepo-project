[**tthree**](README.md)

---

# effects

## Classes

<a id="rain"></a>

### Rain

基础雨天气效果。

#### Remarks

使用 `Points + BufferGeometry` 实现的高性能粒子雨效果，
支持根据 [WeatherState.wind](#wind) 与风场联动，形成斜雨效果。

#### Example

**基础用法**

```ts
const rain = new Rain({ count: 10000, speed: 30 });

// 由 WeatherSystem 负责调用 init/start/update/dispose
weatherSystem.add(rain);
weatherSystem.play("rain");
```

#### Extends

- [`Weather`](#abstract-weather)

#### Properties

<a id="type"></a>

##### type

```ts
readonly type: string;
```

天气类型标识

###### Inherited from

[`Weather`](#abstract-weather).[`type`](#type-2)

#### Methods

<a id="init"></a>

##### init()

```ts
init(ctx): void;
```

初始化雨效果。

###### Parameters

###### ctx

[`WeatherContext`](#weathercontext)

天气上下文。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`init`](#init-2)

<a id="start"></a>

##### start()

```ts
start(): void;
```

启动雨效果。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`start`](#start-2)

<a id="stop"></a>

##### stop()

```ts
stop(): void;
```

停止雨效果。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`stop`](#stop-2)

<a id="update"></a>

##### update()

```ts
update(dt, _t): void;
```

每帧更新雨滴位置。

###### Parameters

###### dt

`number`

距离上一帧的时间间隔（秒）。

###### \_t

`number`

总运行时间（秒，暂未使用）。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`update`](#update-2)

<a id="dispose"></a>

##### dispose()

```ts
dispose(): void;
```

销毁雨效果并释放所有相关资源。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`dispose`](#dispose-2)

#### Accessors

<a id="active"></a>

##### active

###### Get Signature

```ts
get active(): boolean;
```

获取当前启用状态。

###### Returns

`boolean`

是否处于激活状态。

###### Inherited from

[`Weather`](#abstract-weather).[`active`](#active-2)

<a id="intensity"></a>

##### intensity

###### Get Signature

```ts
get intensity(): number;
```

获取当前强度值。

###### Remarks

取值范围为 `0 ~ 1`，具体含义由子类自行解释
（例如雨量、风速、闪电频率等）。

###### Returns

`number`

当前强度值。

###### Set Signature

```ts
set intensity(value): void;
```

设置强度值。

###### Remarks

子类可以重写 Weather.onIntensityChange 以实现强度变化时的
自定义映射逻辑（例如更新粒子数量、速度或音量）。

###### Parameters

###### value

`number`

强度值（`0 ~ 1`）。

###### Returns

`void`

###### Inherited from

[`Weather`](#abstract-weather).[`intensity`](#intensity-2)

#### Constructors

<a id="constructor"></a>

##### Constructor

```ts
new Rain(config?): Rain;
```

创建雨效果实例。

###### Parameters

###### config?

[`RainConfig`](#rainconfig) = `{}`

雨滴配置选项。

###### Returns

[`Rain`](#rain)

###### Overrides

[`Weather`](#abstract-weather).[`constructor`](#constructor-2)

---

<a id="snow"></a>

### Snow

雪天气效果。

#### Remarks

使用 `Points + 自定义 ShaderMaterial` 实现的高性能粒子雪效果，
支持根据 [WeatherState.wind](#wind) 与风场联动，形成飘雪效果。

### 特性

- **逼真纹理**：使用 Canvas 动态生成六角形树枝状雪花纹理
- **旋转动画**：每个雪花具有独立的旋转速度
- **大小变化**：粒子大小随机变化，增加层次感
- **景深淡出**：远处雪花逐渐淡出，增强空间感
- **风场联动**：雪花比雨滴更容易受风影响

#### Example

**基础用法**

```ts
const snow = new Snow({ count: 10000, speed: 3 });

// 由 WeatherSystem 负责调用 init/start/update/dispose
weatherSystem.add(snow);
weatherSystem.play("snow");
```

#### Extends

- [`Weather`](#abstract-weather)

#### Properties

<a id="type-1"></a>

##### type

```ts
readonly type: string;
```

天气类型标识

###### Inherited from

[`Weather`](#abstract-weather).[`type`](#type-2)

#### Methods

<a id="init-1"></a>

##### init()

```ts
init(ctx): void;
```

初始化雪效果。

###### Parameters

###### ctx

[`WeatherContext`](#weathercontext)

天气上下文。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`init`](#init-2)

<a id="start-1"></a>

##### start()

```ts
start(): void;
```

启动雪效果。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`start`](#start-2)

<a id="stop-1"></a>

##### stop()

```ts
stop(): void;
```

停止雪效果。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`stop`](#stop-2)

<a id="update-1"></a>

##### update()

```ts
update(dt, t): void;
```

每帧更新雪花位置。

###### Parameters

###### dt

`number`

距离上一帧的时间间隔（秒）。

###### t

`number`

总运行时间（秒）。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`update`](#update-2)

<a id="dispose-1"></a>

##### dispose()

```ts
dispose(): void;
```

销毁雪效果并释放所有相关资源。

###### Returns

`void`

###### Overrides

[`Weather`](#abstract-weather).[`dispose`](#dispose-2)

#### Accessors

<a id="active-1"></a>

##### active

###### Get Signature

```ts
get active(): boolean;
```

获取当前启用状态。

###### Returns

`boolean`

是否处于激活状态。

###### Inherited from

[`Weather`](#abstract-weather).[`active`](#active-2)

<a id="intensity-1"></a>

##### intensity

###### Get Signature

```ts
get intensity(): number;
```

获取当前强度值。

###### Remarks

取值范围为 `0 ~ 1`，具体含义由子类自行解释
（例如雨量、风速、闪电频率等）。

###### Returns

`number`

当前强度值。

###### Set Signature

```ts
set intensity(value): void;
```

设置强度值。

###### Remarks

子类可以重写 Weather.onIntensityChange 以实现强度变化时的
自定义映射逻辑（例如更新粒子数量、速度或音量）。

###### Parameters

###### value

`number`

强度值（`0 ~ 1`）。

###### Returns

`void`

###### Inherited from

[`Weather`](#abstract-weather).[`intensity`](#intensity-2)

#### Constructors

<a id="constructor-1"></a>

##### Constructor

```ts
new Snow(config?): Snow;
```

创建雪效果实例。

###### Parameters

###### config?

[`SnowConfig`](#snowconfig) = `{}`

雪花配置选项。

###### Returns

[`Snow`](#snow)

###### Overrides

[`Weather`](#abstract-weather).[`constructor`](#constructor-2)

---

<a id="abstract-weather"></a>

### `abstract` Weather

天气抽象基类。

#### Remarks

统一生命周期与强度控制，保证任意天气都能被 [WeatherSystem](#weathersystem) 或
组合天气容器调度。

### 生命周期

1. [init(ctx)](#init-2) 初始化资源
2. [start()](#start-2) 启动效果
3. [update(dt, t)](#update-2) 每帧更新（仅在激活状态下调用）
4. [stop()](#stop-2) 停止效果
5. [dispose()](#dispose-2) 彻底释放资源

#### Example

**基础自定义天气**

```ts
class CustomWeather extends Weather {
    public init(ctx: WeatherContext): void {
        this.ctx = ctx;
        // 初始化资源（几何体、材质、音频等）
    }

    public start(): void {
        this._active = true;
    }

    public update(dt: number, t: number): void {
        // 根据 dt / t 更新效果
    }

    public stop(): void {
        this._active = false;
    }

    public dispose(): void {
        // 释放资源
    }
}
```

#### Extended by

- [`Rain`](#rain)
- [`Snow`](#snow)

#### Properties

<a id="type-2"></a>

##### type

```ts
readonly type: string;
```

天气类型标识

#### Methods

<a id="init-2"></a>

##### init()

```ts
abstract init(ctx): void;
```

初始化资源。

###### Parameters

###### ctx

[`WeatherContext`](#weathercontext)

天气上下文。

###### Returns

`void`

###### Remarks

典型操作包括向场景中添加对象、创建材质和纹理、注册音频或后处理效果等。

<a id="start-2"></a>

##### start()

```ts
abstract start(): void;
```

启动天气效果。

###### Returns

`void`

###### Remarks

建议支持渐入效果，但不是强制要求。

<a id="stop-2"></a>

##### stop()

```ts
abstract stop(): void;
```

停止天气效果。

###### Returns

`void`

###### Remarks

建议支持渐出效果，但不是强制要求。

<a id="update-2"></a>

##### update()

```ts
abstract update(dt, t): void;
```

每帧更新。

###### Parameters

###### dt

`number`

距离上一帧的时间间隔（秒）。

###### t

`number`

自系统启动以来的总运行时间（秒）。

###### Returns

`void`

###### Remarks

仅在 `active === true` 时由 [WeatherSystem.update](#update-3) 调用。

<a id="dispose-2"></a>

##### dispose()

```ts
abstract dispose(): void;
```

彻底释放资源。

###### Returns

`void`

###### Remarks

典型操作包括：

- 从场景中移除对象；
- 调用 `dispose()` 释放几何体和材质；
- 解绑事件或定时器等。

#### Accessors

<a id="active-2"></a>

##### active

###### Get Signature

```ts
get active(): boolean;
```

获取当前启用状态。

###### Returns

`boolean`

是否处于激活状态。

<a id="intensity-2"></a>

##### intensity

###### Get Signature

```ts
get intensity(): number;
```

获取当前强度值。

###### Remarks

取值范围为 `0 ~ 1`，具体含义由子类自行解释
（例如雨量、风速、闪电频率等）。

###### Returns

`number`

当前强度值。

###### Set Signature

```ts
set intensity(value): void;
```

设置强度值。

###### Remarks

子类可以重写 Weather.onIntensityChange 以实现强度变化时的
自定义映射逻辑（例如更新粒子数量、速度或音量）。

###### Parameters

###### value

`number`

强度值（`0 ~ 1`）。

###### Returns

`void`

#### Constructors

<a id="constructor-2"></a>

##### Constructor

```ts
new Weather(type): Weather;
```

创建 Weather 实例。

###### Parameters

###### type

`string`

天气类型标识（如 `"rain"`、`"snow"`、`"wind"` 等）。

###### Returns

[`Weather`](#abstract-weather)

---

<a id="weathersystem"></a>

### WeatherSystem

天气系统管理器。

#### Remarks

负责管理所有天气效果的添加、切换、每帧更新和统一销毁。

- [add(weather)](#add) 添加天气效果
- [play(typeOrWeather)](#play) 播放/激活天气
- [update(delta, elapsed)](#update-3) 每帧驱动已激活天气更新
- [dispose()](#dispose-3) 释放所有天气资源

#### Example

**基础用法**

```ts
const system = new WeatherSystem({
    scene: app.scene!,
    camera: app.camera!,
    renderer: app.renderer!,
});

const rain = new Rain({ count: 10000 });
system.add(rain);
system.play("rain");

app.addFrameUpdater((delta) => system.update(delta));
```

#### Methods

<a id="getcontext"></a>

##### getContext()

```ts
getContext(): WeatherContext;
```

获取天气上下文。

###### Returns

[`WeatherContext`](#weathercontext)

当前天气上下文。

<a id="getstate"></a>

##### getState()

```ts
getState(): WeatherState;
```

获取共享状态。

###### Returns

[`WeatherState`](#weatherstate)

当前共享状态。

<a id="updatestate"></a>

##### updateState()

```ts
updateState(updates): void;
```

更新共享状态。

###### Parameters

###### updates

`Partial`\<[`WeatherState`](#weatherstate)\>

要更新的状态字段。

###### Returns

`void`

<a id="setwind"></a>

##### setWind()

```ts
setWind(wind): void;
```

更新风场状态。

###### Parameters

###### wind

`Partial`\<[`WeatherState`](#weatherstate)\[`"wind"`\]\>

风场参数。

###### Returns

`void`

<a id="setstrategy"></a>

##### setStrategy()

```ts
setStrategy(strategy): void;
```

设置切换策略。

###### Parameters

###### strategy

[`WeatherSwitchStrategy`](#weatherswitchstrategy)

`"replace"` 替换当前天气，`"overlay"` 叠加天气。

###### Returns

`void`

<a id="add"></a>

##### add()

```ts
add(weather): this;
```

添加天气效果。

###### Parameters

###### weather

[`Weather`](#abstract-weather)

天气效果实例。

###### Returns

`this`

this - 支持链式调用。

###### Remarks

参考 Three.js 的 `scene.add()` API。

<a id="remove"></a>

##### remove()

```ts
remove(typeOrWeather): this;
```

移除天气效果。

###### Parameters

###### typeOrWeather

`string` \| [`Weather`](#abstract-weather)

天气类型标识或天气效果实例。

###### Returns

`this`

this - 支持链式调用。

###### Remarks

参考 Three.js 的 `scene.remove()` API。

<a id="get"></a>

##### get()

```ts
get(type): Weather | undefined;
```

获取已注册的天气效果。

###### Parameters

###### type

`string`

天气类型标识。

###### Returns

[`Weather`](#abstract-weather) \| `undefined`

天气效果实例或 `undefined`。

<a id="has"></a>

##### has()

```ts
has(type): boolean;
```

检查天气效果是否已注册。

###### Parameters

###### type

`string`

天气类型标识。

###### Returns

`boolean`

是否已注册。

<a id="play"></a>

##### play()

```ts
play(typeOrWeather, strategy?): this;
```

播放/激活天气效果。

###### Parameters

###### typeOrWeather

`string` \| [`Weather`](#abstract-weather)

天气类型标识或天气效果实例。

###### strategy?

[`WeatherSwitchStrategy`](#weatherswitchstrategy)

可选的切换策略（覆盖默认策略）。

###### Returns

`this`

this - 支持链式调用。

###### Remarks

参考 Three.js 的 `audio.play()` API。

<a id="stop-3"></a>

##### stop()

```ts
stop(typeOrWeather?): this;
```

停止指定天气效果。

###### Parameters

###### typeOrWeather?

`string` \| [`Weather`](#abstract-weather)

天气类型标识或天气效果实例。如果不传，则停止所有。

###### Returns

`this`

this - 支持链式调用。

###### Remarks

参考 Three.js 的 `audio.stop()` API。

<a id="clear"></a>

##### clear()

```ts
clear(): this;
```

清空所有激活的天气效果。

###### Returns

`this`

this - 支持链式调用。

###### Remarks

参考 Three.js 的 `scene.clear()` API。

<a id="update-3"></a>

##### update()

```ts
update(delta, elapsed?): void;
```

每帧更新（由宿主通过 `addFrameUpdater` 注册的钩子调用）。

###### Parameters

###### delta

`number`

距离上一帧的时间间隔（秒）。

###### elapsed?

`number`

总运行时间（秒，可选）。

###### Returns

`void`

###### Remarks

参考 Three.js 的 `mixer.update(deltaTime)` API。

<a id="setintensity"></a>

##### setIntensity()

```ts
setIntensity(type, intensity): this;
```

设置天气效果强度。

###### Parameters

###### type

`string`

天气类型标识。

###### intensity

`number`

强度值（`0 ~ 1`）。

###### Returns

`this`

this - 支持链式调用。

<a id="setbounds"></a>

##### setBounds()

```ts
setBounds(bounds): void;
```

更新天气作用边界。

###### Parameters

###### bounds

`Partial`\<[`WeatherBounds`](#weatherbounds)\>

新的边界配置。

###### Returns

`void`

<a id="getregisteredtypes"></a>

##### getRegisteredTypes()

```ts
getRegisteredTypes(): string[];
```

获取所有已注册的天气类型。

###### Returns

`string`[]

天气类型标识数组。

<a id="getactivetypes"></a>

##### getActiveTypes()

```ts
getActiveTypes(): string[];
```

获取所有当前激活的天气类型。

###### Returns

`string`[]

激活的天气类型标识数组。

<a id="dispose-3"></a>

##### dispose()

```ts
dispose(): void;
```

释放天气系统占用的所有资源。

###### Returns

`void`

###### Remarks

参考 Three.js 的 `material.dispose()` API。
会停止所有激活的天气并销毁所有已添加的天气效果。

#### Constructors

<a id="constructor-3"></a>

##### Constructor

```ts
new WeatherSystem(config): WeatherSystem;
```

创建 [WeatherSystem](#weathersystem) 实例。

###### Parameters

###### config

[`WeatherSystemConfig`](#weathersystemconfig)

配置选项。

###### Returns

[`WeatherSystem`](#weathersystem)

## Functions

<a id="createdefaultweatherstate"></a>

### createDefaultWeatherState()

```ts
function createDefaultWeatherState(): WeatherState;
```

创建默认天气状态。

#### Returns

[`WeatherState`](#weatherstate)

一个新的 [WeatherState](#weatherstate) 实例。

---

<a id="createdefaultweatherbounds"></a>

### createDefaultWeatherBounds()

```ts
function createDefaultWeatherBounds(): WeatherBounds;
```

创建默认天气边界。

#### Returns

[`WeatherBounds`](#weatherbounds)

一个新的 [WeatherBounds](#weatherbounds) 实例。

---

<a id="setuprainweather"></a>

### setupRainWeather()

```ts
function setupRainWeather(app, options?): RainWeatherHandle;
```

为指定宿主快速挂载一个基础雨天效果。

#### Parameters

##### app

[`WeatherHost`](#weatherhost)

已初始化、且具备场景与帧回调的宿主。

##### options?

[`SetupRainWeatherOptions`](#setuprainweatheroptions) = `{}`

可选的雨天配置。

#### Returns

[`RainWeatherHandle`](#rainweatherhandle)

可调用 `dispose()` 清理天气系统并移除帧更新器的句柄对象。

#### Remarks

该辅助函数会：

- 自动创建 [WeatherSystem](#weathersystem)；
- 自动添加 [Rain](#rain) 粒子雨；
- 自动通过宿主的 `addFrameUpdater` 绑定每帧更新；
- 返回可调用 `dispose()` 的句柄对象，便于在组件卸载时清理。

#### Example

**在 React 组件中使用**

```ts
const app = new Tthree({ container: div });
app.init();

const rainHandle = setupRainWeather(app, {
    areaHalfSize: 220,
    rain: { count: 30000, size: 0.35 },
});

// app.init() 内部会自动启动渲染循环，无需再手动调用 animate()

return () => {
    rainHandle.dispose();
    app.dispose();
};
```

---

<a id="setupsnowweather"></a>

### setupSnowWeather()

```ts
function setupSnowWeather(app, options?): SnowWeatherHandle;
```

为指定宿主快速挂载一个基础雪天效果。

#### Parameters

##### app

[`WeatherHost`](#weatherhost)

已初始化、且具备场景与帧回调的宿主。

##### options?

[`SetupSnowWeatherOptions`](#setupsnowweatheroptions) = `{}`

可选的雪天配置。

#### Returns

[`SnowWeatherHandle`](#snowweatherhandle)

可调用 `dispose()` 清理天气系统并移除帧更新器的句柄对象。

#### Remarks

该辅助函数会：

- 自动创建 [WeatherSystem](#weathersystem)；
- 自动添加 [Snow](#snow) 粒子雪；
- 自动通过宿主的 `addFrameUpdater` 绑定每帧更新；
- 返回可调用 `dispose()` 的句柄对象，便于在组件卸载时清理。

#### Example

**在 React 组件中使用**

```ts
const app = new Tthree({ container: div });
app.init();

const snowHandle = setupSnowWeather(app, {
    areaHalfSize: 220,
    snow: { count: 10000, size: 0.4 },
});

// app.init() 内部会自动启动渲染循环，无需再手动调用 animate()

return () => {
    snowHandle.dispose();
    app.dispose();
};
```

## Interfaces

<a id="rainconfig"></a>

### RainConfig

雨滴配置选项。

#### Properties

<a id="count"></a>

##### count?

```ts
count?: number;
```

粒子数量（默认 10000）

<a id="color"></a>

##### color?

```ts
color?: number;
```

雨滴颜色（默认 0xaaaaaa）

<a id="size"></a>

##### size?

```ts
size?: number;
```

雨滴大小（默认 0.1）

<a id="speed"></a>

##### speed?

```ts
speed?: number;
```

下落速度（默认 25）

<a id="opacity"></a>

##### opacity?

```ts
opacity?: number;
```

雨滴透明度（默认 0.6）

---

<a id="snowconfig"></a>

### SnowConfig

雪花配置选项。

#### Properties

<a id="count-1"></a>

##### count?

```ts
count?: number;
```

粒子数量（默认 10000）

<a id="color-1"></a>

##### color?

```ts
color?: number;
```

雪花颜色（默认 0xffffff）

<a id="size-1"></a>

##### size?

```ts
size?: number;
```

雪花基础大小（默认 8.0）

<a id="sizevariation"></a>

##### sizeVariation?

```ts
sizeVariation?: number;
```

雪花大小随机变化范围（默认 0.6，即 0.4~1.0 倍）

<a id="speed-1"></a>

##### speed?

```ts
speed?: number;
```

下落速度（默认 3）

<a id="opacity-1"></a>

##### opacity?

```ts
opacity?: number;
```

雪花透明度（默认 0.9）

<a id="drift"></a>

##### drift?

```ts
drift?: number;
```

水平飘动幅度（默认 0.8）

<a id="rotationspeed"></a>

##### rotationSpeed?

```ts
rotationSpeed?: number;
```

旋转速度（默认 1.5）

<a id="enabledepthfade"></a>

##### enableDepthFade?

```ts
enableDepthFade?: boolean;
```

是否启用景深效果（默认 true）

<a id="depthfadestart"></a>

##### depthFadeStart?

```ts
depthFadeStart?: number;
```

景深淡出起始距离（默认 30）

<a id="depthfadeend"></a>

##### depthFadeEnd?

```ts
depthFadeEnd?: number;
```

景深淡出结束距离（默认 80）

<a id="texture"></a>

##### texture?

```ts
texture?: Texture<unknown, TextureEventMap>;
```

自定义纹理（可选，默认使用内置生成的雪花纹理）

---

<a id="windstate"></a>

### WindState

风场状态。

#### Properties

<a id="vector"></a>

##### vector

```ts
vector: object;
```

风向向量 (x, y, z)

###### x

```ts
x: number;
```

###### y

```ts
y: number;
```

###### z

```ts
z: number;
```

<a id="gust"></a>

##### gust

```ts
gust: number;
```

阵风强度 (0~1)

<a id="turbulence"></a>

##### turbulence

```ts
turbulence: number;
```

湍流强度 (0~1)

---

<a id="lightningstate"></a>

### LightningState

闪电状态（可选）。

#### Properties

<a id="lastflashtime"></a>

##### lastFlashTime

```ts
lastFlashTime: number;
```

最后一次闪电时间

<a id="lastflashpos"></a>

##### lastFlashPos

```ts
lastFlashPos:
  | {
  x: number;
  y: number;
  z: number;
}
  | null;
```

最后一次闪电位置

<a id="flashenergy"></a>

##### flashEnergy

```ts
flashEnergy: number;
```

闪电能量 (0~1)

---

<a id="weatherstate"></a>

### WeatherState

天气共享状态。

#### Remarks

这是组合联动的核心模型，子天气通过读写各自负责的字段实现协作，
避免在不同天气效果之间直接互相引用。

#### Properties

<a id="wind"></a>

##### wind

```ts
wind: WindState;
```

风场状态

<a id="stormlevel"></a>

##### stormLevel

```ts
stormLevel: number;
```

暴风强度 (0~1)

<a id="lightning"></a>

##### lightning?

```ts
lightning?: LightningState;
```

闪电状态（可选）

---

<a id="weatherbounds"></a>

### WeatherBounds

天气效果作用边界。

#### Remarks

用于限制粒子或体积效果的空间范围，例如雨区、雪区等。

#### Properties

<a id="box"></a>

##### box

```ts
box: Box3;
```

边界盒

<a id="center"></a>

##### center

```ts
center: object;
```

中心点

###### x

```ts
x: number;
```

###### y

```ts
y: number;
```

###### z

```ts
z: number;
```

<a id="size-2"></a>

##### size

```ts
size: object;
```

尺寸

###### x

```ts
x: number;
```

###### y

```ts
y: number;
```

###### z

```ts
z: number;
```

---

<a id="weathercontext"></a>

### WeatherContext

天气上下文接口。

#### Remarks

提供天气效果所需的所有共享资源和状态，包括 Three.js 场景对象、
统一的作用边界以及可共享的状态数据。

#### Properties

<a id="scene"></a>

##### scene

```ts
scene: Scene;
```

Three.js 场景

<a id="camera"></a>

##### camera

```ts
camera: Camera;
```

Three.js 相机

<a id="renderer"></a>

##### renderer

```ts
renderer: WebGLRenderer;
```

Three.js 渲染器

<a id="bounds"></a>

##### bounds

```ts
bounds: WeatherBounds;
```

天气作用边界

<a id="state"></a>

##### state

```ts
state: WeatherState;
```

共享状态（组合联动核心）

<a id="audio"></a>

##### audio?

```ts
audio?: unknown;
```

音频管理器（可选）

<a id="postprocess"></a>

##### postprocess?

```ts
postprocess?: unknown;
```

后处理管理器（可选）

---

<a id="weathersystemconfig"></a>

### WeatherSystemConfig

[WeatherSystem](#weathersystem) 配置选项。

#### Properties

<a id="scene-1"></a>

##### scene

```ts
scene: Scene;
```

Three.js 场景

<a id="camera-1"></a>

##### camera

```ts
camera: Camera;
```

Three.js 相机

<a id="renderer-1"></a>

##### renderer

```ts
renderer: WebGLRenderer;
```

Three.js 渲染器

<a id="bounds-1"></a>

##### bounds?

```ts
bounds?: WeatherBounds;
```

天气作用边界（可选）

<a id="state-1"></a>

##### state?

```ts
state?: Partial<WeatherState>;
```

初始状态（可选）

---

<a id="weatherhost"></a>

### WeatherHost

天气预设可以挂载到的宿主。

只要求能提供场景对象，以及注册帧更新和移除帧更新的能力。

#### Properties

<a id="scene-2"></a>

##### scene

```ts
readonly scene: Scene<Object3DEventMap> | undefined;
```

场景实例

<a id="camera-2"></a>

##### camera

```ts
readonly camera: Camera | undefined;
```

相机实例

<a id="renderer-2"></a>

##### renderer

```ts
readonly renderer: WebGLRenderer | undefined;
```

渲染器实例

#### Methods

<a id="addframeupdater"></a>

##### addFrameUpdater()

```ts
addFrameUpdater(updater): void;
```

注册每帧更新

###### Parameters

###### updater

(`dt`, `t`) => `void`

###### Returns

`void`

<a id="removeframeupdater"></a>

##### removeFrameUpdater()

```ts
removeFrameUpdater(updater): void;
```

移除每帧更新

###### Parameters

###### updater

(`dt`, `t`) => `void`

###### Returns

`void`

---

<a id="setuprainweatheroptions"></a>

### SetupRainWeatherOptions

`setupRainWeather` 的配置选项。

#### Properties

<a id="areahalfsize"></a>

##### areaHalfSize?

```ts
areaHalfSize?: number;
```

雨覆盖区域半尺寸，单位与场景一致（默认 `200`，对应 `400 × 400` 的正方形区域）。

<a id="height"></a>

##### height?

```ts
height?: number;
```

雨高度（默认 `100`）。

<a id="rain-1"></a>

##### rain?

```ts
rain?: object;
```

雨配置（粒子数量、速度、尺寸、透明度）。

###### count?

```ts
count?: number;
```

###### speed?

```ts
speed?: number;
```

###### size?

```ts
size?: number;
```

###### opacity?

```ts
opacity?: number;
```

<a id="windvector"></a>

##### windVector?

```ts
windVector?: object;
```

风向向量（默认 `{ x: 3, y: 0, z: 1 }`，形成略微倾斜的雨线）。

###### x

```ts
x: number;
```

###### y

```ts
y: number;
```

###### z

```ts
z: number;
```

---

<a id="rainweatherhandle"></a>

### RainWeatherHandle

`setupRainWeather` 的返回句柄。

#### Remarks

返回“句柄对象”而不是直接返回函数，便于调用端使用 `handle.dispose()` 的方式清理资源，
并在需要时获取内部实例做进一步配置。

#### Properties

<a id="weathersystem-1"></a>

##### weatherSystem

```ts
weatherSystem: WeatherSystem | null;
```

天气系统实例（当 app 未初始化时为 `null`）

<a id="rain-2"></a>

##### rain

```ts
rain: Rain | null;
```

雨效果实例（当 app 未初始化时为 `null`）

<a id="dispose-4"></a>

##### dispose

```ts
dispose: () => void;
```

释放资源：销毁天气系统并解绑帧更新器

###### Returns

`void`

---

<a id="setupsnowweatheroptions"></a>

### SetupSnowWeatherOptions

`setupSnowWeather` 的配置选项。

#### Properties

<a id="areahalfsize-1"></a>

##### areaHalfSize?

```ts
areaHalfSize?: number;
```

雪覆盖区域半尺寸，单位与场景一致（默认 `200`，对应 `400 × 400` 的正方形区域）。

<a id="height-1"></a>

##### height?

```ts
height?: number;
```

雪高度（默认 `100`）。

<a id="snow-1"></a>

##### snow?

```ts
snow?: object;
```

雪配置（粒子数量、速度、尺寸、透明度、飘动幅度）。

###### count?

```ts
count?: number;
```

###### speed?

```ts
speed?: number;
```

###### size?

```ts
size?: number;
```

###### opacity?

```ts
opacity?: number;
```

###### drift?

```ts
drift?: number;
```

<a id="windvector-1"></a>

##### windVector?

```ts
windVector?: object;
```

风向向量（默认 `{ x: 1, y: 0, z: 0.5 }`，轻微风向）。

###### x

```ts
x: number;
```

###### y

```ts
y: number;
```

###### z

```ts
z: number;
```

---

<a id="snowweatherhandle"></a>

### SnowWeatherHandle

`setupSnowWeather` 的返回句柄。

#### Remarks

返回"句柄对象"而不是直接返回函数，便于调用端使用 `handle.dispose()` 的方式清理资源，
并在需要时获取内部实例做进一步配置。

#### Properties

<a id="weathersystem-2"></a>

##### weatherSystem

```ts
weatherSystem: WeatherSystem | null;
```

天气系统实例（当 app 未初始化时为 `null`）

<a id="snow-2"></a>

##### snow

```ts
snow: Snow | null;
```

雪效果实例（当 app 未初始化时为 `null`）

<a id="dispose-5"></a>

##### dispose

```ts
dispose: () => void;
```

释放资源：销毁天气系统并解绑帧更新器

###### Returns

`void`

## Type Aliases

<a id="weatherswitchstrategy"></a>

### WeatherSwitchStrategy

```ts
type WeatherSwitchStrategy = "replace" | "overlay";
```

天气切换策略。
