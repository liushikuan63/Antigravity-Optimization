---
name: hid-device-protocol-probe
description: "Windows 上诊断 USB HID 收发通路：按 collection 的 UsagePage、Usage 与报告长度定位命令通道，区分设备离线、探针错误与客户端接收问题。用于 HID 协议枚举、手柄 HID 探针、2.4G 接收器同步转圈、err=123/87/995。分享包只提供流程说明，不含本机 HID 探针脚本。触发词：HID 探针、HID 收发、HID 协议、手柄 HID、接收器 HID。"
---

# HID Device Protocol Probe

## Overview

Diagnose the selected HID channel from enumeration, device liveness and protocol-aware send/receive evidence. A successful query confirms that operation on that channel. Assign a client receive-path defect only after corroborating its own traffic and callbacks.

Windows only (`hid.dll`, `setupapi.dll`, `kernel32.dll`, `winmm.dll`). PowerShell 5.1, run from any shell.

## Packaged execution boundary

This share package contains the diagnostic guidance only. It does not contain `hid-enum.ps1`, `joy-check.ps1`, or `hid-rw-probe.ps1`. The paths below are expected interfaces for separately sourced local helpers, not commands installed by this package. Before running one, confirm its source, version, contents, and hash. If no reviewed helper is available, use only the read-only process/PnP evidence already available and report the HID round trip as unavailable; do not claim a device or client receive-path result.

## When to use

- A controller / dongle / peripheral configuration app is stuck on a sync mask with no error and no timeout.
- P-Invoke against HID produces results that look like "the device is broken": `CreateFile` err=123 on every enumerated path, product string coming back one character long, `ReadFile`/`WriteFile` err=87, `HidD_SetOutputReport` err=31, or a probe that simply never returns.
- `joyGetNumDevs()` says 16 but no slot looks active - decide whether nothing is attached or the probe is lying.
- Need to know whether a vendor channel (UsagePage `0xFF00`-`0xFFFF`, or bare `0xFF`) exists on a given device instance, and its real report lengths.

Not for: device disabled / driver missing (read `Win32_PnPEntity` `Status` and `ConfigManagerErrorCode` first), BLE GATT, UWP `Windows.Devices.HumanInterfaceDevice`, or raw USB descriptor dumps - different layer.

## Rules of engagement

1. **Send only read-only queries.** Reuse a request the client itself sends periodically (read firmware version, read status). Never send config-write, profile-upload or firmware-update frames from a probe - there is no rollback.
2. **Keep `.ps1` bodies ASCII.** PowerShell 5.1 decodes BOM-less files as the ANSI codepage, so Chinese literals get destroyed and the failure looks like a quoting bug. Comments and labels in ASCII, prose in this file.
3. **Never call a synchronous HID API on the main thread.** See Step 3 - this is what turns a probe into a hung process.
4. Do not read concurrent traffic as packet loss. HID allows multiple readers, so while a vendor client runs your probe also sees the client's polls, and the client sees yours.

## Step 1 - Enumerate collections, find the vendor channel

```
powershell -NoProfile -ExecutionPolicy Bypass -File "<已审查辅助脚本目录>\hid-enum.ps1" -Filter vid_20bc
```

One line per top-level collection: `[VENDOR|OK|ERRn]`, `UP`/`U` (UsagePage/Usage), `In`/`Out`/`Feat` report byte lengths, VID/PID/rev, product and manufacturer strings, device path. The header line totals the vendor-channel candidates.

- Vendor channel candidate = `UP=0x00FF` or `0xFF00`-`0xFFFF` **and** `Out>0`. Consumer page `0x01` (joystick `U=0x04`, gamepad `U=0x05`, keyboard `U=0x06`, mouse `U=0x02`) is not it.
- Composite controllers expose several siblings (`mi_01&col01..colNN`, `ig_02`). The gamepad interface and the command interface are usually **different instance paths**; the one with `UP=0xFF` is the command channel.
- Record `In` and `Out` - Step 3 sizes its buffers from them.
- Devices can enumerate under an alternate VID in some modes (the reference device shows as `VID_20BC` or `VID_20DD` with the same `PID_5130`). Filter by PID when a VID gives nothing.

Four marshalling traps a probe implementation must handle and test:

| Trap | Symptom | Fix |
|---|---|---|
| `SP_DEVICE_INTERFACE_DETAIL_DATA.DevicePath` offset | every `CreateFile` gives **err=123** (`ERROR_INVALID_NAME`) and the printed path starts `?hid#` instead of `\\?\hid#` | On x64 the path begins at **byte offset 4**, not 8 (`cbSize` is a 4-byte DWORD under Pack=2 alignment). `Marshal.PtrToStringUni(ptr + 4)`. Keep setting `cbSize = 8` on x64, `4 + sizeof(Guid)` on x86. |
| `CharSet` on `HidD_Get*String` | one-character product and manufacturer strings | Declare them `CharSet=CharSet.Unicode` and pass a `StringBuilder`. The default ANSI marshaler reads the wide string byte-wise and stops at the first NUL. |
| Handle rights | some interfaces need elevation | `CreateFile(path, 0, 3, ...)` (access 0, share read+write) is enough for `HidD_GetAttributes`, `HidD_GetPreparsedData`, `HidP_GetCaps`. Don't ask for generic read/write just to read caps. |
| Path passed through MSYS/Git Bash | `\\?\hid#...` arrives as `\?\hid#...` and fails err=123 even when correct | Prefer `-Select <substring>` on the probe scripts; they enumerate and resolve the path in-process. If you must pass `-Path`, expect one backslash pair to disappear. |

