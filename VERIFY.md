# 校验下载的更新包

面向普通用户。全程只用 Windows 自带的 PowerShell，不需要安装任何软件。

**先说清楚能校验什么**：本仓库目前只公布**自动更新包**（`HYEROOCAT-update-<构建号>.zip`）的 SHA-256，它就写在 `latest-lite.json` 里。`Setup.exe` 和 lite 完整包没有公布哈希，无法离线核对，只能确认是从官方 Release 页下载的。

**为什么要校验**：安装包没有代码签名，Windows 会显示"未知发布者"；自动更新链路上还要经过第三方加速中转。核哈希能确认你拿到的文件和作者发布的一模一样，没有被替换。

---

## 1. 准备工作

把下载到的文件放在同一个文件夹里（本文以 `D:\Downloads` 为例），记下文件名，例如：

- `HYEROOCAT-Setup-2026.12.13.10.exe`
- `HYEROOCAT-update-2026121310.zip`

## 2. 算出文件的 SHA-256

按 `Win + X` → 选 **Windows PowerShell**（或"终端"），执行：

```powershell
cd D:\Downloads
Get-FileHash -Algorithm SHA256 .\HYEROOCAT-update-2026121310.zip
```

输出类似：

```
Algorithm       Hash                                                                   Path
---------       ----                                                                   ----
SHA256          6A6E6615796E...（共 64 位）                                            D:\Downloads\HYEROOCAT-update-...
```

把 `Hash` 列那 64 个字符复制下来。

## 3. 获取官方 SHA-256

官方哈希只有一个来源：本仓库根目录的 `latest-lite.json`。国内直连 `raw.githubusercontent.com` 常常不通，用下面的方式取（走 GitHub API，一般可直连）：

```powershell
$r = Invoke-RestMethod -Uri 'https://api.github.com/repos/HYY1204/HYEROOCAT-pet/contents/latest-lite.json' -Headers @{ 'User-Agent' = 'hyeroocat-verify' }
$json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String(($r.content -replace '\s', '')))
$m = $json | ConvertFrom-Json
$m.version
$m.sha256
```

如果 `api.github.com` 也不通，改用中转地址：

```powershell
$u = 'https://ghproxy.net/https://raw.githubusercontent.com/HYY1204/HYEROOCAT-pet/main/latest-lite.json'
$m = Invoke-RestMethod -Uri ($u + '?t=' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$m.sha256
```

`$m.sha256` 对应的就是 `HYEROOCAT-update-<构建号>.zip` 的哈希（构建号见 `$m.build`）。

**注意**：`latest-lite.json` 只登记更新包。`Setup.exe` 和 lite 完整包目前没有公布哈希，所以这两样没法像更新包那样离线核对；能做的只有确认下载来源是本仓库的 Release 页，以及安装后确认客户端版本号与 Release 一致。

## 4. 逐字符比对

把两个 64 位字符串放在一起看。PowerShell 里最省事的做法：

```powershell
$file = (Get-FileHash -Algorithm SHA256 .\HYEROOCAT-update-2026121310.zip).Hash
if ($file -eq $m.sha256) { 'OK 校验通过' } else { "不一致！文件=$file 官方=$($m.sha256)" }
```

几点说明：

- **大小写不敏感**。`6A6E66…` 和 `6a6e66…` 是同一个值，不用为此判失败。
- **必须逐字符一致**，不能只看前几位或后几位。差一位就是不同的文件。
- 手动比对时建议分成 4 段（每段 16 位）对着看，比一次看 64 位可靠。

## 5. 校验不通过怎么办

1. **立即停止安装**，不要双击运行。
2. 删除该文件（以及同名的 `.part` 临时文件）。
3. 从官方 Release 页重新下载；如果反复不一致，说明下载链路可能被篡改或缓存了旧文件。
4. 到 [Issues](https://github.com/HYY1204/HYEROOCAT-pet/issues) 反馈，附上：文件名、你算出的哈希、官方哈希、下载地址（哪个镜像）。

## 6. 关于 `sig` 字段

`latest-lite.json` 里的 `sig` 是作者用 Ed25519 私钥对清单内容的签名，由客户端**自动**校验，你不需要手动处理，也没有必要手工验证。

它的作用是防篡改：即使有人在中转节点上改了清单里的下载地址或哈希，签名也对不上，客户端会直接拒绝这次更新。SHA-256 防的是"文件被换"，`sig` 防的是"清单被改"，两者配合才完整。

## 7. 下载来源提醒

只从以下位置下载：

- 本仓库的 [Releases](https://github.com/HYY1204/HYEROOCAT-pet/releases) 页面；
- 或 `latest-lite.json` 中 `url` / `mirrors` 列出的地址。

警惕：

- 网盘转载、论坛附件、第三方"绿色版 / 破解版"——这些一律不是官方包，哈希必然对不上。
- 文件名相同不代表内容相同，最终以哈希为准。
- 任何要求你关闭杀毒软件才能运行的"安装说明"都不要信。
