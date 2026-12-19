# 角色来源与再生成

`assets/people/lin.glb` 与 `zhou.glb` 是栖光场景中的两位虚构成年住户。建筑、家具和动作由代码生成或驱动。角色以开源参数化人体及其配套服装、毛发和纹理为基础生成。

- [HumanForge](https://github.com/abdulrehman043/humanforge/tree/b629cbc9106f0565c909c4fa15cd91e5c98b38cf) 的生成工具按 MIT 许可发布，见 [HumanForge.txt](HumanForge.txt)。栖光只在重建角色时读取本地工具代码。
- 人体、骨骼、权重及表情来自 [MPFB2](https://github.com/makehumancommunity/mpfb2) 和 [MakeHuman](https://www.makehumancommunity.org/about/license.html)，人物资源按 CC0 1.0 发布。见[该版本的逐项来源](https://github.com/abdulrehman043/humanforge/blob/b629cbc9106f0565c909c4fa15cd91e5c98b38cf/LICENSE.ASSETS.md)。
- 林女士的发髻由 RehmanPolanski 制作，连衣裙由 MargaretToigo 制作。周先生的侧分短发由 culturalibre 发布。皮肤、眼睛、睫毛、眉毛、牙齿、鞋子和衬衫牛仔裤采用 MakeHuman 系统素材，均为 CC0。

- 项目使用 Three.js 附带的 [fflate](fflate.txt) 解压角色包，用 [meshoptimizer](meshoptimizer.txt) 生成远景网格。镜架、耳饰由项目的 `tools/wardrobe.mjs` 建模。

## 本地重建

日常的 `npm ci`、`npm run build` 和 `npm test` 直接读取项目内的 GLB，演示时只需打开 `index.html`。修改身材、五官或服饰参数后，可在项目根目录执行以下步骤。

```sh
git clone https://github.com/abdulrehman043/humanforge.git ../humanforge
git -C ../humanforge checkout --detach b629cbc9106f0565c909c4fa15cd91e5c98b38cf
npm run people -- ../humanforge
npm test
npm run build
```

`tools/forge-source.mjs` 定义人物参数，`tools/build-residents.mjs` 移除服装下未使用的顶点、重分配鞋底权重、生成稀疏表情与远景索引。GLB 使用 EXT_texture_webp。远景索引和发梢混合存于 extras，由 `people-model.js` 读取。动作在 `people-motion.js` 中按时间与位移实时计算，未烘焙为 GLB 动画片段。