## Step 2 - Prove the device is live (do not trust the first result)

```
powershell -NoProfile -ExecutionPolicy Bypass -File "<已审查辅助脚本目录>\joy-check.ps1" -VidPattern 'VID_20BC'
```

When a separately reviewed probe is available, it should use `joyGetPosEx` with `dwSize` and `dwFlags` set before the call, and report every slot's return code. `rc=0` with centred X/Y is evidence of a live, reporting controller.

- **Never use `joyGetDevCaps` for liveness.** Its capability struct marshals silently wrong, so every slot looks dead while `joyGetNumDevs()` still reports 16. This false negative produced a wrong "nothing connected" conclusion in the source session.
- `rc=165` = `JOYERR_PARMS` (0xA5) = empty slot, normal past the last real device. All slots non-zero **while the PnP section shows `status=OK`** means the probe is lying, not the hardware.
- Some separately sourced probes also report PnP state and historical attach lists. A PID missing from an incomplete or inaccessible history is not proof that the device was never connected. Confirm the queried registry roots, permissions, and device instance before making that claim.

## Step 3 - Round trip: send a read-only query, capture replies

The command below applies only when a separately sourced helper has been reviewed and verified to implement this interface. Use its actual absolute path and do not run the placeholder path as written.

```
powershell -NoProfile -ExecutionPolicy Bypass -File "<已审查辅助脚本目录>\hid-rw-probe.ps1" -Select 'vid_20dd&pid_5130' -PayloadHex 0255 -WindowMs 2500
```

Omit `-PayloadHex` for a pure passive listen (nothing is written, handle opened read-only). `-PayloadHex` must already include the report ID as byte 0, exactly as the app's own frame does; it is padded to `Out`.

| Error / shape | Meaning | Action |
|---|---|---|
| Probe never returns, has to be killed | A synchronous HID call may block on a sleeping, powered-down or held device | Run synchronous reads and writes on dedicated worker threads. Use `CancelSynchronousIo` with a handle to the exact worker thread, wait for the worker to exit, and only then close the device handle. A canceled operation commonly reports **err=995** (`ERROR_OPERATION_ABORTED`); **997** is `ERROR_IO_PENDING` and **1223** is `ERROR_CANCELLED`. |
| `WriteFile` stuck with no completion line, WARNING printed | The device is not servicing this handle at all (asleep / unplugged / exclusive hold) | Inconclusive. Wake the device (press a button, or start the vendor client so it wakes the link) and retry. Do not report "device dead". |
| `ReadFile`/`WriteFile` err=87 right after opening | Handle opened with `FILE_FLAG_OVERLAPPED` but called synchronously, or buffer length is not the caps length | Open with `flags = 0` for synchronous calls (or use a real `OVERLAPPED` for async), and size buffers from `In`/`Out`. |
| `HidD_SetOutputReport` err=31 (`ERROR_GEN_FAILURE`) | Windows reports a general device failure. This code alone leaves the cause undetermined. `ERROR_NOT_SUPPORTED` is 50. The historical probe also observed 31 on a collection reporting `Out=64`. | Check the collection, report length and report ID. Compare a protocol-authorized `WriteFile` query in a cancellable worker, and record both results. Review the helper's `-TrySetOutputReport` behavior before using it. |
| `WriteFile` err=87 on the ID-stripped variant | Byte 0 of the buffer must be the report ID | Expected; `-ProbeIdStripped` exists to prove it on a device, not as a send path. |
| `CreateFile` err=5 | Another holder is exclusive, or the interface needs elevation | Note it; vendor tools often run elevated and a non-elevated probe cannot read their modules either. |
| `CreateFile` err=123 | Invalid path | Offset trap or MSYS backslash loss - see Step 1. |
| `SKIPPED SEND: Out=0` | That collection takes no output reports; the frame was **not** sent | Switch to the sibling collection with `Out>0`. |

If the reviewed helper implements these counters, read the deduplicated `reply kinds` histogram over `report id + byte1` (byte1 is often the command), not a repeated raw stream. Otherwise report the actual raw output shape and do not infer unreported counters.

Windows error-code definitions are available in the system error-code reference. [Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/debug/system-error-codes--0-499-)

## Step 4 - Classify the failure (the payoff)

