# GPT · 白龙娘

一只会在桌面上散步的 [Coopanion](https://github.com/Pal-AI-Lab/Coopanion) 白龙娘。她会侧身跑向目的地，遇到高处就收脚振翅，落地再回头看你。点点翅膀，她还会扑腾两下。

**[下载桌宠安装包 · 3.44 MiB](https://github.com/2763969685-glitch/white-dragon-coo/releases/download/v3.3.0/WhiteDragon-Coo.zip)**　[完整离线版](https://github.com/2763969685-glitch/white-dragon-coo/releases/download/v3.3.0/WhiteDragon-3.3.0.zip)　[查看发布记录](https://github.com/2763969685-glitch/white-dragon-coo/releases)

![白龙娘以 45° 斜侧身向右上方飞，斜跑落地，再向左转身飞行](demo/walk.webp)

[漫游演示 · 28 秒](https://github.com/2763969685-glitch/white-dragon-coo/releases/download/v3.3.0/WhiteDragon-Walk.mp4)　[连续演出 · 51 秒](https://github.com/2763969685-glitch/white-dragon-coo/releases/download/v3.3.0/WhiteDragon-Show.mp4)

## 3.3 小短手与星光漫步

- 挥手时能看到掌纹，捂眼和打字时露出手背。思考时，她会半握一只手贴在脸边，另一只手自然垂下。
- 两只袖子从电脑两边绕到键盘上方，左右食指交替点亮按键。
- 45° 斜走时，前后脚分开落地，屈膝时对侧手臂向前摆。侧跑会抬起脚跟，停下后两只鞋底齐平。走跑时减小了身体的摇晃。
- 尾尖稍晚于尾根摆动，飞行时向上卷。蓝紫星光、花瓣和光点围绕着她，起飞时翅膀两侧出现气流。

![待机、挥手、打字、捧杯、思考和捂眼时的手势](demo/hands.png)

<details>
<summary>逐帧看 45° 斜走时的落脚和摆臂</summary>

![从左至右、从上至下为一整步的八个时刻](demo/steps.png)

</details>

## 在 Coo 里启用

1. 下载 `WhiteDragon-Coo.zip`，保留压缩包即可。
2. 在 Coopanion 设置中打开「装扮」，点「导入」，选择刚下载的 ZIP。
3. 选中「GPT · 白龙娘」，选「自由漫步」，再把「走动」设为「常走动」。

按住她就能拖到别处。想让她暂时留在原地，把「走动」设为「不乱动」。喜欢安静一点，可以选择「多待着」。

已安装旧版的用户可以在导入时选择替换，随后切换到其他形象再切回白龙娘，让 Coo 载入新版。

使用 Coopanion 形象包 API 2，在 Windows 版 Coopanion 0.2.28 上测试。需要单独安装 Coopanion。

## 她会做什么

| 装扮方案 | 桌面表现 |
| --- | --- |
| 自由漫步 | 在可用范围内散步、小跑、蹦跳、滑翔或踮脚，到站后做个小动作 |
| 沿边散步 | 沿屏幕四边绕行，给中间的工作区留出空间 |
| 追逐星光 | 追着蓝色星星跑，接住星星后庆祝 |
| 自动连播 | 空闲时轮流表演，交谈或拖动会打断演出 |
| 安静陪伴 | 停止自动表演，保留点按和 Coo 的日常移动 |
| 经典立绘 | 保留原版表情和姿势，点播组合时切换到新版动画 |

共收录 **64 个动作与表情指令**，其中包含 **8 组连续动作**。试试点头顶让她害羞，点翅膀让她扑腾，点身体让她比心。专注工作时出现的 T3 小终端只作装饰，不会连接 T3 或执行命令。

## 离线试玩

下载并解压完整离线版，直接用浏览器打开下面任意一个文件。演示无需联网。

- [demo/WhiteDragon-Details.html](demo/WhiteDragon-Details.html) 同步显示全身和局部特写，可以切换八个动作，暂停或半速看手势、步态和尾巴。
- [demo/WhiteDragon-Walk.html](demo/WhiteDragon-Walk.html) 可切换三种漫游方式，单击空地让她走过去，双击让她小跑。
- [demo/WhiteDragon.html](demo/WhiteDragon.html) 可点播 20 个单独动作和 8 组连续动作，支持暂停、循环和拖动进度。

月夜场景和空地点击仅用于网页演示。装到桌面后背景透明，保留原壁纸和桌面的点击操作。

## 源码和测试

[white-dragon-coo](white-dragon-coo) 包含形象清单、动作程序和 32 张透明立绘。[dist](dist) 中是可直接导入的成品包。开发和测试使用 Node.js 22 或更高版本，在项目根目录运行以下命令。

```sh
npm ci
npm test
npm run pack
```

`npm test` 检查入口、动作、移动目标和安装包内每个文件。`npm run pack` 会重新生成 `dist/WhiteDragon-Coo.zip`。

若有解包形式的 Coopanion，可把下方路径换成实际的 `resources/app` 目录，运行连续动作、漫游边界、交互、侧身转向、振翅飞行、四向斜行、手势朝向、步态稳定性、环绕特效和压力测试。

```sh
npm run test:coo -- "路径/Coopanion/resources/app"
```

## 署名与许可

原设定来自 [ZipZipPipe](https://www.bilibili.com/opus/1238613841710940181)，立绘来自 [CrossPet · lokicorvus 与贡献者](https://github.com/lokicorvus/crosspet/tree/43eaeffad8463bcdb19f186603ac87cd35975e2a/characters/gpt)。Codex 参考原立绘改绘侧面和 45° 斜侧面、补绘部件与道具，编写动作程序和交互演示。

非官方同人项目，采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)，仅限非商业使用。分享改编作品时请保留署名、许可链接和修改说明，按相同许可分享。详见[许可说明](LICENSE.md)和[随包署名](white-dragon-coo/CREDITS.md)。
