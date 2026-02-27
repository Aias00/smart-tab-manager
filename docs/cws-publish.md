# Chrome Web Store Publish Pack (Smart Tab Manager v1.0.0)

Release intent: first publish (assumption based on `manifest.json` version `1.0.0`).

## 1) Release Readiness Checklist

- PASS: Manifest V3 is valid and includes required icon mappings.
- PASS: Permissions follow current feature usage (`tabs`, `storage`, `alarms`, `tabGroups`).
- PASS: No host permissions requested.
- PASS: No remote code usage (`fetch`, `eval`, `new Function`, remote JS/Wasm execution not found).
- PASS: Listing graphic assets generated and dimension-validated in `release/store-assets/`.
- PASS: Upload ZIP generated at `release/chrome-webstore.zip`.
- PASS: Privacy policy source-of-truth added at `docs/privacy-policy.md`.
- FAIL: Privacy policy public URL is not yet hosted (required in CWS listing before submit).

## 2) Required Manifest Changes

None required for current codebase.

## 3) Graphic Asset Checklist

Required:
- `release/store-assets/icon-128x128.png` (`128x128`, PNG): READY
- `release/store-assets/screenshots/screenshot-1-1280x800.png` (`1280x800`): READY
- `release/store-assets/small-promo-440x280.png` (`440x280`): READY

Optional:
- `release/store-assets/marquee-1400x560.png` (`1400x560`): READY

Validation command:

```bash
python3 /Users/aias/.codex/skills/chrome-extension-publish/scripts/validate_store_assets.py \
  --root /Users/aias/Work/github/smart-tab-manager/release/store-assets
```

## 4) Privacy Policy Decision

Decision: `update required`.

Reason: this is prepared as first publish and there was no tracked privacy policy file before this release; `docs/privacy-policy.md` was added and must be hosted on a public URL for CWS submission.

Canonical source path:
- `docs/privacy-policy.md`

## 5) Ready-to-Paste CWS Text Blocks

### Short Description (ZH)

智能标签页管理器：自动休眠闲置标签页、关闭重复标签、按状态分组并保存/恢复会话，提升浏览器性能与整理效率。

### Short Description (EN)

Smart tab manager that auto-suspends inactive tabs, removes duplicates, groups tabs, and saves/restores sessions to keep Chrome fast and organized.

### Detailed Description (ZH)

Smart Tab Manager 用于集中管理浏览器标签页，减少标签页堆积带来的性能开销。  
核心功能：
1. 自动休眠：按设定时间自动休眠未使用标签页，并可排除固定页和音频页。  
2. 标签页整理：支持按状态查看、关闭重复标签、批量休眠未使用标签。  
3. 会话管理：支持保存、恢复、删除会话，并可导出为 JSON 或 Markdown。  
4. 本地优先：所有设置与会话仅保存在本地 `chrome.storage.local`。  

该扩展仅用于标签页管理与组织，不包含与该用途无关的功能。

### Detailed Description (EN)

Smart Tab Manager helps you keep browser tabs organized and reduce performance overhead from tab clutter.  
Key features:
1. Auto-suspend: automatically suspends inactive tabs based on your configured timeout, with options to exclude pinned and audible tabs.  
2. Tab cleanup: view tabs by status, close duplicate tabs, and batch-suspend inactive tabs.  
3. Session management: save, restore, delete, and export sessions in JSON or Markdown format.  
4. Local-first behavior: settings and session data are stored locally in `chrome.storage.local`.  

This extension is designed only for tab management and organization, with no unrelated functionality.

### Single Purpose Statement (ZH)

该扩展的单一用途是帮助用户管理和整理浏览器标签页，降低标签页堆积带来的性能占用。  
自动休眠、重复标签清理、标签分组、会话保存/恢复/导出等能力均服务于这一唯一目的，不包含与标签页管理无关的功能。

### Single Purpose Statement (EN)

The extension has a single purpose: helping users manage and organize browser tabs to reduce tab clutter and resource usage.  
Its features (auto-suspend of inactive tabs, duplicate-tab cleanup, tab grouping, and local session save/restore/export) all directly support this single tab-management purpose and do not provide unrelated functionality.

### Permissions Justification

`tabs`  
Used only to query and manage open tabs (read tab metadata, suspend/restore, activate, close, deduplicate, and restore session tabs). Data is processed locally and not transmitted to external servers.

`tabGroups`  
Used only for user-triggered tab grouping by domain/status and updating group labels/colors.

`storage`  
Used only to save local extension data in `chrome.storage.local`, including settings, session snapshots, and tab statistics.

`alarms`  
Used only to trigger periodic local checks for the auto-suspend feature.

### Remote Code (Form Answer)

No, this extension does not use remote code.  
All executable JavaScript is packaged within the extension. No remote JS/Wasm execution, `eval`, or dynamic code loading is used.

### Data Use Disclosure (Form Answer)

This extension does not collect, transmit, sell, or share personal user data to the developer or third parties.  
It processes tab metadata locally on-device for core tab-management features and stores settings/session data only in `chrome.storage.local`.

### Reviewer Notes

This is the initial release (`v1.0.0`) of Smart Tab Manager.  
Primary user value: local tab lifecycle management (auto-suspend, duplicate cleanup, tab grouping, and session management).  
Permissions are limited to `tabs`, `tabGroups`, `storage`, and `alarms`, each mapped directly to a visible feature.  
No host permissions are requested.  
No remote code execution is used, and no personal data is transmitted off-device.

## 6) Final Packaging Command and ZIP Path

```bash
python3 - <<'PY'
import os, zipfile
root='/Users/aias/Work/github/smart-tab-manager'
out=os.path.join(root,'release','chrome-webstore.zip')
files=[
    'manifest.json',
    'background.js',
    'popup.html',
    'popup.js',
    'styles.css',
    'icons/icon16.png',
    'icons/icon48.png',
    'icons/icon128.png',
]
os.makedirs(os.path.dirname(out), exist_ok=True)
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
    for f in files:
        z.write(os.path.join(root,f), arcname=f)
print(out)
PY
```

ZIP path:
- `release/chrome-webstore.zip`
