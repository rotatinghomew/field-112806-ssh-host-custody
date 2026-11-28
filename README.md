# 经跳板的只读巡检与主机交接

只读巡检演练使用合成主机公钥指纹、跳板观测和自检摘要。转发地址只是本地资料中的身份线索。

使用 Node.js 22.23.4。运行 `npm test` 检查资料，运行 `npm run data` 查看数据源及记录数。
`npm run data -- assets` 只输出这个来源的记录。
使用锁定的 @microsoft/dev-tunnels-ssh 本地实验。运行 `npm ci --ignore-scripts` 安装。资料里的 lab 指纹是场景代号，本机协议探测的指纹由临时生成的主机钥匙产生。

## 输入资料

每个来源使用 UTF-8 NDJSON，每行一个对象。id 为源内的记录或业务标识，是否可重复由来源定义决定。多来源记录按各自时间字段解释。

- `data/assets.ndjson`。可用字段为 `id display site hostFingerprint`。id 标识实物，display 是巡检班显示名。hostFingerprint 是合成 SSH 主机公钥指纹。
- `data/paths.ndjson`。可用字段为 `id bastion bastionKey targetAlias`。bastionKey 是固定在跳板清册中的合成指纹。targetAlias 可在交接后复用。
- `data/observations.ndjson`。可用字段为 `id at path bastionKey hostFingerprint`。两段证明来自跳板连接和挂在其后的主机。
- `data/handover.ndjson`。可用字段为 `id at kind alias asset path`。kind 为 assign 或 revoke-bastion。路径空值用于没有路径限制的交接。
- `data/requests.ndjson`。可用字段为 `id at asset requestedBy`。只读巡检由值班员发起，asset 使用设备资产标识。
- `data/results.ndjson`。可用字段为 `id received executed request path hostFingerprint health`。received 和 executed 分别为收到和观测执行的时刻。health 是无敏感信息的合成巡检值。

`src/data.mjs` 提供按来源读取原始对象的入口，`data/format.json` 保存导出字段和引用的对应关系。