1. **No reply, write failed** - send path dead: wrong collection, wrong report length, or handle/flag error. Fix Step 3 before blaming the device.
2. **No reply, write succeeded** - the device is not accepting that frame, or it answers on a different collection. Re-run against siblings.
3. **Correct reply to your query** - this query completed a round trip on the selected channel. If the vendor client still spins, the client receive path is one hypothesis. Confirm with a passive listen and client-side evidence before assigning the fault.
4. **Device answers your hand-built frame, but the client's own frame never appears** - the client is not sending it, or its reader is bound to a different device instance. Go to Step 5.

Distinguish "device never answers" from "client never asks" only when the query frame is known to be read-only, the device and protocol are in scope, and the active probe is authorized. A correct reply proves that frame was answered on that channel, not that every protocol operation is healthy.

## Step 5 - Vendor client bound to the wrong device instance

When Step 4 lands on case 3 or 4, look at how the client registers devices instead of theorising about dead threads:

1. Locate the client's resources (Electron: often `resources/app.asar`) and inspect its device script for registration calls. Names vary, the shape does not: `RegisterDev2(vid, pid, ...)`, `RegisterAlterDev(...)`, `SetUseDevPath`, `InitThreads`. Use the packaged `asar-peek.cjs` described in `../electron-app-stuck-spinner-triage/references/electron-asar-code-forensics/SKILL.md`. Full extraction requires a reviewed tool already available in the environment; do not run a package-fetch command as an implicit prerequisite.
2. Compare the registered PIDs against what Step 1 actually enumerated. A wired primary PID plus a secondary dongle entry suggests a registration-path hypothesis. Verify the registration implementation, current device instance, passive traffic and receive callback before attributing missing replies to that binding. Check any "connect with a data cable" requirement against the current vendor version and operation.
3. Corroborate with available attach history only when its registry roots and coverage are known. Missing history entries alone do not prove that the user has only ever run wireless.
4. Remedy to hand back: connect the device over a **data** cable (charge-only cables are the standard trap), sync/write, then return to wireless. Firmware upgrade and similar operations typically stay wired-only.

Reference case, verified end to end: Betop KP70 (BTP-KP70A). `PID_5130` = 2.4G dongle, `PID_512F` = wired gamepad, code registered `RegisterDev2(0x20bc, 0x512f, ...)` as primary plus `RegisterAlterDev(0x20bc, 0x5130, ..., 0)` as alternate. Vendor channel `mi_01&col01` with `UP=0xFF U=0x03 In=64 Out=64`. Frame `[0x02][0x55]` answered `02 55 01 02 00 01`; `[0x02][0x11][0x00][0x10]` answered `02 11 00 10 00 8c 32 e7` immediately, while the passive stream carried only `0x15` status and `0x21` ping - never `0x11`. Wired connection fixed the sync.

## Wrong turns on record

- **"The client's HID receive thread died, restart it."** Restart and replug both changed nothing. "Can send, cannot receive" is also exactly what an instance-registration mismatch looks like - check Step 5 before promising a restart.
- **"No controller is connected."** From `joyGetNumDevs=16` with zero active slots - a `joyGetDevCaps` artifact (Step 2).
- **"Every device is busy / access denied."** Was err=123 from reading `DevicePath` at offset 8 (Step 1).
- **"The device reports junk strings."** Was a missing `CharSet.Unicode` (Step 1).
- **"The probe hung, so the device is broken."** The probe itself was the hazard: an uncancellable synchronous write on a sleeping device pins the process (Step 3).

## Validate the probe itself

A probe that silently reports "no replies" is worse than the bug being chased. Run all five controls; each one can fail.

1. **Wiring control** - `-Path` a deliberately corrupt path, expect `CreateFile FAILED err=123` (or 2). Proves the parameter reaches the API.
2. **Ambiguity control** - `-Select` a substring matching several collections, expect a refusal plus the candidate list, never a guess.
3. **Negative control** - `-Select` a collection with `Out=0` and pass `-PayloadHex`; expect `SKIPPED SEND` and **no bytes on the wire**. A script that prints nothing here is swallowing failures.
4. **Hang control** - `-Select` a sleeping device with `-PayloadHex` and `-TrySetOutputReport`; the process must exit within roughly `2 x WindowMs` and print the WARNING. If it has to be killed, the cancellation path is broken.
5. **Positive control** - a read-only query on an awake vendor channel must show a non-zero reply count and the expected kind. Zero replies with `ok=True` on the write line means the read side is broken; zero replies with the WARNING means the device never took the write, which is a different conclusion.

Always report the write line's return code together with the reply count - a reply count alone is unverifiable. If the hardware is asleep and no positive control is reachable, say so explicitly instead of implying the round trip was proven.

## Resources

- `hid-enum.ps1`, `joy-check.ps1`, and `hid-rw-probe.ps1` are not included in this share package. Their names and switches above describe the original local helper interface only. Do not assume an installed copy has these semantics without checking its source and testing the relevant positive and negative controls.
